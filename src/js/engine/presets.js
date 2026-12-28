import { SHAPE_IDS } from './shapes.js';

export const ASPECT_PRESETS = {
  '16:9': { id: '16:9', label: 'YouTube Horizontal (16:9)', width: 1920, height: 1080 },
  '9:16': { id: '9:16', label: 'YouTube Shorts / Reels (9:16)', width: 1080, height: 1920 },
  '1:1': { id: '1:1', label: 'Quadrado (1:1)', width: 1080, height: 1080 },
};

export const RESOLUTION_PRESETS = [
  { id: '1920x1080', label: '1920×1080 (YouTube 16:9)', aspect: '16:9', width: 1920, height: 1080 },
  { id: '1280x720', label: '1280×720 (YouTube HD)', aspect: '16:9', width: 1280, height: 720 },
  { id: '1080x1920', label: '1080×1920 (Shorts / Reels)', aspect: '9:16', width: 1080, height: 1920 },
  { id: '720x1280', label: '720×1280 (Shorts HD)', aspect: '9:16', width: 720, height: 1280 },
  { id: '1080x1080', label: '1080×1080 (Quadrado)', aspect: '1:1', width: 1080, height: 1080 },
];

export const QUALITY_PRESETS = {
  alta: { id: 'alta', label: 'Alta', crf: 18, preset: 'slow', audioBitrate: '256k' },
  media: { id: 'media', label: 'Média', crf: 23, preset: 'medium', audioBitrate: '192k' },
  rapida: { id: 'rapida', label: 'Rápida', crf: 28, preset: 'veryfast', audioBitrate: '160k' },
};

export const VISUALIZER_STYLES = [
  { id: 'circularBars', label: 'Barras Circulares' },
  { id: 'radialWave', label: 'Onda Circular' },
  { id: 'mirroredBars', label: 'Barras Espelhadas' },
  { id: 'radialDots', label: 'Pontos' },
  { id: 'linearBars', label: 'Barras Lineares' },
  { id: 'dualRing', label: 'Anel Duplo' },
];

