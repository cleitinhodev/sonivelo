import { LiveAnalyzer, idleAnalysis } from './engine/audio-analyzer.js';
import {
  DEFAULT_SETTINGS,
  BUILTIN_PRESETS,
  RESOLUTION_PRESETS,
  mergeSettings,
  applyPreset,
  previewSize,
} from './engine/presets.js';
import { saveProjectJson, loadProjectJson } from './engine/project.js';
import { VisualizerEngine } from './engine/visualizer.js';
import { registerCustomFont } from './engine/fonts.js';
import {
  classifyPath,
  loadVisualFromPath,
  loadDefaultArtwork,
  updateAnimatedMedia,
  revokeMedia,
  mimeForPath,
} from './media.js';
import { VideoExporter, formatDuration } from './export/exporter.js';
import {
  ABOUT_LINKS,
  applyNeonPreference,
  formatVersionLabel,
  isSafeExternalUrl,
  readNeonPreference,
  writeNeonPreference,
} from './branding.js';

const canvas = document.getElementById('previewCanvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const engine = new VisualizerEngine();
const audioEl = new Audio();
audioEl.preload = 'auto';

const state = {
  settings: mergeSettings(DEFAULT_SETTINGS, {}),
  audioPath: null,
  audioName: '',
  duration: 0,
  playing: false,
  background: null,
  center: null,
  logo: null,
  fontPath: null,
  live: null,
  audioCtx: null,
  sourceNode: null,
  analyserNode: null,
  lastTs: performance.now(),
  seeking: false,
  exporting: false,
};

const exporter = new VideoExporter({
  engine,
  getSettings: () => state.settings,
  getMedia: () => ({ background: state.background, center: state.center, logo: state.logo }),
});

function $(id) {
  return document.getElementById(id);
}

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getByPath(obj, path) {
  return path.split('.').reduce((acc, key) => (acc ? acc[key] : undefined), obj);
}

function setByPath(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((acc, key) => acc[key], obj);
  target[last] = value;
}

function syncCustomHzVisibility() {
  document.querySelectorAll('[data-custom-for]').forEach((el) => {
    const path = el.getAttribute('data-custom-for');
    el.hidden = getByPath(state.settings, path) !== 'custom';
  });
}

function syncControlsFromSettings() {
  document.querySelectorAll('[data-bind]').forEach((el) => {
    const path = el.getAttribute('data-bind');
    const value = getByPath(state.settings, path);
    if (el.type === 'checkbox') el.checked = Boolean(value);
    else el.value = value;
  });
  document.querySelectorAll('[data-val]').forEach((el) => {
    const path = el.getAttribute('data-val');
    const value = getByPath(state.settings, path);
    el.textContent = typeof value === 'number' ? Number(value).toFixed(value % 1 ? 2 : 0) : value;
  });
  document.querySelectorAll('#aspectSeg button').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.aspect === state.settings.aspect);
  });
  resizePreview();
  syncCustomHzVisibility();
}

function bindControls() {
  document.querySelectorAll('[data-bind]').forEach((el) => {
    const path = el.getAttribute('data-bind');
    const eventName = el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'color' || el.type === 'text' ? 'change' : 'input';
    el.addEventListener(eventName, () => {
      let value;
      if (el.type === 'checkbox') value = el.checked;
      else if (el.type === 'range' || el.type === 'number') value = Number(el.value);
      else value = el.value;
      setByPath(state.settings, path, value);
      if (path === 'text.fontId') {
        state.settings.text.customFontFamily = '';
        $('fontName').textContent = 'Fonte integrada ativa.';
      }
      if (path === 'shake.intensity') state.settings.background.beatShake = value;
      if (path === 'shake.band' || path === 'particles.reactionBand') syncCustomHzVisibility();
      if (path === 'spectrum.barCount' || path === 'spectrum.smoothing' || path === 'spectrum.sensitivity' || path === 'spectrum.focus') {
        state.live?.configure({
          barCount: state.settings.spectrum.barCount,
          smoothing: state.settings.spectrum.smoothing,
          gain: state.settings.spectrum.sensitivity,
          focus: state.settings.spectrum.focus,
        });
      }
      const valEl = document.querySelector(`[data-val="${path}"]`);
      if (valEl) valEl.textContent = typeof value === 'number' ? Number(value).toFixed(value % 1 ? 2 : 0) : value;
    });
  });
}

