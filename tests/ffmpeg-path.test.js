import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const {
  unpackAsarPath,
  collectCandidatePaths,
  resolveFfmpegPath,
} = require('../electron/ffmpeg-path.cjs');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const winFfmpeg = path.join(__dirname, '..', 'vendor', 'ffmpeg', 'win32-x64', 'ffmpeg.exe');

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ffmpeg-path-'));
}

test('unpackAsarPath troca app.asar por app.asar.unpacked', () => {
  const packed = path.join('/app', 'resources', 'app.asar', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
  const unpacked = unpackAsarPath(packed);
  assert.equal(
    unpacked,
    path.join('/app', 'resources', 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
  );
  assert.equal(unpackAsarPath(unpacked), unpacked);
});

test('app Windows empacotado resolve resources/ffmpeg/ffmpeg.exe', () => {
  const tmp = makeTempDir();
  const resources = path.join(tmp, 'resources');
  const exe = path.join(resources, 'ffmpeg', 'ffmpeg.exe');
  fs.mkdirSync(path.dirname(exe), { recursive: true });
  fs.writeFileSync(exe, 'MZ-fake');

  const resolved = resolveFfmpegPath({
    platform: 'win32',
    resourcesPath: resources,
    dirname: path.join(resources, 'app.asar', 'electron'),
    ffmpegStaticPath: path.join(resources, 'app.asar', 'node_modules', 'ffmpeg-static', 'ffmpeg'),
  });
  assert.equal(resolved, exe);
});

test('app Windows empacotado resolve ffmpeg.exe em app.asar.unpacked', () => {
  const tmp = makeTempDir();
  const resources = path.join(tmp, 'resources');
  const exe = path.join(resources, 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
  fs.mkdirSync(path.dirname(exe), { recursive: true });
  fs.writeFileSync(exe, 'MZ-fake');

  const resolved = resolveFfmpegPath({
    platform: 'win32',
    resourcesPath: resources,
    dirname: path.join(resources, 'app.asar', 'electron'),
    ffmpegStaticPath: path.join(resources, 'app.asar', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe'),
  });
  assert.equal(resolved, exe);
});

test('no Windows o resolvedor ignora binário Linux sem extensão .exe', () => {
  const tmp = makeTempDir();
  const resources = path.join(tmp, 'resources');
  const linuxBin = path.join(resources, 'ffmpeg', 'ffmpeg');
  fs.mkdirSync(path.dirname(linuxBin), { recursive: true });
  fs.writeFileSync(linuxBin, 'ELF');

  assert.throws(
    () =>
      resolveFfmpegPath({
        platform: 'win32',
        resourcesPath: resources,
        dirname: path.join(resources, 'app.asar', 'electron'),
        ffmpegStaticPath: linuxBin,
      }),
    /FFmpeg não encontrado/
  );
});

test('candidatos de app empacotado incluem resourcesPath e asar.unpacked', () => {
  const resources = path.join('/opt', 'Sonivelo', 'resources');
  const candidates = collectCandidatePaths({
    platform: 'win32',
    resourcesPath: resources,
    dirname: path.join(resources, 'app.asar', 'electron'),
    ffmpegStaticPath: path.join(resources, 'app.asar', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe'),
  });
  assert.ok(candidates.includes(path.join(resources, 'ffmpeg', 'ffmpeg.exe')));
  assert.ok(
    candidates.includes(
      path.join(resources, 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
    )
  );
});

test('app Linux empacotado resolve resources/ffmpeg/ffmpeg', () => {
  const tmp = makeTempDir();
  const resources = path.join(tmp, 'resources');
  const bin = path.join(resources, 'ffmpeg', 'ffmpeg');
  fs.mkdirSync(path.dirname(bin), { recursive: true });
  fs.writeFileSync(bin, 'ELF-fake');

  const resolved = resolveFfmpegPath({
    platform: 'linux',
    resourcesPath: resources,
    dirname: path.join(resources, 'app.asar', 'electron'),
    ffmpegStaticPath: path.join(resources, 'app.asar', 'node_modules', 'ffmpeg-static', 'ffmpeg'),
  });
  assert.equal(resolved, bin);
});

test('app Linux empacotado resolve ffmpeg em app.asar.unpacked', () => {
  const tmp = makeTempDir();
  const resources = path.join(tmp, 'resources');
  const bin = path.join(resources, 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg');
  fs.mkdirSync(path.dirname(bin), { recursive: true });
  fs.writeFileSync(bin, 'ELF-fake');

  const resolved = resolveFfmpegPath({
    platform: 'linux',
    resourcesPath: resources,
    dirname: path.join(resources, 'app.asar', 'electron'),
    ffmpegStaticPath: path.join(resources, 'app.asar', 'node_modules', 'ffmpeg-static', 'ffmpeg'),
  });
  assert.equal(resolved, bin);
});

test('app macOS empacotado resolve ffmpeg em app.asar.unpacked', () => {
  const tmp = makeTempDir();
  const resources = path.join(tmp, 'resources');
  const bin = path.join(resources, 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg');
  fs.mkdirSync(path.dirname(bin), { recursive: true });
  fs.writeFileSync(bin, 'MACHO-fake');

  const resolved = resolveFfmpegPath({
    platform: 'darwin',
    resourcesPath: resources,
    dirname: path.join(resources, 'app.asar', 'electron'),
    ffmpegStaticPath: path.join(resources, 'app.asar', 'node_modules', 'ffmpeg-static', 'ffmpeg'),
  });
  assert.equal(resolved, bin);
});

test('candidatos Linux e macOS incluem ffmpeg sem extensão .exe', () => {
  const resources = path.join('/opt', 'Sonivelo', 'resources');
  for (const platform of ['linux', 'darwin']) {
    const candidates = collectCandidatePaths({
      platform,
      resourcesPath: resources,
      dirname: path.join(resources, 'app.asar', 'electron'),
      ffmpegStaticPath: path.join(resources, 'app.asar', 'node_modules', 'ffmpeg-static', 'ffmpeg'),
    });
    assert.ok(candidates.includes(path.join(resources, 'ffmpeg', 'ffmpeg')), platform);
    assert.ok(
      candidates.includes(path.join(resources, 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg')),
      platform
    );
  }
});

test('vendor/ffmpeg/win32-x64/ffmpeg.exe é um PE32+ do Windows, não um ELF Linux', () => {
  if (!fs.existsSync(winFfmpeg)) {
    const fetched = spawnSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'fetch-win-ffmpeg.js')], {
      encoding: 'utf8',
    });
    if (fetched.status !== 0) {
      throw new Error(fetched.stderr || fetched.stdout || 'Falha ao baixar ffmpeg.exe');
    }
  }
  assert.ok(fs.existsSync(winFfmpeg));
  const header = Buffer.alloc(2);
  const fd = fs.openSync(winFfmpeg, 'r');
  fs.readSync(fd, header, 0, 2, 0);
  fs.closeSync(fd);
  assert.equal(header.toString('ascii'), 'MZ');

  const probe = spawnSync('file', [winFfmpeg], { encoding: 'utf8' });
  if (probe.status === 0 && probe.stdout) {
    assert.match(probe.stdout, /PE32\+/);
    assert.match(probe.stdout, /MS Windows/);
    assert.doesNotMatch(probe.stdout, /ELF/);
  }
});
