export const MIRROR_MODES = [
  { id: 'none', label: 'Sem espelho' },
  { id: 'bilateral', label: 'Simétrico (Esquerda / Direita)' },
  { id: 'radial', label: 'Radial (Dentro + Fora)' },
  { id: 'quad', label: '4 Quadrantes' },
];

export function reactionLevel(analysis, band = 'bass') {
  if (!analysis) return 0;
  if (band === 'mid') return analysis.mid || 0;
  if (band === 'treble') return analysis.treble || 0;
  if (band === 'full') return analysis.energy || analysis.beat || 0;
  return analysis.bass || analysis.beat || 0;
}

export function applyMirror(bars, mode = 'none') {
  const n = bars.length;
  const out = new Float32Array(n);
  if (!n || mode === 'none' || mode === 'radial') {
    out.set(bars);
    return out;
  }
  if (mode === 'bilateral') {
    const half = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const src = i < half ? i : n - 1 - i;
      out[i] = bars[Math.max(0, Math.min(n - 1, src))] || 0;
    }
    return out;
  }
  if (mode === 'quad') {
    const q = Math.max(1, Math.ceil(n / 4));
    for (let i = 0; i < n; i++) {
      out[i] = bars[i % q] || 0;
    }
    return out;
  }
  out.set(bars);
  return out;
}

export function shouldMirrorVertically(style, mirror) {
  const linear = style === 'linearBars' || style === 'linearCentered' || style === 'mirroredBars';
  return linear && mirror !== 'none';
}

export class PeakCaps {
  constructor() {
    this.values = [];
  }

  reset() {
    this.values = [];
  }

  update(heights, dt, gravity) {
    const g = Math.max(0.05, gravity);
    if (this.values.length !== heights.length) {
      this.values = Array.from(heights);
    }
    for (let i = 0; i < heights.length; i++) {
      const h = heights[i];
      if (h >= this.values[i]) this.values[i] = h;
      else this.values[i] = Math.max(h, this.values[i] - g * dt * 80);
    }
    return this.values;
  }
}

export class EchoHistory {
  constructor(maxFrames = 48) {
    this.maxFrames = maxFrames;
    this.frames = [];
  }

  reset() {
    this.frames = [];
  }

  push(bars) {
    this.frames.push(Float32Array.from(bars));
    if (this.frames.length > this.maxFrames) this.frames.shift();
  }

  delayed(delay, layerIndex) {
    if (!this.frames.length) return null;
    const lag = Math.max(1, Math.round(delay * 12 * (layerIndex + 1)));
    const idx = Math.max(0, this.frames.length - 1 - lag);
    return this.frames[idx];
  }
}

export class ShockwaveField {
  constructor() {
    this.waves = [];
    this.cooldown = 0;
  }

  reset() {
    this.waves = [];
    this.cooldown = 0;
  }

  update(dt, level, settings, minSide) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (settings.enabled && level >= settings.threshold && this.cooldown <= 0) {
      this.waves.push({
        radius: minSide * 0.12,
        alpha: 0.9,
      });
      this.cooldown = 0.16;
    }
    const speed = settings.speed * minSide * 0.55;
    for (const wave of this.waves) {
      wave.radius += speed * dt;
      wave.alpha -= dt * 0.85;
    }
    this.waves = this.waves.filter((w) => w.alpha > 0.02 && w.radius < minSide * 0.95);
  }
}

export function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function createRng(seed = 1) {
  let s = seed >>> 0;
  return function rng() {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatClock(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
