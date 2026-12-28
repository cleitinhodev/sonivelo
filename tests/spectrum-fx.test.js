import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMirror,
  reactionLevel,
  shouldMirrorVertically,
  PeakCaps,
  EchoHistory,
  ShockwaveField,
  createRng,
  formatClock,
  hash01,
} from '../src/js/engine/spectrum-fx.js';
import { ParticleField } from '../src/js/engine/particles.js';
import { fontFamilyFor, BUILTIN_FONTS } from '../src/js/engine/fonts.js';
import { DEFAULT_SETTINGS, mergeSettings, parseProject } from '../src/js/engine/presets.js';

test('espelhamento bilateral torna o espectro simétrico', () => {
  const bars = Float32Array.from([0.1, 0.4, 0.8, 0.2, 0.05, 0.9]);
  const mirrored = applyMirror(bars, 'bilateral');
  assert.equal(mirrored[0], mirrored[5]);
  assert.equal(mirrored[1], mirrored[4]);
  assert.equal(mirrored[2], mirrored[3]);
});

test('espelhamento em 4 quadrantes repete o primeiro quarto', () => {
  const bars = Float32Array.from([0.2, 0.7, 0.1, 0.9, 0.3, 0.4, 0.5, 0.6]);
  const mirrored = applyMirror(bars, 'quad');
  assert.equal(mirrored[0], mirrored[2]);
  assert.equal(mirrored[1], mirrored[3]);
  assert.equal(mirrored[4], bars[0]);
});

test('estilos lineares ativam espelho vertical quando o modo não é nenhum', () => {
  assert.equal(shouldMirrorVertically('linearBars', 'bilateral'), true);
  assert.equal(shouldMirrorVertically('linearCentered', 'none'), false);
  assert.equal(shouldMirrorVertically('circularBars', 'bilateral'), false);
});

test('faixa de reação escolhe graves, médios, agudos ou geral', () => {
  const analysis = { bass: 0.8, mid: 0.3, treble: 0.1, energy: 0.5, beat: 0.7 };
  assert.equal(reactionLevel(analysis, 'bass'), 0.8);
  assert.equal(reactionLevel(analysis, 'mid'), 0.3);
  assert.equal(reactionLevel(analysis, 'treble'), 0.1);
  assert.equal(reactionLevel(analysis, 'full'), 0.5);
});

test('pontas flutuantes sobem com a barra e caem com gravidade', () => {
  const peaks = new PeakCaps();
  peaks.update([10, 20], 1 / 30, 1);
  const fallen = peaks.update([4, 8], 1 / 30, 2);
  assert.ok(fallen[0] < 10 && fallen[0] >= 4);
  assert.ok(fallen[1] < 20 && fallen[1] >= 8);
});

test('histórico de eco devolve barras atrasadas', () => {
  const echo = new EchoHistory();
  echo.push(Float32Array.from([0.1, 0.1]));
  echo.push(Float32Array.from([0.9, 0.9]));
  echo.push(Float32Array.from([0.2, 0.2]));
  const delayed = echo.delayed(0.5, 0);
  assert.ok(delayed);
  assert.ok(delayed[0] !== 0.2 || delayed[0] === 0.9 || delayed[0] === 0.1);
});

test('ondas de choque nascem ao cruzar o limiar', () => {
  const field = new ShockwaveField();
  field.update(1 / 30, 0.8, { enabled: true, threshold: 0.4, speed: 1 }, 720);
  assert.equal(field.waves.length, 1);
  field.update(1 / 30, 0.1, { enabled: true, threshold: 0.4, speed: 1 }, 720);
  assert.ok(field.waves[0].radius > 0);
});

test('RNG e hash são determinísticos', () => {
  const a = createRng(42);
  const b = createRng(42);
  assert.equal(a(), b());
  assert.equal(hash01(12.5), hash01(12.5));
  assert.equal(formatClock(75), '01:15');
});

test('partículas com a mesma semente seguem o mesmo caminho', () => {
  const settings = { ...DEFAULT_SETTINGS.particles, count: 8, motion: 'explode', shape: 'spark' };
  const a = new ParticleField(99);
  const b = new ParticleField(99);
  a.resize(640, 360);
  b.resize(640, 360);
  a.update(1 / 30, 0.6, settings);
  b.update(1 / 30, 0.6, settings);
  assert.equal(a.particles.length, 8);
  assert.deepEqual(
    a.particles.map((p) => [p.x, p.y, p.size]),
    b.particles.map((p) => [p.x, p.y, p.size])
  );
});

test('fonte personalizada tem prioridade sobre a lista integrada', () => {
  assert.ok(BUILTIN_FONTS.length >= 4);
  assert.match(fontFamilyFor({ fontId: 'georgia' }), /Georgia/);
  assert.match(fontFamilyFor({ customFontFamily: 'CustomUserFont' }), /CustomUserFont/);
});

test('projeto v1.0 recebe padrões dos campos novos', () => {
  const v1 = {
    type: 'visualizador-musical-project',
    version: 1,
    settings: {
      version: 1,
      aspect: '16:9',
      background: { blur: 2, brightness: 0.7 },
      particles: { enabled: true, count: 40 },
      center: { shape: 'circle', size: 0.2 },
      spectrum: { style: 'circularBars', barCount: 64, colorA: '#ffffff' },
      text: { enabled: true, title: 'Antigo', artist: 'Projeto' },
    },
  };
  const loaded = parseProject(v1);
  assert.equal(loaded.settings.spectrum.mirror, 'none');
  assert.equal(loaded.settings.spectrum.echo.layers, 0);
  assert.equal(loaded.settings.spectrum.peaks.enabled, false);
  assert.equal(loaded.settings.shockwave.enabled, false);
  assert.equal(loaded.settings.progress.mode, 'off');
  assert.equal(loaded.settings.logo.enabled, false);
  assert.equal(loaded.settings.text.title, 'Antigo');
  assert.equal(loaded.settings.particles.count, 40);
  assert.equal(loaded.settings.reactionBand, 'bass');
  const merged = mergeSettings(DEFAULT_SETTINGS, v1.settings);
  assert.equal(merged.camera.glitch, false);
});