function resizePreview() {
  const size = previewSize(state.settings.aspect);
  canvas.width = size.width;
  canvas.height = size.height;
  const frame = $('stageFrame');
  const stage = document.querySelector('.stage');
  const maxW = stage.clientWidth - 56;
  const maxH = stage.clientHeight - 40;
  const scale = Math.min(maxW / size.width, maxH / size.height);
  frame.style.width = `${Math.max(180, size.width * scale)}px`;
  frame.style.height = `${Math.max(180, size.height * scale)}px`;
}

function fillPresets() {
  const select = $('presetSelect');
  select.innerHTML = '<option value="">Personalizado</option>';
  for (const preset of BUILTIN_PRESETS) {
    const opt = document.createElement('option');
    opt.value = preset.id;
    opt.textContent = preset.name;
    select.appendChild(opt);
  }
}

function fillResolutions() {
  const select = $('exportResolution');
  select.innerHTML = '';
  for (const res of RESOLUTION_PRESETS) {
    const opt = document.createElement('option');
    opt.value = res.id;
    opt.textContent = res.label;
    select.appendChild(opt);
  }
}

async function ensureAudioGraph() {
  if (state.audioCtx) return;
  const ctxAudio = new AudioContext();
  const source = ctxAudio.createMediaElementSource(audioEl);
  const analyser = ctxAudio.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.55;
  analyser.minDecibels = -90;
  analyser.maxDecibels = -10;
  source.connect(analyser);
  analyser.connect(ctxAudio.destination);
  state.audioCtx = ctxAudio;
  state.sourceNode = source;
  state.analyserNode = analyser;
  state.live = new LiveAnalyzer(analyser, {
    barCount: state.settings.spectrum.barCount,
    smoothing: state.settings.spectrum.smoothing,
    gain: state.settings.spectrum.sensitivity,
    focus: state.settings.spectrum.focus,
  });
}

async function loadAudioPath(filePath) {
  const data = await window.desktop.readFile(filePath);
  const blob = new Blob([data], { type: mimeForPath(filePath) });
  const url = URL.createObjectURL(blob);
  audioEl.src = url;
  await audioEl.play().then(() => audioEl.pause()).catch(() => {});
  await new Promise((resolve) => {
    if (audioEl.readyState >= 1) resolve();
    else audioEl.onloadedmetadata = resolve;
  });
  state.audioPath = filePath;
  state.audioName = filePath.split(/[\\/]/).pop();
  state.duration = audioEl.duration || 0;
  $('audioName').textContent = state.audioName;
  $('btnPlay').disabled = false;
  $('timeline').disabled = false;
  $('timeTotal').textContent = formatTime(state.duration);
  $('exportEnd').value = state.duration ? state.duration.toFixed(1) : 0;
  await ensureAudioGraph();
}

function fileUrlToPath(url) {
  return window.desktop.fileUrlToPath(new URL(url, window.location.href).href);
}

async function resolveDemoPath() {
  const candidates = [
    fileUrlToPath('../assets/demo-beat.wav'),
    fileUrlToPath('../../assets/demo-beat.wav'),
  ];
  for (const candidate of candidates) {
    if (await window.desktop.exists(candidate)) return candidate;
  }
  return candidates[0];
}

async function loadDemoAudio() {
  try {
    const demoPath = await resolveDemoPath();
    if (!(await window.desktop.exists(demoPath))) {
      throw new Error('demo ausente');
    }
    await loadAudioPath(demoPath);
    state.audioName = 'Faixa de demonstração';
    $('audioName').textContent = state.audioName;
    return true;
  } catch (err) {
    $('audioName').textContent = 'Faixa de demonstração indisponível. Carregue um arquivo de áudio.';
    return false;
  }
}

async function setBackground(filePath) {
  revokeMedia(state.background);
  state.background = await loadVisualFromPath(filePath);
  $('backgroundName').textContent = filePath.split(/[\\/]/).pop();
}

async function setCenter(filePath) {
  revokeMedia(state.center);
  state.center = await loadVisualFromPath(filePath);
  $('centerName').textContent = filePath.split(/[\\/]/).pop();
}

async function resetCenter() {
  revokeMedia(state.center);
  state.center = await loadDefaultArtwork();
  $('centerName').textContent = 'Arte padrão ativa.';
}

async function setLogo(filePath) {
  revokeMedia(state.logo);
  state.logo = await loadVisualFromPath(filePath);
  state.settings.logo.enabled = true;
  $('logoName').textContent = filePath.split(/[\\/]/).pop();
  syncControlsFromSettings();
}

function clearLogo() {
  revokeMedia(state.logo);
  state.logo = null;
  state.settings.logo.enabled = false;
  $('logoName').textContent = "Nenhuma marca d'água carregada.";
  syncControlsFromSettings();
}

