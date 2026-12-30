import { SHAPE_IDS } from './shapes.js';
import { MIRROR_MODES } from './spectrum-fx.js';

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
  { id: 'smoothArea', label: 'Área Suave Circular' },
  { id: 'mirroredBars', label: 'Barras Espelhadas' },
  { id: 'radialDots', label: 'Pontos' },
  { id: 'linearBars', label: 'Barras Lineares' },
  { id: 'linearCentered', label: 'Barras Lineares Centrais' },
  { id: 'dualRing', label: 'Anel Duplo' },
];

export const DEFAULT_SETTINGS = {
  version: 2,
  aspect: '16:9',
  reactionBand: 'bass',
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
    sizeMin: 0.6,
    sizeMax: 2.4,
    color: '#9be7ff',
    glow: 1.1,
    beatBoost: 1.4,
    shape: 'circle',
    motion: 'float',
    trail: 0.15,
    opacity: 0.9,
    reactionBand: 'bass',
    reactionMinHz: 20,
    reactionMaxHz: 150,
    reactionSensitivity: 1,
    reactionThreshold: 0,
    reactionAttack: 0.5,
    reactionRelease: 0.2,
    reactSpeed: true,
    reactSize: true,
    reactSpawn: false,
    reactGlow: true,
  },
  shake: {
    band: 'bass',
    minHz: 20,
    maxHz: 150,
    sensitivity: 1,
    threshold: 0.05,
    attack: 0.55,
    release: 0.22,
    intensity: 0.35,
    maxOffset: 1,
    rotation: 0,
    speed: 1,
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
    mirror: 'none',
    echo: {
      layers: 0,
      delay: 0.55,
      scale: 0.1,
      opacity: 0.42,
      color1: '#66e0ff',
      color2: '#b56bff',
      color3: '#ff4fd8',
    },
    peaks: {
      enabled: false,
      gravity: 1.6,
      color: '#ffffff',
    },
  },
  shockwave: {
    enabled: false,
    threshold: 0.42,
    speed: 1.15,
    thickness: 3,
    color: '#7af7ff',
    glow: 1.1,
  },
  camera: {
    rgbSplit: 0,
    flash: 0,
    flashColor: '#ffffff',
    glitch: false,
    glitchIntensity: 0.35,
    vignettePulse: 0.2,
  },
  progress: {
    mode: 'off',
    color: '#6ce7ff',
    thickness: 4,
    opacity: 0.85,
    showTime: false,
  },
  text: {
    enabled: true,
    title: 'Sua Faixa',
    artist: 'Artista',
    fontSize: 42,
    color: '#ffffff',
    vertical: 0.92,
    beatPulse: true,
    fontId: 'segoe',
    customFontFamily: '',
    stroke: 0,
    strokeColor: '#000000',
    shadow: 12,
    letterSpacing: 0,
    offsetX: 0,
    offsetY: 0,
  },
  logo: {
    enabled: false,
    corner: 'br',
    x: 0.9,
    y: 0.9,
    size: 0.12,
    opacity: 0.85,
  },
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function mergeSettings(base, patch) {
  const out = clone(base);
  return deepMerge(out, patch);
}

function deepMerge(target, patch) {
  if (!patch || typeof patch !== 'object') return target;
  for (const key of Object.keys(patch)) {
    const pv = patch[key];
    if (Array.isArray(pv)) {
      target[key] = clone(pv);
    } else if (pv && typeof pv === 'object' && target[key] && typeof target[key] === 'object' && !Array.isArray(target[key])) {
      deepMerge(target[key], pv);
    } else if (pv !== undefined) {
      target[key] = pv;
    }
  }
  return target;
}

