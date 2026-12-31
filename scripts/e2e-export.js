import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const outDir = path.join(root, 'tests', 'output', 'e2e');
const electronBin = require('electron');

fs.mkdirSync(outDir, { recursive: true });
const gen = spawnSync(process.execPath, [path.join(root, 'scripts', 'generate-fixtures.js')], { stdio: 'inherit' });
if (gen.status !== 0) process.exit(gen.status || 1);

const resultPath = path.join(outDir, 'e2e-result.json');
if (fs.existsSync(resultPath)) fs.unlinkSync(resultPath);

const child = spawn(
  electronBin,
  ['.', '--e2e-export', `--out-dir=${outDir}`, '--no-sandbox'],
  {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ELECTRON_ENABLE_LOGGING: '1' },
  }
);

const started = Date.now();
const timeoutMs = 240000;

function ffprobe(filePath) {
  const probe = spawnSync('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_streams', '-show_format', filePath], {
    encoding: 'utf8',
  });
  if (probe.status !== 0) throw new Error(probe.stderr || `ffprobe falhou em ${filePath}`);
  return JSON.parse(probe.stdout);
}

function assertExport(filePath, width, height) {
  if (!fs.existsSync(filePath)) throw new Error(`Arquivo não gerado: ${filePath}`);
  const info = ffprobe(filePath);
  const video = info.streams.find((s) => s.codec_type === 'video');
  const audio = info.streams.find((s) => s.codec_type === 'audio');
  if (!video || video.codec_name !== 'h264') throw new Error(`Codec de vídeo inválido em ${filePath}`);
  if (!audio || audio.codec_name !== 'aac') throw new Error(`Faixa de áudio AAC ausente em ${filePath}`);
  if (video.width !== width || video.height !== height) {
    throw new Error(`Resolução ${video.width}x${video.height} != ${width}x${height}`);
  }
  const duration = Number(info.format.duration);
  if (!(duration > 1.5 && duration < 3.2)) throw new Error(`Duração inesperada ${duration} em ${filePath}`);
  return { filePath, width, height, duration, videoCodec: video.codec_name, audioCodec: audio.codec_name };
}

const timer = setInterval(() => {
  if (Date.now() - started > timeoutMs) {
    child.kill('SIGKILL');
    clearInterval(timer);
    console.error('E2E excedeu o tempo limite.');
    process.exit(1);
  }
  if (!fs.existsSync(resultPath)) return;
  clearInterval(timer);
  const result = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
  if (!result.ok) {
    console.error(result.error || 'E2E falhou');
    process.exit(1);
  }
  try {
    const a = assertExport(path.join(outDir, 'export-16x9.mp4'), 1280, 720);
    const b = assertExport(path.join(outDir, 'export-9x16.mp4'), 720, 1280);
    const summary = { ok: true, exports: [a, b] };
    fs.writeFileSync(path.join(outDir, 'ffprobe-summary.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
    process.exit(0);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}, 500);

child.on('exit', (code) => {
  if (!fs.existsSync(resultPath) && code) {
    clearInterval(timer);
    process.exit(code);
  }
});