async function loadCustomFont(filePath) {
  const data = await window.desktop.readFile(filePath);
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const family = 'CustomUserFont';
  await registerCustomFont(copy, family);
  state.settings.text.customFontFamily = family;
  state.fontPath = filePath;
  $('fontName').textContent = filePath.split(/[\\/]/).pop();
}

function currentAnalysis(timeSec) {
  if (state.live && state.audioPath && !audioEl.paused) {
    return state.live.sample();
  }
  if (state.live && state.audioPath && audioEl.currentTime > 0) {
    return state.live.sample();
  }
  return idleAnalysis(timeSec, state.settings.spectrum.barCount);
}

function playbackState() {
  return {
    current: state.audioPath ? audioEl.currentTime : 0,
    duration: state.duration || 0,
  };
}

function tick(ts) {
  const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
  state.lastTs = ts;
  if (state.exporting) {
    requestAnimationFrame(tick);
    return;
  }
  const timeSec = state.audioPath ? audioEl.currentTime : ts / 1000;
  updateAnimatedMedia(state.background, timeSec);
  updateAnimatedMedia(state.center, timeSec);
  const analysis = currentAnalysis(timeSec);
  engine.render(
    ctx,
    state.settings,
    analysis,
    { background: state.background, center: state.center, logo: state.logo },
    timeSec,
    dt,
    playbackState()
  );

  if (state.audioPath && !state.seeking) {
    $('timeCurrent').textContent = formatTime(audioEl.currentTime);
    if (state.duration) $('timeline').value = String(Math.round((audioEl.currentTime / state.duration) * 1000));
  }
  requestAnimationFrame(tick);
}

async function togglePlay() {
  if (!state.audioPath) return;
  await ensureAudioGraph();
  if (state.audioCtx.state === 'suspended') await state.audioCtx.resume();
  if (audioEl.paused) {
    await audioEl.play();
    state.playing = true;
    $('btnPlay').textContent = '❚❚';
  } else {
    audioEl.pause();
    state.playing = false;
    $('btnPlay').textContent = '▶';
  }
}

function setupTransport() {
  $('btnPlay').addEventListener('click', togglePlay);
  $('volume').addEventListener('input', () => {
    audioEl.volume = Number($('volume').value);
  });
  audioEl.volume = 0.9;
  $('timeline').addEventListener('input', () => {
    state.seeking = true;
    if (state.duration) audioEl.currentTime = (Number($('timeline').value) / 1000) * state.duration;
    $('timeCurrent').textContent = formatTime(audioEl.currentTime);
  });
  $('timeline').addEventListener('change', () => {
    state.seeking = false;
  });
  audioEl.addEventListener('ended', () => {
    state.playing = false;
    $('btnPlay').textContent = '▶';
  });
  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Space' && ev.target.tagName !== 'INPUT' && ev.target.tagName !== 'SELECT') {
      ev.preventDefault();
      togglePlay();
    }
  });
}

function setupPanels() {
  const workspace = document.querySelector('.workspace');
  document.querySelectorAll('[data-collapse]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const side = btn.dataset.collapse;
      workspace.classList.add(`${side}-collapsed`);
      document.querySelector(`[data-reopen="${side}"]`).hidden = false;
      resizePreview();
    });
  });
  document.querySelectorAll('[data-reopen]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const side = btn.dataset.reopen;
      workspace.classList.remove(`${side}-collapsed`);
      btn.hidden = true;
      resizePreview();
    });
  });
}

function setupTabs() {
  $('visualTabs').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-tab]');
    if (!btn) return;
    document.querySelectorAll('#visualTabs button').forEach((el) => el.classList.toggle('active', el === btn));
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.hidden = panel.dataset.panel !== btn.dataset.tab;
    });
  });
}

function setupAspect() {
  $('aspectSeg').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-aspect]');
    if (!btn) return;
    state.settings.aspect = btn.dataset.aspect;
    syncControlsFromSettings();
  });
}

async function pickAudio() {
  const filePath = await window.desktop.openAudio();
  if (filePath) await loadAudioPath(filePath);
}

async function pickMedia(target) {
  const filePath = await window.desktop.openMedia();
  if (!filePath) return;
  if (target === 'background') await setBackground(filePath);
  else await setCenter(filePath);
}

