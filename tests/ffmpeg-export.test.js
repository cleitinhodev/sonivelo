import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const { resolveFfmpegPath, decodeAudioPcm, ExportSession, probeMedia } = require('../electron/ffmpeg-service.cjs');
const { OfflineAnalyzer } = await import('../src/js/engine/audio-analyzer.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(__dirname, 'fixtures');
const outputDir = path.join(__dirname, 'output');

function ensureFixtures() {
  fs.mkdirSync(outputDir, { recursive: true });
  const wav = path.join(fixturesDir, 'test-beat.wav');
  if (!fs.existsSync(wav)) {
    const gen = spawnSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'generate-fixtures.js')], {
      encoding: 'utf8',
    });
    if (gen.status !== 0) throw new Error(gen.stderr || gen.stdout);
  }
  return wav;
}

function ffprobeJson(filePath) {
  const probe = spawnSync('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_streams', '-show_format', filePath], {
    encoding: 'utf8',
  });
  if (probe.status !== 0) {
    throw new Error(probe.stderr || 'ffprobe falhou');
  }
  return JSON.parse(probe.stdout);
}

test('ffmpeg-static está disponível e decodifica PCM', async () => {
  const wav = ensureFixtures();
  const ffmpeg = resolveFfmpegPath();
  assert.ok(fs.existsSync(ffmpeg));
  const decoded = await decodeAudioPcm(wav, 44100);
  assert.equal(decoded.sampleRate, 44100);
  assert.ok(decoded.sampleCount > 44100);
  const pcm = new Float32Array(decoded.pcm.buffer, decoded.pcm.byteOffset, decoded.sampleCount);
  const analyzer = new OfflineAnalyzer(pcm, 44100, { barCount: 48 });
  const frame = analyzer.frameAt(0.25);
  assert.equal(frame.bars.length, 48);
  assert.ok(frame.energy >= 0);
});

test('pipeline FFmpeg gera MP4 H.264 + AAC sincronizado', async () => {
  const wav = ensureFixtures();
  const outputPath = path.join(outputDir, 'pipeline-test.mp4');
  if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);

  const width = 640;
  const height = 360;
  const fps = 30;
  const durationSec = 1;
  const totalFrames = fps * durationSec;
  const session = new ExportSession();
  session.start({
    width,
    height,
    fps,
    audioPath: wav,
    outputPath,
    startSec: 0,
    durationSec,
    crf: 28,
    preset: 'veryfast',
    audioBitrate: '128k',
  });

  const frame = Buffer.alloc(width * height * 4);
  for (let i = 0; i < totalFrames; i++) {
    for (let p = 0; p < width * height; p++) {
      const o = p * 4;
      frame[o] = (i * 7) % 255;
      frame[o + 1] = 40;
      frame[o + 2] = 180;
      frame[o + 3] = 255;
    }
    await session.writeFrame(frame);
  }
  await session.finish();

  assert.ok(fs.existsSync(outputPath));
  const info = ffprobeJson(outputPath);
  const video = info.streams.find((s) => s.codec_type === 'video');
  const audio = info.streams.find((s) => s.codec_type === 'audio');
  assert.equal(video.codec_name, 'h264');
  assert.equal(video.width, width);
  assert.equal(video.height, height);
  assert.equal(video.pix_fmt, 'yuv420p');
  assert.equal(audio.codec_name, 'aac');
  const duration = Number(info.format.duration);
  assert.ok(duration > 0.8 && duration < 1.4, `duração inesperada: ${duration}`);
});

test('cancelamento encerra o FFmpeg e remove o arquivo parcial', async () => {
  const wav = ensureFixtures();
  const outputPath = path.join(outputDir, 'cancel-test.mp4');
  const session = new ExportSession();
  session.start({
    width: 320,
    height: 240,
    fps: 30,
    audioPath: wav,
    outputPath,
    durationSec: 2,
    crf: 30,
    preset: 'veryfast',
  });
  const frame = Buffer.alloc(320 * 240 * 4, 80);
  await session.writeFrame(frame);
  session.cancel();
  const deadline = Date.now() + 2500;
  while (session.child && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.equal(session.child, null);
  assert.equal(fs.existsSync(outputPath), false);
});

test('probeMedia lê duração do WAV de teste', async () => {
  const wav = ensureFixtures();
  const probe = await probeMedia(wav);
  assert.ok(probe.duration > 2);
});