export const DEFAULT_SETTINGS = {
  version: 1,
  aspect: '16:9',
  background: {
    fit: 'cover',
    blur: 0,
    brightness: 0.72,
    vignette: 0.45,
    saturation: 1.05,
    beatZoom: 0.08,
    beatShake: 0.35,
    colorA: '#0b1020',
    colorB: '#1a0b2e',
    gradientAngle: 135,
  },
  particles: {
    enabled: true,
    count: 70,
    speed: 1,
    size: 2.2,
    color: '#9be7ff',
    glow: 1.1,
    beatBoost: 1.4,
  },
  center: {
    shape: 'circle',
    size: 0.22,
    offsetX: 0,
    offsetY: 0,
    borderThickness: 6,
    borderColor: '#ffffff',
    glowColor: '#66e0ff',
    glowRadius: 28,
    shadow: 0.45,
    rotationSpeed: 8,
    pulseIntensity: 0.12,
    pulseSmoothing: 0.72,
    fit: 'cover',
  },
  spectrum: {
    style: 'circularBars',
    barCount: 72,
    thickness: 5,
    minHeight: 8,
    maxHeight: 128,
    innerRadius: 0.26,
    rounding: 0.8,
    colorMode: 'solid',
    colorA: '#ffffff',
    colorB: '#66e0ff',
    glow: 0.85,
    rotationSpeed: 6,
    smoothing: 0.7,
    sensitivity: 1.4,
    focus: 'full',
  },
  text: {
    enabled: true,
    title: 'Sua Faixa',
    artist: 'Artista',
    fontSize: 42,
    color: '#ffffff',
    vertical: 0.92,
    beatPulse: true,
  },
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function mergeSettings(base, patch) {
  const out = clone(base);
  if (!patch || typeof patch !== 'object') return out;
  for (const key of Object.keys(patch)) {
    const pv = patch[key];
    if (pv && typeof pv === 'object' && !Array.isArray(pv) && out[key] && typeof out[key] === 'object') {
      out[key] = { ...out[key], ...pv };
    } else if (pv !== undefined) {
      out[key] = pv;
    }
  }
  return out;
}

export const BUILTIN_PRESETS = [
  {
    id: 'trap-nation',
    name: 'Trap Nation Clássico',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#050505', colorB: '#121212', brightness: 0.55, vignette: 0.55, beatZoom: 0.1 },
      particles: { enabled: true, count: 48, color: '#ffffff', glow: 0.6, beatBoost: 1.2 },
      center: { shape: 'circle', size: 0.2, borderThickness: 5, borderColor: '#ffffff', glowColor: '#ffffff', glowRadius: 18, rotationSpeed: 0, pulseIntensity: 0.1 },
      spectrum: { style: 'circularBars', barCount: 80, thickness: 4.2, minHeight: 8, maxHeight: 132, innerRadius: 0.24, colorMode: 'solid', colorA: '#ffffff', glow: 0.7, rotationSpeed: 4, sensitivity: 1.35 },
      text: { title: 'Trap Nation', artist: 'Clássico', color: '#ffffff', vertical: 0.93 },
    }),
  },
  {
    id: 'ncs-neon',
    name: 'NCS Neon',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#040816', colorB: '#1b0533', brightness: 0.62, saturation: 1.2, beatZoom: 0.12, beatShake: 0.5 },
      particles: { enabled: true, count: 90, color: '#7af7ff', glow: 1.4, beatBoost: 1.8 },
      center: { shape: 'hexagon', size: 0.21, borderThickness: 5, borderColor: '#7af7ff', glowColor: '#ff4fd8', glowRadius: 36, rotationSpeed: 12, pulseIntensity: 0.16 },
      spectrum: { style: 'circularBars', barCount: 96, thickness: 4.4, minHeight: 10, maxHeight: 148, innerRadius: 0.27, colorMode: 'gradient', colorA: '#7af7ff', colorB: '#ff4fd8', glow: 1.15, rotationSpeed: 10, sensitivity: 1.4 },
      text: { title: 'NCS Neon', artist: 'NoCopyrightSounds', color: '#e9fbff', vertical: 0.93 },
    }),
  },
  {
    id: 'lofi-suave',
    name: 'Lo-Fi Suave',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#2a1d16', colorB: '#4a3224', brightness: 0.8, vignette: 0.35, saturation: 0.9, blur: 2, beatZoom: 0.04, beatShake: 0.1 },
      particles: { enabled: true, count: 36, speed: 0.55, size: 2.8, color: '#f3d2a2', glow: 0.7, beatBoost: 0.6 },
      center: { shape: 'roundedSquare', size: 0.24, borderThickness: 4, borderColor: '#f6e6c8', glowColor: '#e8b57a', glowRadius: 16, rotationSpeed: 0, pulseIntensity: 0.06, pulseSmoothing: 0.82 },
      spectrum: { style: 'radialWave', barCount: 64, thickness: 5, minHeight: 8, maxHeight: 54, innerRadius: 0.3, colorMode: 'gradient', colorA: '#f6e6c8', colorB: '#e8b57a', glow: 0.45, rotationSpeed: 2, smoothing: 0.82, sensitivity: 1.15, focus: 'mid' },
      text: { title: 'Lo-Fi Suave', artist: 'Café & Chuva', color: '#f6e6c8', fontSize: 38 },
    }),
  },
  {
    id: 'synthwave-retro',
    name: 'Synthwave Retrô',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#12061f', colorB: '#3a0a3a', brightness: 0.7, saturation: 1.25, vignette: 0.5, beatZoom: 0.09 },
      particles: { enabled: true, count: 80, color: '#ff71ce', glow: 1.3, beatBoost: 1.5 },
      center: { shape: 'diamond', size: 0.2, borderThickness: 5, borderColor: '#01cdfe', glowColor: '#ff71ce', glowRadius: 32, rotationSpeed: 6, pulseIntensity: 0.14 },
      spectrum: { style: 'mirroredBars', barCount: 48, thickness: 8, minHeight: 10, maxHeight: 160, innerRadius: 0.18, rounding: 0.4, colorMode: 'gradient', colorA: '#01cdfe', colorB: '#ff71ce', glow: 1.05, rotationSpeed: 0, sensitivity: 1.5 },
      text: { title: 'Synthwave Retrô', artist: 'Noite Neon', color: '#ffd6f5' },
    }),
  },
  {
    id: 'shorts-vibrante',
    name: 'Shorts Vibrante',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      aspect: '9:16',
      background: { colorA: '#090014', colorB: '#001a33', brightness: 0.68, beatZoom: 0.14, beatShake: 0.55, saturation: 1.3 },
      particles: { enabled: true, count: 110, color: '#ffe66d', glow: 1.5, beatBoost: 2 },
      center: { shape: 'star', size: 0.2, offsetY: -0.04, borderThickness: 5, borderColor: '#ffffff', glowColor: '#ff4d6d', glowRadius: 34, rotationSpeed: 14, pulseIntensity: 0.18 },
      spectrum: { style: 'dualRing', barCount: 64, thickness: 4, maxHeight: 78, innerRadius: 0.28, colorMode: 'rainbow', colorA: '#ffffff', colorB: '#ffe66d', glow: 1.15, rotationSpeed: 16, sensitivity: 1.6 },
      text: { title: 'Shorts Vibrante', artist: 'Vertical Mix', vertical: 0.9, fontSize: 48, color: '#ffffff' },
    }),
  },
  {
    id: 'anel-duplo',
    name: 'Anel Duplo Pulse',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#03140f', colorB: '#06261c', brightness: 0.66, beatZoom: 0.1 },
      particles: { enabled: true, count: 60, color: '#7dffb3', glow: 1.1 },
      center: { shape: 'circle', size: 0.18, borderColor: '#7dffb3', glowColor: '#7dffb3', glowRadius: 26, rotationSpeed: -10, pulseIntensity: 0.15 },
      spectrum: { style: 'dualRing', barCount: 70, thickness: 3.5, maxHeight: 70, innerRadius: 0.24, colorMode: 'gradient', colorA: '#7dffb3', colorB: '#d4ff6a', glow: 1, rotationSpeed: 8 },
      text: { title: 'Anel Duplo', artist: 'Pulse', color: '#eafff3' },
    }),
  },
];