function setupFiles() {
  $('btnOpenAudio').addEventListener('click', pickAudio);
  $('btnDemoAudio').addEventListener('click', async () => {
    const ok = await loadDemoAudio();
    if (ok) await togglePlay();
  });
  $('btnOpenBackground').addEventListener('click', () => pickMedia('background'));
  $('btnOpenCenter').addEventListener('click', () => pickMedia('center'));
  $('btnClearBackground').addEventListener('click', () => {
    revokeMedia(state.background);
    state.background = null;
    $('backgroundName').textContent = 'Sem mídia: degradê personalizado.';
  });
  $('btnResetCenter').addEventListener('click', resetCenter);
  $('btnLoadFont').addEventListener('click', async () => {
    const filePath = await window.desktop.openFont();
    if (filePath) await loadCustomFont(filePath);
  });
  $('btnLoadLogo').addEventListener('click', async () => {
    const filePath = await window.desktop.openLogo();
    if (filePath) await setLogo(filePath);
  });
  $('btnClearLogo').addEventListener('click', clearLogo);

  const stage = document.querySelector('.stage');
  stage.addEventListener('dragover', (ev) => {
    ev.preventDefault();
    stage.classList.add('dragging');
  });
  stage.addEventListener('dragleave', () => stage.classList.remove('dragging'));
  stage.addEventListener('drop', async (ev) => {
    ev.preventDefault();
    stage.classList.remove('dragging');
    const file = ev.dataTransfer.files[0];
    if (!file) return;
    const filePath = window.desktop.getPathForFile(file);
    if (!filePath) return;
    const kind = classifyPath(filePath);
    if (kind === 'audio') await loadAudioPath(filePath);
    else if (kind !== 'unknown') await setCenter(filePath);
  });
}

function setupPresetsAndProject() {
  $('presetSelect').addEventListener('change', () => {
    const id = $('presetSelect').value;
    if (!id) return;
    state.settings = applyPreset(id, state.settings);
    if (state.settings.aspect) syncControlsFromSettings();
    else syncControlsFromSettings();
    state.live?.configure({
      barCount: state.settings.spectrum.barCount,
      smoothing: state.settings.spectrum.smoothing,
      gain: state.settings.spectrum.sensitivity,
      focus: state.settings.spectrum.focus,
    });
    engine.resetMotion();
  });

  $('btnSaveProject').addEventListener('click', async () => {
    const filePath = await window.desktop.saveProjectDialog();
    if (!filePath) return;
    const json = saveProjectJson(state.settings, {
      audioPath: state.audioPath,
      backgroundPath: state.background?.path || null,
      centerPath: state.center?.path || null,
      logoPath: state.logo?.path || null,
      fontPath: state.fontPath,
    });
    await window.desktop.writeFile(filePath, json);
  });

  $('btnLoadProject').addEventListener('click', async () => {
    const filePath = await window.desktop.openProjectDialog();
    if (!filePath) return;
    const raw = await window.desktop.readFile(filePath);
    const text = new TextDecoder().decode(raw);
    const project = loadProjectJson(text);
    state.settings = project.settings;
    syncControlsFromSettings();
    if (project.meta.audioPath && (await window.desktop.exists(project.meta.audioPath))) {
      await loadAudioPath(project.meta.audioPath);
    }
    if (project.meta.backgroundPath && (await window.desktop.exists(project.meta.backgroundPath))) {
      await setBackground(project.meta.backgroundPath);
    }
    if (project.meta.centerPath && (await window.desktop.exists(project.meta.centerPath))) {
      await setCenter(project.meta.centerPath);
    }
    if (project.meta.logoPath && (await window.desktop.exists(project.meta.logoPath))) {
      await setLogo(project.meta.logoPath);
    }
    if (project.meta.fontPath && (await window.desktop.exists(project.meta.fontPath))) {
      await loadCustomFont(project.meta.fontPath);
    }
  });
}

function setupChrome() {
  const neonEnabled = readNeonPreference(window.localStorage);
  applyNeonPreference(document, neonEnabled);
  $('neonToggle').checked = neonEnabled;

  $('btnSettings').addEventListener('click', () => {
    $('settingsModal').hidden = false;
  });
  $('btnCloseSettings').addEventListener('click', () => {
    $('settingsModal').hidden = true;
  });
  $('neonToggle').addEventListener('change', () => {
    const enabled = $('neonToggle').checked;
    writeNeonPreference(window.localStorage, enabled);
    applyNeonPreference(document, enabled);
  });

  $('btnAbout').addEventListener('click', async () => {
    $('aboutModal').hidden = false;
    try {
      const info = await window.desktop.getAppInfo();
      $('aboutVersion').textContent = formatVersionLabel(info.version);
      $('brandVersion').textContent = 'Estúdio de Visualização Musical';
    } catch (_) {
      $('aboutVersion').textContent = formatVersionLabel('1.1.0');
    }
  });
  $('btnCloseAbout').addEventListener('click', () => {
    $('aboutModal').hidden = true;
  });
  document.querySelectorAll('.about-link').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const url = btn.getAttribute('data-external');
      if (!isSafeExternalUrl(url)) return;
      await window.desktop.openExternal(url);
    });
  });

  window.desktop.getAppInfo?.().then((info) => {
    if (info?.version) $('brandVersion').textContent = 'Estúdio de Visualização Musical';
  }).catch(() => {});
}

