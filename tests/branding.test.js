import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  ABOUT_LINKS,
  APP_NAME,
  applyNeonPreference,
  formatVersionLabel,
  isSafeExternalUrl,
  readNeonPreference,
  writeNeonPreference,
} from '../src/js/branding.js';
import { parseProject, serializeProject, DEFAULT_SETTINGS } from '../src/js/engine/presets.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
  };
}

test('package.json identifica o Sonivelo 1.1.0 de CleitinhoDEV', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'sonivelo');
  assert.equal(pkg.version, '1.1.0');
  assert.equal(pkg.productName, 'Sonivelo');
  assert.equal(pkg.author, 'CleitinhoDEV');
  assert.equal(pkg.homepage, 'https://www.bugzinho.com/');
  assert.equal(pkg.repository, 'https://github.com/cleitinhodev/sonivelo');
  assert.equal(pkg.build.appId, 'com.cleitinhodev.sonivelo');
  assert.equal(pkg.build.productName, 'Sonivelo');
  assert.equal(APP_NAME, 'Sonivelo');
});

test('modal Sobre expõe versão e links https oficiais', () => {
  assert.equal(formatVersionLabel('1.1.0'), 'Versão 1.1.0');
  assert.equal(ABOUT_LINKS.project, 'https://github.com/cleitinhodev/sonivelo');
  assert.equal(ABOUT_LINKS.site, 'https://www.bugzinho.com/');
  assert.equal(ABOUT_LINKS.donate, 'https://www.bugzinho.com/donate');
  for (const url of Object.values(ABOUT_LINKS)) {
    assert.equal(isSafeExternalUrl(url), true, url);
  }
  assert.equal(isSafeExternalUrl('http://www.bugzinho.com/'), false);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('file:///etc/passwd'), false);
});

test('toggle de animações neon persiste e aplica data-neon', () => {
  const storage = memoryStorage();
  assert.equal(readNeonPreference(storage), true);
  writeNeonPreference(storage, false);
  assert.equal(readNeonPreference(storage), false);

  const body = {
    classList: {
      disabled: false,
      toggle(name, force) {
        if (name === 'neon-disabled') this.disabled = Boolean(force);
      },
    },
    dataset: {},
  };
  applyNeonPreference({ body }, false);
  assert.equal(body.classList.disabled, true);
  assert.equal(body.dataset.neon, 'off');
  applyNeonPreference({ body }, true);
  assert.equal(body.classList.disabled, false);
  assert.equal(body.dataset.neon, 'on');
});

test('projetos antigos e novos continuam abrindo', () => {
  const legacy = parseProject({
    type: 'visualizador-musical-project',
    version: 1,
    settings: { text: { title: 'Antigo' } },
  });
  assert.equal(legacy.settings.text.title, 'Antigo');
  const current = serializeProject(DEFAULT_SETTINGS);
  assert.equal(current.type, 'sonivelo-project');
  assert.equal(parseProject(current).settings.spectrum.barCount, DEFAULT_SETTINGS.spectrum.barCount);
});

test('icon.ico contém os tamanhos 16 a 256', () => {
  const data = fs.readFileSync(path.join(root, 'assets', 'icon.ico'));
  assert.equal(data.readUInt16LE(0), 0);
  assert.equal(data.readUInt16LE(2), 1);
  const count = data.readUInt16LE(4);
  assert.equal(count, 7);
  const sizes = [];
  for (let i = 0; i < count; i++) {
    const entry = 6 + i * 16;
    const width = data[entry] === 0 ? 256 : data[entry];
    const height = data[entry + 1] === 0 ? 256 : data[entry + 1];
    assert.equal(width, height);
    sizes.push(width);
  }
  assert.deepEqual(sizes, [16, 24, 32, 48, 64, 128, 256]);
});

test('ícones oficiais do Sonivelo existem', () => {
  for (const file of ['icon.png', 'icon-512.png', 'favicon.png', 'icon.ico', 'icon.icns']) {
    assert.equal(fs.existsSync(path.join(root, 'assets', file)), true, file);
  }
  const icns = fs.readFileSync(path.join(root, 'assets', 'icon.icns'));
  assert.equal(icns.subarray(0, 4).toString('ascii'), 'icns');
});
