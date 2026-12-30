import {
  hannWindow,
  magnitudeSpectrum,
  magnitudesToUnitDb,
  applySmoothing,
  applyGain,
  mapSpectrumToBars,
  bandEnergy,
  extractWindow,
} from './fft.js';

export const DEFAULT_ANALYZER = {
  fftSize: 2048,
  sampleRate: 44100,
  smoothing: 0.72,
  gain: 1.35,
  barCount: 64,
  focus: 'full',
};

function emptyAnalysis(barCount) {
  return {
    bins: new Float32Array(0),
    bars: new Float32Array(barCount),
    bass: 0,
    mid: 0,
    treble: 0,
    energy: 0,
    beat: 0,
    beatHit: false,
  };
}

export class SpectrumAnalyzer {
  constructor(options = {}) {
    this.options = { ...DEFAULT_ANALYZER, ...options };
    this.window = hannWindow(this.options.fftSize);
    this.smoothedBins = null;
    this.smoothedBars = null;
    this.bassAvg = 0.04;
    this.beatHold = 0;
  }

  configure(partial) {
    const prevFft = this.options.fftSize;
    this.options = { ...this.options, ...partial };
    if (this.options.fftSize !== prevFft) {
      this.window = hannWindow(this.options.fftSize);
      this.smoothedBins = null;
    }
  }

  reset() {
    this.smoothedBins = null;
    this.smoothedBars = null;
    this.bassAvg = 0.04;
    this.beatHold = 0;
  }

  analyzeMagnitudes(rawMagnitudes) {
    const { sampleRate, fftSize, smoothing, gain, barCount, focus } = this.options;
    const gained = applyGain(rawMagnitudes, gain);
    this.smoothedBins = applySmoothing(gained, this.smoothedBins, smoothing);
    const barsRaw = mapSpectrumToBars(this.smoothedBins, barCount, sampleRate, fftSize, focus);
    this.smoothedBars = applySmoothing(barsRaw, this.smoothedBars, Math.min(0.9, smoothing * 0.85));

    const bass = Math.min(1, bandEnergy(this.smoothedBins, sampleRate, fftSize, 20, 150) * 2.4);
    const mid = Math.min(1, bandEnergy(this.smoothedBins, sampleRate, fftSize, 150, 2000) * 2.1);
    const treble = Math.min(1, bandEnergy(this.smoothedBins, sampleRate, fftSize, 2000, 12000) * 2.6);
    const energy = Math.min(1, bass * 0.55 + mid * 0.3 + treble * 0.15);

    this.bassAvg = this.bassAvg * 0.92 + bass * 0.08;
    const threshold = Math.max(0.08, this.bassAvg * 1.38);
    const beatHit = bass > threshold && bass > 0.12;
    if (beatHit) this.beatHold = 1;
    else this.beatHold *= 0.78;

    return {
      bins: this.smoothedBins,
      bars: this.smoothedBars,
      bass,
      mid,
      treble,
      energy,
      beat: this.beatHold,
      beatHit,
      sampleRate,
      fftSize,
    };
  }

  analyzeSamples(samples) {
    const mag = magnitudeSpectrum(samples, this.options.fftSize, this.window);
    return this.analyzeMagnitudes(mag);
  }
}

/**
 * Analisador determinístico para exportação offline.
 * Cada quadro usa a janela de PCM centrada no tempo do quadro, em sequência.
 */
export class OfflineAnalyzer {
  constructor(pcm, sampleRate, options = {}) {
    this.pcm = pcm;
    this.sampleRate = sampleRate;
    this.analyzer = new SpectrumAnalyzer({ ...options, sampleRate });
  }

  configure(partial) {
    this.analyzer.configure({ ...partial, sampleRate: this.sampleRate });
  }

  reset() {
    this.analyzer.reset();
  }

  frameAt(timeSec) {
    const fftSize = this.analyzer.options.fftSize;
    const center = timeSec * this.sampleRate;
    const window = extractWindow(this.pcm, center, fftSize);
    const mag = magnitudeSpectrum(window, fftSize, this.analyzer.window);
    return this.analyzer.analyzeMagnitudes(magnitudesToUnitDb(mag));
  }

  /**
   * Pré-calcula análises quadro a quadro, em ordem, para exportação 100% sincronizada.
   */
  analyzeTimeline(startSec, endSec, fps) {
    this.reset();
    const duration = Math.max(0, endSec - startSec);
    const totalFrames = Math.max(1, Math.round(duration * fps));
    const frames = new Array(totalFrames);
    for (let i = 0; i < totalFrames; i++) {
      const t = startSec + i / fps;
      frames[i] = this.frameAt(t);
    }
    return frames;
  }
}

/** Envelope ocioso para o preview ficar vivo mesmo sem faixa carregada. */
export function idleAnalysis(timeSec, barCount) {
  const bars = new Float32Array(barCount);
  const beatPhase = (timeSec * 2) % 1;
  const beat = Math.pow(Math.max(0, 1 - beatPhase * 3.2), 2);
  for (let i = 0; i < barCount; i++) {
    const wave = 0.18 + 0.16 * Math.sin(timeSec * 1.7 + i * 0.33) + 0.1 * Math.sin(timeSec * 3.1 + i * 0.11);
    bars[i] = Math.min(1, Math.max(0.04, wave + beat * 0.35 * (1 - i / barCount)));
  }
  return {
    bins: bars,
    bars,
    bass: 0.2 + beat * 0.5,
    mid: 0.18,
    treble: 0.12,
    energy: 0.22 + beat * 0.3,
    beat,
    beatHit: beat > 0.7,
    sampleRate: 44100,
    fftSize: 2048,
    idle: true,
  };
}

export function createSilentAnalysis(barCount) {
  return emptyAnalysis(barCount);
}

/**
 * Adaptador do AnalyserNode da Web Audio API para o preview em tempo real.
 */
export class LiveAnalyzer {
  constructor(analyserNode, options = {}) {
    this.node = analyserNode;
    this.analyzer = new SpectrumAnalyzer({
      ...options,
      fftSize: analyserNode.fftSize,
      sampleRate: analyserNode.context.sampleRate,
    });
    this.byteFreq = new Uint8Array(analyserNode.frequencyBinCount);
    this.floatFreq = new Float32Array(analyserNode.frequencyBinCount);
  }

  configure(partial) {
    if (partial.fftSize && partial.fftSize !== this.node.fftSize) {
      this.node.fftSize = partial.fftSize;
      this.byteFreq = new Uint8Array(this.node.frequencyBinCount);
      this.floatFreq = new Float32Array(this.node.frequencyBinCount);
    }
    this.analyzer.configure({
      ...partial,
      fftSize: this.node.fftSize,
      sampleRate: this.node.context.sampleRate,
    });
  }

  sample() {
    this.node.getFloatFrequencyData(this.floatFreq);
    const bins = this.floatFreq.length;
    const mag = new Float32Array(bins);
    const minDb = this.node.minDecibels;
    const maxDb = this.node.maxDecibels;
    const range = Math.max(1, maxDb - minDb);
    for (let i = 0; i < bins; i++) {
      const db = this.floatFreq[i];
      mag[i] = Math.min(1, Math.max(0, (db - minDb) / range));
    }
    return this.analyzer.analyzeMagnitudes(mag);
  }
}
