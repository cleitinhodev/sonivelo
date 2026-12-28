/** FFT radix-2 e utilitários de espectro compartilhados pelo preview, exportação e testes. */

export function isPowerOfTwo(n) {
  return n > 0 && (n & (n - 1)) === 0;
}

export function nextPowerOfTwo(n) {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

export function hannWindow(size) {
  const w = new Float32Array(size);
  if (size === 1) {
    w[0] = 1;
    return w;
  }
  for (let i = 0; i < size; i++) {
    w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (size - 1)));
  }
  return w;
}

/**
 * FFT in-place (Cooley–Tukey, radix-2).
 * `real` e `imag` devem ter o mesmo comprimento, potência de 2.
 */
export function fftInPlace(real, imag) {
  const n = real.length;
  if (!isPowerOfTwo(n) || imag.length !== n) {
    throw new Error('FFT exige comprimento potência de 2.');
  }

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
      const ti = imag[i];
      imag[i] = imag[j];
      imag[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = (-2 * Math.PI) / len;
    const wlenR = Math.cos(ang);
    const wlenI = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wr = 1;
      let wi = 0;
      for (let j = 0; j < half; j++) {
        const ur = real[i + j];
        const ui = imag[i + j];
        const vr = real[i + j + half] * wr - imag[i + j + half] * wi;
        const vi = real[i + j + half] * wi + imag[i + j + half] * wr;
        real[i + j] = ur + vr;
        imag[i + j] = ui + vi;
        real[i + j + half] = ur - vr;
        imag[i + j + half] = ui - vi;
        const nwr = wr * wlenR - wi * wlenI;
        wi = wr * wlenI + wi * wlenR;
        wr = nwr;
      }
    }
  }
}

/**
 * Magnitude spectrum (0 .. fftSize/2) de uma janela de amostras.
 * Aplica janela de Hann e normaliza aproximadamente para 0..1 em sinais típicos.
 */
export function magnitudeSpectrum(samples, fftSize = 2048, window = null) {
  if (!isPowerOfTwo(fftSize)) {
    throw new Error('fftSize deve ser potência de 2.');
  }
  const win = window || hannWindow(fftSize);
  const real = new Float32Array(fftSize);
  const imag = new Float32Array(fftSize);
  const n = Math.min(samples.length, fftSize);
  for (let i = 0; i < n; i++) {
    real[i] = samples[i] * win[i];
  }
  fftInPlace(real, imag);

  const bins = fftSize >> 1;
  const mag = new Float32Array(bins);
  const norm = 2 / fftSize;
  for (let i = 0; i < bins; i++) {
    mag[i] = Math.hypot(real[i], imag[i]) * norm;
  }
  return mag;
}

export function binFrequency(bin, sampleRate, fftSize) {
  return (bin * sampleRate) / fftSize;
}

export function frequencyToBin(freq, sampleRate, fftSize) {
  return Math.round((freq * fftSize) / sampleRate);
}

/** Índice do pico de magnitude (ignora o bin DC). */
export function peakBin(magnitudes) {
  let best = 1;
  let bestVal = -Infinity;
  for (let i = 1; i < magnitudes.length; i++) {
    if (magnitudes[i] > bestVal) {
      bestVal = magnitudes[i];
      best = i;
    }
  }
  return best;
}

export function bandEnergy(magnitudes, sampleRate, fftSize, fMin, fMax) {
  const i0 = Math.max(1, frequencyToBin(fMin, sampleRate, fftSize));
  const i1 = Math.min(magnitudes.length - 1, frequencyToBin(fMax, sampleRate, fftSize));
  if (i1 < i0) return 0;
  let sum = 0;
  for (let i = i0; i <= i1; i++) sum += magnitudes[i];
  return sum / (i1 - i0 + 1);
}

export function applySmoothing(current, previous, smoothing) {
  const tau = Math.min(0.95, Math.max(0, smoothing));
  const out = previous && previous.length === current.length ? previous : new Float32Array(current.length);
  const result = previous && previous.length === current.length ? previous : new Float32Array(current.length);
  for (let i = 0; i < current.length; i++) {
    result[i] = tau * out[i] + (1 - tau) * current[i];
  }
  return result;
}

export function applyGain(magnitudes, gain) {
  const g = Math.max(0, gain);
  const out = new Float32Array(magnitudes.length);
  for (let i = 0; i < magnitudes.length; i++) {
    out[i] = Math.min(1, magnitudes[i] * g);
  }
  return out;
}

/** Converte magnitudes lineares para escala 0..1 semelhante ao AnalyserNode. */
export function magnitudesToUnitDb(magnitudes, minDb = -92, maxDb = -18) {
  const out = new Float32Array(magnitudes.length);
  const range = Math.max(1, maxDb - minDb);
  for (let i = 0; i < magnitudes.length; i++) {
    const db = 20 * Math.log10(magnitudes[i] + 1e-8);
    out[i] = Math.min(1, Math.max(0, (db - minDb) / range));
  }
  return out;
}

const FOCUS_RANGES = {
  full: [20, 16000],
  bass: [20, 250],
  mid: [250, 4000],
  treble: [4000, 16000],
};

export function focusRange(focus) {
  return FOCUS_RANGES[focus] || FOCUS_RANGES.full;
}

/**
 * Reduz o espectro a `barCount` barras, com ênfase logarítmica nas frequências.
 */
export function mapSpectrumToBars(magnitudes, barCount, sampleRate, fftSize, focus = 'full') {
  const bars = new Float32Array(barCount);
  if (!magnitudes.length || barCount <= 0) return bars;
  const [fMin, fMax] = focusRange(focus);
  const minBin = Math.max(1, frequencyToBin(fMin, sampleRate, fftSize));
  const maxBin = Math.min(magnitudes.length - 1, Math.max(minBin + 1, frequencyToBin(fMax, sampleRate, fftSize)));
  const logMin = Math.log(minBin);
  const logMax = Math.log(maxBin);

  for (let i = 0; i < barCount; i++) {
    const t0 = i / barCount;
    const t1 = (i + 1) / barCount;
    const b0 = Math.floor(Math.exp(logMin + (logMax - logMin) * t0));
    const b1 = Math.max(b0 + 1, Math.floor(Math.exp(logMin + (logMax - logMin) * t1)));
    let peak = 0;
    let sum = 0;
    let count = 0;
    for (let b = b0; b < b1 && b < magnitudes.length; b++) {
      const v = magnitudes[b];
      if (v > peak) peak = v;
      sum += v;
      count++;
    }
    const avg = count ? sum / count : 0;
    const mixed = Math.min(1, peak * 0.7 + avg * 0.3);
    bars[i] = Math.pow(mixed, 0.82);
  }
  return bars;
}

export function extractWindow(pcm, centerSample, fftSize) {
  const window = new Float32Array(fftSize);
  const start = Math.floor(centerSample - fftSize / 2);
  for (let i = 0; i < fftSize; i++) {
    const idx = start + i;
    window[i] = idx >= 0 && idx < pcm.length ? pcm[idx] : 0;
  }
  return window;
}
