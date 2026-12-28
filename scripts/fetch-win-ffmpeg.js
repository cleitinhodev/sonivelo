import fs from 'fs';
import path from 'path';
import { createGunzip } from 'zlib';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const outDir = path.join(root, 'vendor', 'ffmpeg', 'win32-x64');
const outFile = path.join(outDir, 'ffmpeg.exe');
const release = process.env.FFMPEG_BINARY_RELEASE || 'b6.1.1';
const url = `https://github.com/eugeneware/ffmpeg-static/releases/download/${release}/ffmpeg-win32-x64.gz`;

function isPeExecutable(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(2);
  fs.readSync(fd, buf, 0, 2, 0);
  fs.closeSync(fd);
  return buf[0] === 0x4d && buf[1] === 0x5a;
}

async function downloadWindowsFfmpeg() {
  fs.mkdirSync(outDir, { recursive: true });
  if (fs.existsSync(outFile) && isPeExecutable(outFile) && fs.statSync(outFile).size > 1_000_000) {
    console.log(`FFmpeg Windows já presente: ${outFile}`);
    return outFile;
  }

  console.log(`Baixando ${url}`);
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok) {
    throw new Error(`Falha ao baixar FFmpeg Windows: HTTP ${response.status}`);
  }
  const tmp = `${outFile}.download`;
  await pipeline(Readable.fromWeb(response.body), createGunzip(), fs.createWriteStream(tmp));
  fs.renameSync(tmp, outFile);

  if (!isPeExecutable(outFile)) {
    throw new Error('O arquivo baixado não é um executável PE do Windows.');
  }

  const probe = spawnSync('file', [outFile], { encoding: 'utf8' });
  if (probe.stdout) console.log(probe.stdout.trim());
  console.log(`FFmpeg Windows salvo em ${outFile} (${(fs.statSync(outFile).size / (1024 * 1024)).toFixed(1)} MB)`);
  return outFile;
}

downloadWindowsFfmpeg().catch((err) => {
  console.error(err);
  process.exit(1);
});