export const BUILTIN_PRESETS = [
  {
    id: 'pulso-classico',
    name: 'Pulso Clássico',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#050505', colorB: '#121212', brightness: 0.55, vignette: 0.55, beatZoom: 0.1 },
      particles: { enabled: true, count: 48, color: '#ffffff', glow: 0.6, beatBoost: 1.2, motion: 'float' },
      center: { shape: 'circle', size: 0.2, borderThickness: 5, borderColor: '#ffffff', glowColor: '#ffffff', glowRadius: 18, rotationSpeed: 0, pulseIntensity: 0.1 },
      spectrum: { style: 'circularBars', barCount: 80, thickness: 4.2, minHeight: 8, maxHeight: 132, innerRadius: 0.24, colorMode: 'solid', colorA: '#ffffff', glow: 0.7, rotationSpeed: 4, sensitivity: 1.35, mirror: 'bilateral' },
      text: { title: 'Sonivelo', artist: 'Clássico', color: '#ffffff', vertical: 0.93 },
    }),
  },
  {
    id: 'aurora-multicamada',
    name: 'Aurora Multicamada',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#04060c', colorB: '#101624', brightness: 0.5, vignette: 0.58, beatZoom: 0.12 },
      particles: { enabled: true, count: 64, color: '#d7f6ff', glow: 0.8, shape: 'spark', motion: 'explode', trail: 0.45 },
      center: { shape: 'circle', size: 0.19, borderColor: '#ffffff', glowColor: '#9be7ff', glowRadius: 22, rotationSpeed: 0, pulseIntensity: 0.14 },
      spectrum: {
        style: 'smoothArea',
        barCount: 96,
        thickness: 3.5,
        maxHeight: 120,
        innerRadius: 0.25,
        colorMode: 'solid',
        colorA: '#ffffff',
        glow: 1.05,
        rotationSpeed: 3,
        mirror: 'bilateral',
        echo: { layers: 3, delay: 0.62, scale: 0.12, opacity: 0.4, color1: '#7af7ff', color2: '#7a5cff', color3: '#ff4fd8' },
        peaks: { enabled: true, gravity: 1.4, color: '#ffffff' },
      },
      shockwave: { enabled: true, threshold: 0.4, speed: 1.2, thickness: 2.5, color: '#9be7ff', glow: 1.2 },
      progress: { mode: 'bottom', color: '#ffffff', thickness: 3, opacity: 0.7, showTime: true },
      text: { title: 'Aurora', artist: 'Multicamada', color: '#ffffff', vertical: 0.93, fontId: 'impact' },
    }),
  },
  {
    id: 'neon-pulse',
    name: 'Neon Pulse',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#040816', colorB: '#1b0533', brightness: 0.62, saturation: 1.2, beatZoom: 0.12, beatShake: 0.5 },
      particles: { enabled: true, count: 90, color: '#7af7ff', glow: 1.4, beatBoost: 1.8 },
      center: { shape: 'hexagon', size: 0.21, borderThickness: 5, borderColor: '#7af7ff', glowColor: '#ff4fd8', glowRadius: 36, rotationSpeed: 12, pulseIntensity: 0.16 },
      spectrum: { style: 'circularBars', barCount: 96, thickness: 4.4, minHeight: 10, maxHeight: 148, innerRadius: 0.27, colorMode: 'gradient', colorA: '#7af7ff', colorB: '#ff4fd8', glow: 1.15, rotationSpeed: 10, sensitivity: 1.4 },
      text: { title: 'Neon Pulse', artist: 'Sonivelo', color: '#e9fbff', vertical: 0.93 },
    }),
  },
  {
    id: 'onda-de-choque',
    name: 'Onda de Choque',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#030712', colorB: '#1a0530', brightness: 0.58, beatZoom: 0.14, beatShake: 0.45 },
      particles: { enabled: true, count: 100, color: '#7af7ff', glow: 1.5, shape: 'ring', motion: 'orbit', trail: 0.35 },
      center: { shape: 'hexagon', size: 0.2, borderColor: '#7af7ff', glowColor: '#ff4fd8', glowRadius: 38, rotationSpeed: 10, pulseIntensity: 0.18 },
      spectrum: {
        style: 'circularBars',
        barCount: 88,
        thickness: 4,
        maxHeight: 140,
        innerRadius: 0.26,
        colorMode: 'gradient',
        colorA: '#7af7ff',
        colorB: '#ff4fd8',
        glow: 1.2,
        rotationSpeed: 8,
        mirror: 'radial',
        echo: { layers: 2, delay: 0.5, scale: 0.1, opacity: 0.38, color1: '#7af7ff', color2: '#ff4fd8', color3: '#ffffff' },
        peaks: { enabled: true, gravity: 1.5, color: '#ffffff' },
      },
      shockwave: { enabled: true, threshold: 0.36, speed: 1.45, thickness: 3.5, color: '#ff4fd8', glow: 1.4 },
      camera: { rgbSplit: 0.25, flash: 0.18, flashColor: '#7af7ff', vignettePulse: 0.35 },
      text: { title: 'Onda de Choque', artist: 'Sonivelo', color: '#e9fbff', vertical: 0.93 },
    }),
  },
  {
    id: 'lofi-suave',
    name: 'Lo-Fi Suave',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#2a1d16', colorB: '#4a3224', brightness: 0.8, vignette: 0.35, saturation: 0.9, blur: 2, beatZoom: 0.04, beatShake: 0.1 },
      particles: { enabled: true, count: 36, speed: 0.55, size: 2.8, color: '#f3d2a2', glow: 0.7, beatBoost: 0.6, motion: 'float' },
      center: { shape: 'roundedSquare', size: 0.24, borderThickness: 4, borderColor: '#f6e6c8', glowColor: '#e8b57a', glowRadius: 16, rotationSpeed: 0, pulseIntensity: 0.06, pulseSmoothing: 0.82 },
      spectrum: { style: 'radialWave', barCount: 64, thickness: 5, minHeight: 8, maxHeight: 54, innerRadius: 0.3, colorMode: 'gradient', colorA: '#f6e6c8', colorB: '#e8b57a', glow: 0.45, rotationSpeed: 2, smoothing: 0.82, sensitivity: 1.15, focus: 'mid' },
      text: { title: 'Lo-Fi Suave', artist: 'Café & Chuva', color: '#f6e6c8', fontSize: 38, fontId: 'georgia' },
    }),
  },
  {
    id: 'lofi-minimal',
    name: 'Lo-Fi Minimal',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      reactionBand: 'mid',
      background: { colorA: '#1c1612', colorB: '#2c241c', brightness: 0.78, vignette: 0.28, beatZoom: 0.03, beatShake: 0.05 },
      particles: { enabled: true, count: 22, speed: 0.4, color: '#f3d2a2', glow: 0.4, shape: 'circle', motion: 'float', opacity: 0.55 },
      center: { shape: 'circle', size: 0.23, borderColor: '#f6e6c8', glowColor: '#e8b57a', glowRadius: 10, rotationSpeed: 0, pulseIntensity: 0.05 },
      spectrum: { style: 'smoothArea', barCount: 48, thickness: 2.5, maxHeight: 42, innerRadius: 0.3, colorMode: 'solid', colorA: '#f6e6c8', glow: 0.3, rotationSpeed: 1, smoothing: 0.86, mirror: 'none' },
      progress: { mode: 'bottom', color: '#f6e6c8', thickness: 2, opacity: 0.55, showTime: true },
      text: { title: 'Lo-Fi Minimal', artist: 'Noite Calma', color: '#f6e6c8', fontId: 'georgia', fontSize: 36 },
    }),
  },
  {
    id: 'synthwave-retro',
    name: 'Synthwave Retrô',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#12061f', colorB: '#3a0a3a', brightness: 0.7, saturation: 1.25, vignette: 0.5, beatZoom: 0.09 },
      particles: { enabled: true, count: 80, color: '#ff71ce', glow: 1.3, beatBoost: 1.5, shape: 'star', motion: 'rise' },
      center: { shape: 'diamond', size: 0.2, borderThickness: 5, borderColor: '#01cdfe', glowColor: '#ff71ce', glowRadius: 32, rotationSpeed: 6, pulseIntensity: 0.14 },
      spectrum: { style: 'linearCentered', barCount: 48, thickness: 8, minHeight: 10, maxHeight: 160, innerRadius: 0.18, rounding: 0.4, colorMode: 'gradient', colorA: '#01cdfe', colorB: '#ff71ce', glow: 1.05, rotationSpeed: 0, sensitivity: 1.5, mirror: 'bilateral' },
      camera: { rgbSplit: 0.2, vignettePulse: 0.25 },
      text: { title: 'Synthwave Retrô', artist: 'Noite Neon', color: '#ffd6f5', fontId: 'trebuchet' },
    }),
  },
  {
    id: 'cyberpunk-glitch',
    name: 'Cyberpunk Glitch',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      reactionBand: 'full',
      background: { colorA: '#05010a', colorB: '#120018', brightness: 0.6, saturation: 1.35, beatZoom: 0.1, beatShake: 0.7 },
      particles: { enabled: true, count: 90, color: '#39ff14', glow: 1.2, shape: 'square', motion: 'fall', trail: 0.25 },
      center: { shape: 'roundedSquare', size: 0.2, borderColor: '#39ff14', glowColor: '#ff2bd6', glowRadius: 28, rotationSpeed: 0, pulseIntensity: 0.16 },
      spectrum: {
        style: 'linearCentered',
        barCount: 56,
        thickness: 7,
        maxHeight: 150,
        colorMode: 'gradient',
        colorA: '#39ff14',
        colorB: '#ff2bd6',
        glow: 1.1,
        rotationSpeed: 0,
        mirror: 'bilateral',
        peaks: { enabled: true, gravity: 2.1, color: '#f8ff6a' },
      },
      camera: { rgbSplit: 0.55, flash: 0.12, flashColor: '#39ff14', glitch: true, glitchIntensity: 0.55, vignettePulse: 0.3 },
      text: { title: 'Cyberpunk Glitch', artist: 'Sinal Quebrado', color: '#eaffd8', fontId: 'consolas', stroke: 2, strokeColor: '#120018' },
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
    id: 'shorts-explosao',
    name: 'Shorts Explosão 9:16',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      aspect: '9:16',
      background: { colorA: '#080012', colorB: '#001428', brightness: 0.64, beatZoom: 0.16, beatShake: 0.5, saturation: 1.35 },
      particles: { enabled: true, count: 130, color: '#ffe66d', glow: 1.6, beatBoost: 2.2, shape: 'spark', motion: 'explode', trail: 0.55, sizeMax: 3.2 },
      center: { shape: 'star', size: 0.18, offsetY: -0.05, borderColor: '#ffffff', glowColor: '#ff4d6d', glowRadius: 36, rotationSpeed: 16, pulseIntensity: 0.2 },
      spectrum: {
        style: 'circularBars',
        barCount: 72,
        thickness: 4.2,
        maxHeight: 96,
        innerRadius: 0.26,
        colorMode: 'rainbow',
        glow: 1.2,
        rotationSpeed: 14,
        mirror: 'quad',
        echo: { layers: 2, delay: 0.48, scale: 0.11, opacity: 0.4, color1: '#ffe66d', color2: '#ff4d6d', color3: '#7af7ff' },
        peaks: { enabled: true, gravity: 1.7, color: '#ffffff' },
      },
      shockwave: { enabled: true, threshold: 0.38, speed: 1.5, thickness: 3, color: '#ffe66d', glow: 1.3 },
      progress: { mode: 'arc', color: '#ffe66d', thickness: 5, opacity: 0.9, showTime: true },
      text: { title: 'Shorts Explosão', artist: 'Vertical Mix', vertical: 0.9, fontSize: 46, color: '#ffffff' },
    }),
  },
  {
    id: 'neon-quad',
    name: 'Neon Espelhado 4X',
    settings: mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#040816', colorB: '#160428', brightness: 0.6, beatZoom: 0.11 },
      particles: { enabled: true, count: 84, color: '#9be7ff', glow: 1.3, shape: 'star', motion: 'orbit' },
      center: { shape: 'diamond', size: 0.18, borderColor: '#9be7ff', glowColor: '#ff4fd8', glowRadius: 30, rotationSpeed: 8, pulseIntensity: 0.15 },
      spectrum: {
        style: 'circularBars',
        barCount: 80,
        thickness: 4,
        maxHeight: 130,
        innerRadius: 0.25,
        colorMode: 'gradient',
        colorA: '#9be7ff',
        colorB: '#ff4fd8',
        glow: 1.15,
        rotationSpeed: 6,
        mirror: 'quad',
        echo: { layers: 2, delay: 0.5, scale: 0.09, opacity: 0.36, color1: '#9be7ff', color2: '#ff4fd8', color3: '#ffffff' },
        peaks: { enabled: true, gravity: 1.5, color: '#ffffff' },
      },
      shockwave: { enabled: true, threshold: 0.4, color: '#9be7ff', glow: 1.1 },
      text: { title: 'Neon Espelhado', artist: '4 Quadrantes', color: '#f4fbff', vertical: 0.93 },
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

export const LEGACY_PRESET_IDS = {
  [['trap', 'nation'].join('-')]: 'pulso-classico',
  [['trap', 'multi', 'layer'].join('-')]: 'aurora-multicamada',
  [['nc', 's', 'neon'].join('-')]: 'neon-pulse',
  [['nc', 's', 'shockwave'].join('-')]: 'onda-de-choque',
};

export function resolvePresetId(id) {
  return LEGACY_PRESET_IDS[id] || id;
}

export function getPresetById(id) {
  const resolved = resolvePresetId(id);
  return BUILTIN_PRESETS.find((p) => p.id === resolved) || null;
}

export function applyPreset(id, current = DEFAULT_SETTINGS) {
  const preset = getPresetById(id);
  if (!preset) return mergeSettings(DEFAULT_SETTINGS, current);
  const settings = mergeSettings(DEFAULT_SETTINGS, preset.settings);
  if (settings.background?.beatShake != null) {
    settings.shake.intensity = settings.background.beatShake;
  }
  return settings;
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
  if (!MIRROR_MODES.some((m) => m.id === s.spectrum.mirror)) errors.push('Modo de espelhamento inválido.');
  if (s.spectrum.barCount < 8 || s.spectrum.barCount > 180) errors.push('Quantidade de barras fora do intervalo.');
  if (s.center.size <= 0.05 || s.center.size >= 0.6) errors.push('Tamanho do elemento central fora do intervalo.');
  if (s.spectrum.echo.layers < 0 || s.spectrum.echo.layers > 3) errors.push('Camadas de eco fora do intervalo.');
  return { ok: errors.length === 0, errors, settings: s };
}

export function serializeProject(settings, meta = {}) {
  const checked = validateSettings(settings);
  return {
    type: 'sonivelo-project',
    version: 2,
    savedAt: new Date().toISOString(),
    meta,
    settings: checked.settings,
  };
}

export function parseProject(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  const knownTypes = new Set(['sonivelo-project', 'visualizador-musical-project']);
  if (!data || (data.type && !knownTypes.has(data.type) && !data.settings)) {
    throw new Error('Arquivo de projeto inválido.');
  }
  const settings = data.settings || data;
  const checked = validateSettings(settings);
  if (!checked.ok) throw new Error(checked.errors.join(' '));
  if (!settings.shake && settings.background && settings.background.beatShake != null) {
    checked.settings.shake.intensity = settings.background.beatShake;
  }
  if (data.meta?.presetId) {
    checked.settings.presetId = resolvePresetId(data.meta.presetId);
  }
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
