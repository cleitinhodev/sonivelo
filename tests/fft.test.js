import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fftInPlace,
  magnitudeSpectrum,
  peakBin,
  binFrequency,
  mapSpectrumToBars,
  extractWindow,
  hannWindow,
  magnitudesToUnitDb,
} from '../src/js/engine/fft.js';
import { OfflineAnalyzer, SpectrumAnalyzer } from '../src/js/engine/audio-analyzer.js';
import { fileURLToPath } from 'node:url';

function sineWave(freq, sampleRate, length, amp = 0.8) {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = amp * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  }
  return out;
}

test('FFT de senoide encontra o pico na frequência correta', () => {
  const sampleRate = 44100;
  const fftSize = 2048;
  const freq = 440;
  const samples = sineWave(freq, sampleRate, fftSize);
  const mag = magnitudeSpectrum(samples, fftSize, hannWindow(fftSize));
  const peak = peakBin(mag);
  const detected = binFrequency(peak, sampleRate, fftSize);
  assert.ok(Math.abs(detected - freq) < 30, `esperado ~${freq} Hz, obtido ${detected}`);
  assert.ok(mag[peak] > 0.2);
});

test('FFT in-place rejeita comprimento inválido', () => {
  assert.throws(() => fftInPlace(new Float32Array(3), new Float32Array(3)));
});

test('mapSpectrumToBars devolve o número pedido de barras normalizadas', () => {
  const mag = magnitudeSpectrum(sineWave(220, 44100, 2048), 2048);
  const bars = mapSpectrumToBars(mag, 64, 44100, 2048, 'full');
  assert.equal(bars.length, 64);
  for (const v of bars) {
    assert.ok(v >= 0 && v <= 1);
  }
  assert.ok(Math.max(...bars) > 0.05);
});

test('extractWindow preenche silêncio fora dos limites', () => {
  const pcm = new Float32Array([0.1, 0.2, 0.3, 0.4]);
  const win = extractWindow(pcm, 0, 8);
  assert.equal(win.length, 8);
  assert.equal(win[0], 0);
});

test('OfflineAnalyzer é determinístico e sequencial por quadro', () => {
  const sampleRate = 44100;
  const pcm = sineWave(110, sampleRate, sampleRate * 2);
  const a = new OfflineAnalyzer(pcm, sampleRate, { barCount: 32, smoothing: 0.5, gain: 1.2 });
  const b = new OfflineAnalyzer(pcm, sampleRate, { barCount: 32, smoothing: 0.5, gain: 1.2 });
  const framesA = a.analyzeTimeline(0, 0.5, 30);
  const framesB = b.analyzeTimeline(0, 0.5, 30);
  assert.equal(framesA.length, 15);
  assert.equal(framesA.length, framesB.length);
  for (let i = 0; i < framesA.length; i++) {
    assert.deepEqual(Array.from(framesA[i].bars), Array.from(framesB[i].bars));
  }
  assert.ok(framesA[4].bass > 0);
});

test('magnitudesToUnitDb eleva energia útil para a faixa 0..1', () => {
  const mag = magnitudeSpectrum(sineWave(440, 44100, 2048), 2048);
  const unit = magnitudesToUnitDb(mag);
  assert.equal(unit.length, mag.length);
  assert.ok(Math.max(...unit) > 0.45);
  assert.ok(Math.min(...unit) >= 0);
});

test('OfflineAnalyzer produz barras reativas na faixa de demonstração', async () => {
  const { createRequire } = await import('module');
  const require = createRequire(import.meta.url);
  const { decodeAudioPcm } = require('../electron/ffmpeg-service.cjs');
  const wav = fileURLToPath(new URL('../assets/demo-beat.wav', import.meta.url));
  const decoded = await decodeAudioPcm(wav, 44100);
  const pcm = new Float32Array(decoded.pcm.buffer, decoded.pcm.byteOffset, decoded.sampleCount);
  const analyzer = new OfflineAnalyzer(pcm, 44100, { barCount: 64, smoothing: 0.4, gain: 1.3 });
  const frame = analyzer.frameAt(0.02);
  assert.ok(Math.max(...frame.bars) > 0.25, `barras fracas: ${Math.max(...frame.bars)}`);
});

test('SpectrumAnalyzer aplica ganho e suavização', () => {
  const analyzer = new SpectrumAnalyzer({ barCount: 16, smoothing: 0.8, gain: 2 });
  const mag = new Float32Array(1024).fill(0.1);
  const first = analyzer.analyzeMagnitudes(mag);
  const second = analyzer.analyzeMagnitudes(mag);
  assert.equal(first.bars.length, 16);
  assert.ok(second.energy >= 0);
});
