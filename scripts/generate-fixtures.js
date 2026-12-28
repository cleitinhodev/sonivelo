import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import ffmpegPath from 'ffmpeg-static';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const assetsDir = path.join(root, 'assets');
const fixturesDir = path.join(root, 'tests', 'fixtures');

fs.mkdirSync(assetsDir, { recursive: true });
fs.mkdirSync(fixturesDir, { recursive: true });

function writeWav(filePath, samples, sampleRate = 44100) {
  const dataSize = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buffer);
}

function synthesizeBeat(durationSec = 6, sampleRate = 44100, bpm = 120) {
  const n = Math.floor(durationSec * sampleRate);
  const samples = new Float32Array(n);
  const beatPeriod = 60 / bpm;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const beatPos = t % beatPeriod;
    const kickEnv = Math.exp(-beatPos * 18);
    const kick = Math.sin(2 * Math.PI * (90 - beatPos * 40) * t) * kickEnv * 0.9;
    const hatPos = t % (beatPeriod / 2);
    const hat = (Math.random() * 2 - 1) * Math.exp(-hatPos * 40) * 0.12;
    const bass = Math.sin(2 * Math.PI * 55 * t) * 0.18 * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.5 * t));
    const lead = Math.sin(2 * Math.PI * 440 * t) * 0.05 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 2 * t));
    samples[i] = kick + hat + bass + lead;
  }
  return samples;
}

function runFfmpeg(args) {
  const result = spawnSync(ffmpegPath, args, { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(result.stderr || 'Falha ao gerar fixture com FFmpeg');
  }
}

const beat = synthesizeBeat(6);
writeWav(path.join(assetsDir, 'demo-beat.wav'), beat);
writeWav(path.join(fixturesDir, 'test-beat.wav'), synthesizeBeat(3));

try {
  runFfmpeg([
    '-y',
    '-f',
    'lavfi',
    '-i',
    'gradients=s=800x800:c0=0x1a1038:c1=0x5b4bff:c2=0x7af7ff:nb_colors=3',
    '-frames:v',
    '1',
    path.join(assetsDir, 'demo-artwork.png'),
  ]);
} catch (_) {
  runFfmpeg([
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=c=0x5b4bff:s=800x800',
    '-frames:v',
    '1',
    path.join(assetsDir, 'demo-artwork.png'),
  ]);
}

runFfmpeg([
  '-y',
  '-f',
  'lavfi',
  '-i',
  'color=c=0x10182c:s=640x640',
  '-frames:v',
  '1',
  path.join(fixturesDir, 'test-artwork.png'),
]);

console.log('Fixtures geradas em assets/ e tests/fixtures/.');