export function getPresetById(id) {
  return BUILTIN_PRESETS.find((p) => p.id === id) || null;
}

export function applyPreset(id, current = DEFAULT_SETTINGS) {
  const preset = getPresetById(id);
  if (!preset) return mergeSettings(DEFAULT_SETTINGS, current);
  return mergeSettings(DEFAULT_SETTINGS, preset.settings);
}

export function validateSettings(settings) {
  const errors = [];
  if (!settings || typeof settings !== 'object') {
    return { ok: false, errors: ['Configuração inválida.'] };
  }
  const s = mergeSettings(DEFAULT_SETTINGS, settings);
  if (!ASPECT_PRESETS[s.aspect]) errors.push('Proporção inválida.');
  if (!SHAPE_IDS.includes(s.center.shape)) errors.push('Forma central inválida.');
  if (!VISUALIZER_STYLES.some((v) => v.id === s.spectrum.style)) errors.push('Estilo de espectro inválido.');
  if (s.spectrum.barCount < 8 || s.spectrum.barCount > 180) errors.push('Quantidade de barras fora do intervalo.');
  if (s.center.size <= 0.05 || s.center.size >= 0.6) errors.push('Tamanho do elemento central fora do intervalo.');
  return { ok: errors.length === 0, errors, settings: s };
}

export function serializeProject(settings, meta = {}) {
  const checked = validateSettings(settings);
  return {
    type: 'visualizador-musical-project',
    version: 1,
    savedAt: new Date().toISOString(),
    meta,
    settings: checked.settings,
  };
}

export function parseProject(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (!data || (data.type && data.type !== 'visualizador-musical-project' && !data.settings)) {
    throw new Error('Arquivo de projeto inválido.');
  }
  const settings = data.settings || data;
  const checked = validateSettings(settings);
  if (!checked.ok) throw new Error(checked.errors.join(' '));
  return { settings: checked.settings, meta: data.meta || {} };
}

export function previewSize(aspect) {
  if (aspect === '9:16') return { width: 720, height: 1280 };
  if (aspect === '1:1') return { width: 900, height: 900 };
  return { width: 1280, height: 720 };
}

export function resolutionForAspect(aspect, qualityHint = 'alta') {
  if (aspect === '9:16') return qualityHint === 'rapida' ? RESOLUTION_PRESETS[3] : RESOLUTION_PRESETS[2];
  if (aspect === '1:1') return RESOLUTION_PRESETS[4];
  return qualityHint === 'rapida' ? RESOLUTION_PRESETS[1] : RESOLUTION_PRESETS[0];
}