function setupExport() {
  const modal = $('exportModal');
  $('btnExport').addEventListener('click', () => {
    modal.hidden = false;
    const match = RESOLUTION_PRESETS.find((r) => r.aspect === state.settings.aspect);
    if (match) $('exportResolution').value = match.id;
    if (state.duration) $('exportEnd').value = state.duration.toFixed(1);
  });
  $('btnCloseExport').addEventListener('click', () => {
    if (!exporter.running) modal.hidden = true;
  });
  $('btnCancelExport').addEventListener('click', async () => {
    await exporter.cancel();
  });
  $('btnStartExport').addEventListener('click', () => startExportFromUi());
}

async function startExportFromUi(forced = null) {
  const errorEl = $('exportError');
  errorEl.hidden = true;
  if (!state.audioPath) {
    errorEl.hidden = false;
    errorEl.textContent = 'Carregue uma faixa de áudio antes de exportar.';
    return null;
  }
  const res = RESOLUTION_PRESETS.find((r) => r.id === $('exportResolution').value) || RESOLUTION_PRESETS[0];
  const fps = Number($('exportFps').value);
  const quality = $('exportQuality').value;
  const startSec = Number($('exportStart').value) || 0;
  let endSec = Number($('exportEnd').value) || state.duration;
  if (!endSec) endSec = state.duration;
  const outputPath = forced?.outputPath || (await window.desktop.saveVideoDialog(`${(state.settings.text.title || 'visualizador').replace(/\s+/g, '-').toLowerCase()}.mp4`));
  if (!outputPath) return null;

  $('exportProgressWrap').hidden = false;
  $('btnCancelExport').hidden = false;
  $('btnStartExport').disabled = true;
  state.exporting = true;
  audioEl.pause();
  $('btnPlay').textContent = '▶';

  try {
    const result = await exporter.exportVideo(
      {
        audioPath: forced?.audioPath || state.audioPath,
        outputPath,
        width: forced?.width || res.width,
        height: forced?.height || res.height,
        fps: forced?.fps || fps,
        quality: forced?.quality || quality,
        startSec: forced?.startSec ?? startSec,
        endSec: forced?.endSec ?? endSec,
      },
      (p) => {
        $('exportProgressBar').style.width = `${Math.round(p.ratio * 100)}%`;
        $('exportProgressText').textContent = `Quadro ${p.frame}/${p.totalFrames} · ${Math.round(p.ratio * 100)}% · decorrido ${formatDuration(p.elapsedMs)} · restante ${formatDuration(p.remainingMs)}`;
      }
    );
    $('exportProgressText').textContent = `Exportação concluída: ${result.outputPath}`;
    return result;
  } catch (err) {
    errorEl.hidden = false;
    errorEl.textContent = err.message || String(err);
    throw err;
  } finally {
    state.exporting = false;
    $('btnStartExport').disabled = false;
    $('btnCancelExport').hidden = true;
  }
}

async function runE2E() {
  const params = new URLSearchParams(window.location.search);
  const outDir = params.get('outDir');
  const resultPath = `${outDir}/e2e-result.json`;
  try {
    await loadDemoAudio();
    const artwork = fileUrlToPath('../assets/demo-artwork.png');
    if (await window.desktop.exists(artwork)) {
      await setBackground(artwork);
    }
    await resetCenter();
    await togglePlay();
    await new Promise((r) => setTimeout(r, 800));

    const exports = [];
    const jobs = [
      { name: 'export-16x9.mp4', width: 1280, height: 720, aspect: '16:9', preset: 'aurora-multicamada' },
      { name: 'export-9x16.mp4', width: 720, height: 1280, aspect: '9:16', preset: 'shorts-explosao' },
    ];
    for (const job of jobs) {
      state.settings = applyPreset(job.preset);
      state.settings.aspect = job.aspect;
      syncControlsFromSettings();
      state.live?.configure({
        barCount: state.settings.spectrum.barCount,
        smoothing: state.settings.spectrum.smoothing,
        gain: state.settings.spectrum.sensitivity,
        focus: state.settings.spectrum.focus,
      });
      await document.fonts.ready;
      const outputPath = `${outDir}/${job.name}`;
      state.exporting = true;
      const result = await exporter.exportVideo({
        audioPath: state.audioPath,
        outputPath,
        width: job.width,
        height: job.height,
        fps: 30,
        quality: 'rapida',
        startSec: 0,
        endSec: Math.min(2.4, state.duration || 2.4),
      });
      exports.push(result);
      state.exporting = false;
    }
    await window.desktop.writeE2EResult(resultPath, { ok: true, exports, audioPath: state.audioPath });
  } catch (err) {
    await window.desktop.writeE2EResult(resultPath, { ok: false, error: err.message || String(err) });
  } finally {
    await window.desktop.quitApp();
  }
}

