import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ParticleField } from '../src/js/engine/particles.js';
import { DEFAULT_SETTINGS, mergeSettings, parseProject } from '../src/js/engine/presets.js';
import { followEnvelope, shapedReaction } from '../src/js/engine/reaction.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

function quadrantCounts(particles, width, height) {
  const counts = [0, 0, 0, 0];
  for (const p of particles) {
    const q = (p.x < width / 2 ? 0 : 1) + (p.y < height / 2 ? 0 : 2);
    counts[q] += 1;
  }
  return counts;
}

test('partículas cobrem o quadro depois de trocar a resolução do preview pela exportação', () => {
  const settings = { ...DEFAULT_SETTINGS.particles, count: 80, motion: 'float' };
  const field = new ParticleField(7);
  field.resize(1280, 720);
  for (let i = 0; i < 12; i++) field.update(1 / 30, 0.4, settings);

  for (const [width, height] of [
    [1920, 1080],
    [1080, 1920],
    [1280, 720],
    [1080, 1080],
  ]) {
    field.resize(width, height);
    field.update(1 / 30, 0.4, settings);
    const counts = quadrantCounts(field.particles, width, height);
    assert.ok(
      counts.every((n) => n >= 4),
      `${width}x${height} ficou sem partículas em algum quadrante: ${counts.join(',')}`
    );
    const maxX = Math.max(...field.particles.map((p) => p.x));
    const maxY = Math.max(...field.particles.map((p) => p.y));
    assert.ok(maxX > width * 0.7, `partículas não alcançam a direita em ${width}x${height}`);
    assert.ok(maxY > height * 0.7, `partículas não alcançam a base em ${width}x${height}`);
  }
});

test('reação personalizada respeita faixa, limiar e envelope', () => {
  const analysis = {
    bins: new Float32Array(1024).fill(0.02),
    sampleRate: 44100,
    fftSize: 2048,
    bass: 0.8,
    mid: 0.1,
    treble: 0.05,
    energy: 0.4,
  };
  analysis.bins[8] = 0.9;
  const custom = shapedReaction(analysis, { band: 'custom', minHz: 20, maxHz: 180, sensitivity: 1, threshold: 0.05 });
  const quiet = shapedReaction(analysis, { band: 'treble', sensitivity: 1, threshold: 0.4 });
  assert.ok(custom > 0.1);
  assert.equal(quiet, 0);
  const env = followEnvelope(0, 1, 0.8, 0.2, 1 / 30);
  assert.ok(env > 0 && env < 1);
});

test('projeto 1.0 preserva o tremor antigo e ganha os controles novos', () => {
  const loaded = parseProject({
    type: 'sonivelo-project',
    version: 2,
    settings: {
      background: { beatShake: 0.82 },
      particles: { enabled: true, count: 40 },
    },
  });
  assert.equal(loaded.settings.shake.intensity, 0.82);
  assert.equal(loaded.settings.particles.reactionBand, 'bass');
  assert.equal(loaded.settings.shake.band, 'bass');
  const merged = mergeSettings(DEFAULT_SETTINGS, { particles: { count: 12 } });
  assert.equal(merged.particles.reactSpeed, true);
});

test('renderização confirma partículas em todos os quadrantes e cantos sem vazamento no tremor', async () => {
  const outDir = path.join(root, 'tests', 'output', 'render-check');
  fs.mkdirSync(outDir, { recursive: true });
  const resultPath = path.join(outDir, 'render-check.json');
  if (fs.existsSync(resultPath)) fs.unlinkSync(resultPath);
  const electronBin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'electron.cmd' : 'electron');
  const child = spawn(electronBin, ['.', '--render-check', `--out-dir=${outDir}`, '--no-sandbox'], {
    cwd: root,
    stdio: 'ignore',
  });
  const started = Date.now();
  const result = await new Promise((resolve, reject) => {
    const timer = setInterval(() => {
      if (fs.existsSync(resultPath)) {
        clearInterval(timer);
        resolve(JSON.parse(fs.readFileSync(resultPath, 'utf8')));
      } else if (Date.now() - started > 60000) {
        clearInterval(timer);
        child.kill('SIGKILL');
        reject(new Error('render-check excedeu o tempo limite'));
      }
    }, 200);
    child.on('exit', (code) => {
      if (!fs.existsSync(resultPath)) {
        clearInterval(timer);
        reject(new Error(`render-check encerrou com código ${code}`));
      }
    });
  });
  assert.equal(result.ok, true, result.error || 'render-check falhou');
  assert.ok(result.minCorner >= 90);
  assert.ok(result.maxVignetteCorner <= 120);
  assert.equal(result.coverage.length, 5);
});
