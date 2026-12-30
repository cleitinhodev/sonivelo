import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hexagonVertices,
  starVertices,
  diamondVertices,
  pointInShape,
  fitRect,
  SHAPE_IDS,
} from '../src/js/engine/shapes.js';
import {
  BUILTIN_PRESETS,
  DEFAULT_SETTINGS,
  applyPreset,
  validateSettings,
  serializeProject,
  parseProject,
  previewSize,
  RESOLUTION_PRESETS,
} from '../src/js/engine/presets.js';
import { saveProjectJson, loadProjectJson } from '../src/js/engine/project.js';

test('formas geram a quantidade esperada de vértices', () => {
  assert.equal(hexagonVertices(0, 0, 10).length, 6);
  assert.equal(starVertices(0, 0, 10).length, 10);
  assert.equal(diamondVertices(0, 0, 10).length, 4);
});

test('ponto no centro pertence a todas as máscaras', () => {
  for (const shape of SHAPE_IDS) {
    assert.equal(pointInShape(shape, 50, 50, 50, 50, 20), true, shape);
  }
  assert.equal(pointInShape('circle', 90, 50, 50, 50, 20), false);
});

test('fitRect cover e contain preservam proporção', () => {
  const cover = fitRect(200, 100, 100, 100, 'cover');
  assert.ok(cover.w >= 100 && cover.h >= 100);
  const contain = fitRect(200, 100, 100, 100, 'contain');
  assert.ok(contain.w <= 100 && contain.h <= 100);
});

test('há predefinições válidas, inclusive as vitrines 1.1', () => {
  assert.ok(BUILTIN_PRESETS.length >= 10);
  const names = BUILTIN_PRESETS.map((p) => p.name);
  for (const required of [
    'Aurora Multicamada',
    'Onda de Choque',
    'Cyberpunk Glitch',
    'Lo-Fi Minimal',
    'Synthwave Retrô',
    'Shorts Explosão 9:16',
    'Neon Espelhado 4X',
  ]) {
    assert.ok(names.includes(required), required);
  }
  for (const preset of BUILTIN_PRESETS) {
    const checked = validateSettings(preset.settings);
    assert.equal(checked.ok, true, `${preset.name}: ${checked.errors.join(', ')}`);
  }
});

test('applyPreset mescla sobre os padrões', () => {
  const settings = applyPreset('neon-pulse');
  const legacy = applyPreset(['nc', 's', 'neon'].join('-'));
  assert.equal(legacy.center.shape, settings.center.shape);
  assert.equal(settings.spectrum.style, 'circularBars');
  assert.equal(settings.center.shape, 'hexagon');
  assert.equal(settings.spectrum.colorMode, 'gradient');
  assert.equal(settings.shake.intensity, 0.5);
});

test('projeto JSON faz round-trip', () => {
  const json = saveProjectJson(DEFAULT_SETTINGS, { audioPath: 'faixa.wav' });
  const loaded = loadProjectJson(json);
  assert.equal(loaded.settings.spectrum.barCount, DEFAULT_SETTINGS.spectrum.barCount);
  assert.equal(loaded.meta.audioPath, 'faixa.wav');
  const parsed = parseProject(serializeProject(applyPreset('shorts-vibrante')));
  assert.equal(parsed.settings.aspect, '9:16');
  const trap = applyPreset('aurora-multicamada');
  const legacyTrap = applyPreset(['trap', 'multi', 'layer'].join('-'));
  assert.equal(legacyTrap.spectrum.echo.layers, trap.spectrum.echo.layers);
  assert.equal(trap.spectrum.style, 'smoothArea');
  assert.equal(trap.spectrum.echo.layers, 3);
  assert.equal(trap.spectrum.mirror, 'bilateral');
});

test('preview e resoluções cobrem 16:9, 9:16 e 1:1', () => {
  assert.deepEqual(previewSize('16:9'), { width: 1280, height: 720 });
  assert.deepEqual(previewSize('9:16'), { width: 720, height: 1280 });
  assert.deepEqual(previewSize('1:1'), { width: 900, height: 900 });
  const ids = RESOLUTION_PRESETS.map((r) => r.id);
  for (const id of ['1920x1080', '1280x720', '1080x1920', '720x1280', '1080x1080']) {
    assert.ok(ids.includes(id));
  }
});