async function runCapture() {
  const params = new URLSearchParams(window.location.search);
  const outDir = params.get('outDir');
  const resultPath = `${outDir}/capture-result.json`;
  try {
    await loadDemoAudio();
    const artwork = fileUrlToPath('../assets/demo-artwork.png');
    if (await window.desktop.exists(artwork)) await setBackground(artwork);
    await resetCenter();
    try {
      await togglePlay();
    } catch (_) {}

    const shots = [
      { preset: 'aurora-multicamada', aspect: '16:9', ui: 'sonivelo-16x9.png', wait: 1400 },
      { preset: 'shorts-explosao', aspect: '9:16', ui: 'sonivelo-9x16.png', wait: 1400 },
    ];
    const files = [];
    for (const shot of shots) {
      $('aboutModal').hidden = true;
      $('settingsModal').hidden = true;
      state.settings = applyPreset(shot.preset);
      state.settings.aspect = shot.aspect;
      $('presetSelect').value = shot.preset;
      syncControlsFromSettings();
      state.live?.configure({
        barCount: state.settings.spectrum.barCount,
        smoothing: state.settings.spectrum.smoothing,
        gain: state.settings.spectrum.sensitivity,
        focus: state.settings.spectrum.focus,
      });
      engine.resetMotion();
      await new Promise((r) => setTimeout(r, shot.wait));
      const png = await window.desktop.capturePage();
      const uiDest = `${outDir}/${shot.ui}`;
      await window.desktop.writeBuffer(uiDest, png);
      files.push(uiDest);
    }
    $('btnAbout').click();
    await new Promise((r) => setTimeout(r, 500));
    const aboutPng = await window.desktop.capturePage();
    const aboutDest = `${outDir}/sonivelo-sobre.png`;
    await window.desktop.writeBuffer(aboutDest, aboutPng);
    files.push(aboutDest);
    $('aboutModal').hidden = true;

    state.settings = applyPreset('neon-pulse');
    $('presetSelect').value = 'neon-pulse';
    syncControlsFromSettings();
    const particleFold = document.querySelector('#leftPanel details.fold:nth-of-type(3)');
    if (particleFold) particleFold.open = true;
    document.getElementById('particleBand')?.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 400));
    const particlePng = await window.desktop.capturePage();
    const particleDest = `${outDir}/sonivelo-particulas.png`;
    await window.desktop.writeBuffer(particleDest, particlePng);
    files.push(particleDest);

    const bgFold = document.querySelector('#leftPanel details.fold:nth-of-type(2)');
    if (bgFold) bgFold.open = true;
    document.getElementById('shakeBand')?.scrollIntoView({ block: 'start' });
    await new Promise((r) => setTimeout(r, 400));
    const shakePng = await window.desktop.capturePage();
    const shakeDest = `${outDir}/sonivelo-tremor.png`;
    await window.desktop.writeBuffer(shakeDest, shakePng);
    files.push(shakeDest);
    await window.desktop.writeE2EResult(resultPath, { ok: true, files });
  } catch (err) {
    await window.desktop.writeE2EResult(resultPath, { ok: false, error: err.message || String(err) });
  } finally {
    await window.desktop.quitApp();
  }
}

