import { bandEnergy } from './fft.js';
import { clamp } from './shapes.js';
import { reactionLevel } from './spectrum-fx.js';

export const REACTION_BANDS = [
  { id: 'bass', label: 'Graves (Sub/Bass)' },
  { id: 'mid', label: 'Médios' },
  { id: 'treble', label: 'Agudos' },
  { id: 'full', label: 'Geral' },
  { id: 'custom', label: 'Personalizado' },
];

export function rawBandLevel(analysis, band = 'bass', minHz = 20, maxHz = 150) {
  if (!analysis) return 0;
  if (band === 'custom') {
    const bins = analysis.bins;
    const sampleRate = analysis.sampleRate || 44100;
    const fftSize = analysis.fftSize || (bins?.length ? bins.length * 2 : 2048);
    if (analysis.idle || !bins || !bins.length) return analysis.bass || analysis.energy || 0;
    const lo = Math.min(minHz, maxHz);
    const hi = Math.max(minHz, maxHz);
    return Math.min(1, bandEnergy(bins, sampleRate, fftSize, lo, hi) * 2.5);
  }
  return reactionLevel(analysis, band);
}

export function shapedReaction(analysis, config = {}) {
  const raw = rawBandLevel(analysis, config.band || 'bass', config.minHz ?? 20, config.maxHz ?? 150);
  const gained = clamp(raw * (config.sensitivity ?? 1), 0, 1.5);
  const threshold = clamp(config.threshold ?? 0, 0, 0.95);
  if (gained <= threshold) return 0;
  return clamp((gained - threshold) / Math.max(0.001, 1 - threshold), 0, 1);
}

export function followEnvelope(current, target, attack = 0.4, release = 0.2, dt = 1 / 60) {
  const rising = target > current;
  const rate = Math.max(0.01, rising ? attack : release);
  const k = 1 - Math.exp(-rate * 14 * Math.max(0, dt));
  return current + (target - current) * k;
}

export function frameScale(minSide) {
  return Math.max(0.25, (minSide || 720) / 720);
}