async function boot() {
  fillPresets();
  fillResolutions();
  bindControls();
  setupTransport();
  setupPanels();
  setupTabs();
  setupAspect();
  setupFiles();
  setupPresetsAndProject();
  setupChrome();
  setupExport();
  await resetCenter();
  state.settings = applyPreset('aurora-multicamada');
  $('presetSelect').value = 'aurora-multicamada';
  syncControlsFromSettings();
  window.addEventListener('resize', resizePreview);
  requestAnimationFrame(tick);

  const params = new URLSearchParams(window.location.search);
  if (params.get('demo') === '1' || params.get('e2e') === '1' || params.get('capture') === '1') {
    await loadDemoAudio();
    const artwork = fileUrlToPath('../assets/demo-artwork.png');
    if (await window.desktop.exists(artwork)) {
      await setBackground(artwork);
    }
    await resetCenter();
    if (params.get('demo') === '1') {
      try {
        await togglePlay();
      } catch (_) {}
    }
  }
  if (params.get('e2e') === '1') {
    await runE2E();
  }
  if (params.get('capture') === '1') {
    await runCapture();
  }
  if (params.get('renderCheck') === '1') {
    await runRenderCheck();
  }
  if (params.get('exportSamples') === '1') {
    await runExportSamples();
  }
}

function countQuadrants(pixels, width, height, match) {
  const counts = [0, 0, 0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (!match(pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3])) continue;
      const q = (x < width / 2 ? 0 : 1) + (y < height / 2 ? 0 : 2);
      counts[q] += 1;
    }
  }
  return counts;
}

async function runRenderCheck() {
  const params = new URLSearchParams(window.location.search);
  const outDir = params.get('outDir');
  const resultPath = `${outDir}/render-check.json`;
  try {
    state.exporting = true;
    const particleSettings = mergeSettings(DEFAULT_SETTINGS, {
      background: { colorA: '#02030a', colorB: '#02030a', brightness: 1, vignette: 0, beatZoom: 0, blur: 0 },
      shake: { intensity: 0, rotation: 0 },
      particles: {
        enabled: true,
        count: 140,
        color: '#ff00ff',
        glow: 0,
        opacity: 1,
        size: 3.2,
        sizeMin: 1.4,
        sizeMax: 2.6,
        motion: 'float',
        trail: 0,
        reactGlow: false,
        reactSize: false,
      },
      spectrum: { colorA: '#111111', colorB: '#111111', glow: 0, maxHeight: 4, minHeight: 0, barCount: 8 },
      center: { size: 0.06, glowRadius: 0, borderThickness: 0, pulseIntensity: 0 },
      text: { enabled: false },
      camera: { vignettePulse: 0, rgbSplit: 0, flash: 0, glitch: false },
      logo: { enabled: false },
      progress: { mode: 'off' },
    });
    const sizes = [
      [1280, 720],
      [1920, 1080],
      [720, 1280],
      [1080, 1920],
      [1080, 1080],
    ];
    const coverage = [];
    for (const [width, height] of sizes) {
      const preview = document.createElement('canvas');
      preview.width = 1280;
      preview.height = 720;
      const target = document.createElement('canvas');
      target.width = width;
      target.height = height;
      engine.resetMotion();
      const analysis = idleAnalysis(0.4, particleSettings.spectrum.barCount);
      for (let i = 0; i < 8; i++) {
        engine.render(preview.getContext('2d'), particleSettings, analysis, {}, i / 30, 1 / 30, { current: 0, duration: 1 });
      }
      for (let i = 0; i < 10; i++) {
        engine.render(target.getContext('2d', { willReadFrequently: true }), particleSettings, analysis, {}, (8 + i) / 30, 1 / 30, {
          current: 0,
          duration: 1,
        });
      }
      const pixels = target.getContext('2d').getImageData(0, 0, width, height).data;
      const counts = countQuadrants(pixels, width, height, (r, g, b) => r > 140 && b > 140 && g < 120);
      if (counts.some((n) => n < 8)) {
        throw new Error(`Partículas concentradas em ${width}x${height}: ${counts.join(',')}`);
      }
      coverage.push({ width, height, counts });
    }

    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 320;
    bgCanvas.height = 180;
    const bgCtx = bgCanvas.getContext('2d');
    bgCtx.fillStyle = '#f0c36a';
    bgCtx.fillRect(0, 0, 320, 180);
    const shakeMedia = { background: { drawable: bgCanvas } };
    const shakeBase = {
      background: { colorA: '#05060c', colorB: '#05060c', brightness: 1, vignette: 0, beatZoom: 0.12, blur: 0, saturation: 1, fit: 'cover' },
      shake: { intensity: 1.5, maxOffset: 2.5, rotation: 1.2, speed: 1.4, band: 'full', threshold: 0, sensitivity: 1.4 },
      particles: { enabled: false },
      spectrum: { glow: 0, colorA: '#05060c', colorB: '#05060c', maxHeight: 2, minHeight: 0 },
      center: { size: 0.06, glowRadius: 0, borderThickness: 0 },
      text: { enabled: false },
      camera: { vignettePulse: 0 },
    };
    const shakeCanvas = document.createElement('canvas');
    shakeCanvas.width = 640;
    shakeCanvas.height = 360;
    const shakeCtx = shakeCanvas.getContext('2d', { willReadFrequently: true });
    const shakeAnalysis = { ...idleAnalysis(0.2, 8), bass: 1, mid: 1, treble: 1, energy: 1 };
    const cornerIndexes = [0, 639 * 4, 359 * 640 * 4, (359 * 640 + 639) * 4];

    const shakeSettings = mergeSettings(DEFAULT_SETTINGS, shakeBase);
    engine.resetMotion();
    let minCorner = 255;
    for (let i = 0; i < 24; i++) {
      engine.render(shakeCtx, shakeSettings, shakeAnalysis, shakeMedia, i / 30, 1 / 30, { current: 0, duration: 1 });
      const pixels = shakeCtx.getImageData(0, 0, 640, 360).data;
      for (const idx of cornerIndexes) {
        minCorner = Math.min(minCorner, pixels[idx], pixels[idx + 1], pixels[idx + 2]);
      }
    }
    if (minCorner < 90) {
      throw new Error(`Canto vazou durante o tremor: canal mínimo ${minCorner}`);
    }

    const vignetteSettings = mergeSettings(DEFAULT_SETTINGS, {
      ...shakeBase,
      background: { ...shakeBase.background, vignette: 0.92 },
    });
    engine.resetMotion();
    let maxVignetteCorner = 0;
    for (let i = 0; i < 24; i++) {
      engine.render(shakeCtx, vignetteSettings, shakeAnalysis, shakeMedia, i / 30, 1 / 30, { current: 0, duration: 1 });
      const pixels = shakeCtx.getImageData(0, 0, 640, 360).data;
      for (const idx of cornerIndexes) {
        maxVignetteCorner = Math.max(maxVignetteCorner, pixels[idx], pixels[idx + 1], pixels[idx + 2]);
      }
    }
    if (maxVignetteCorner > 120) {
      throw new Error(`Vinheta vazou durante o tremor: canal máximo ${maxVignetteCorner}`);
    }

    await window.desktop.writeE2EResult(resultPath, { ok: true, coverage, minCorner, maxVignetteCorner });
  } catch (err) {
    await window.desktop.writeE2EResult(resultPath, { ok: false, error: err.message || String(err) });
  } finally {
    await window.desktop.quitApp();
  }
}

async function runExportSamples() {
  const params = new URLSearchParams(window.location.search);
  const outDir = params.get('outDir');
  const resultPath = `${outDir}/sample-export.json`;
  try {
    await loadDemoAudio();
    await resetCenter();
    state.settings = mergeSettings(applyPreset('neon-pulse'), {
      particles: { enabled: true, count: 120, color: '#ffe66d', glow: 1.2, reactionBand: 'bass', reactSpawn: true },
      shake: { intensity: 1.35, maxOffset: 1.8, rotation: 0.35, band: 'bass', minHz: 20, maxHz: 150, threshold: 0.02 },
      text: { title: 'Sonivelo', artist: 'Amostra 1.1' },
    });
    state.exporting = true;
    const jobs = [
      { name: 'sonivelo-sample-1920x1080.mp4', width: 1920, height: 1080 },
      { name: 'sonivelo-sample-1080x1920.mp4', width: 1080, height: 1920 },
    ];
    const files = [];
    for (const job of jobs) {
      const outputPath = `${outDir}/${job.name}`;
      await exporter.exportVideo({
        audioPath: state.audioPath,
        outputPath,
        width: job.width,
        height: job.height,
        fps: 24,
        quality: 'rapida',
        startSec: 0,
        endSec: Math.min(2.2, state.duration || 2.2),
      });
      files.push(outputPath);
    }
    await window.desktop.writeE2EResult(resultPath, { ok: true, files });
  } catch (err) {
    await window.desktop.writeE2EResult(resultPath, { ok: false, error: err.message || String(err) });
  } finally {
    state.exporting = false;
    await window.desktop.quitApp();
  }
}

window.__visualizerApp = {
  state,
  engine,
  aboutLinks: ABOUT_LINKS,
  loadAudioPath,
  loadDemoAudio,
  setBackground,
  setCenter,
  setLogo,
  loadCustomFont,
  startExportFromUi,
  applyPreset: (id) => {
    state.settings = applyPreset(id);
    syncControlsFromSettings();
  },
};

boot();
