import fs from 'fs';
import path from 'path';
import { spawn, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const outDir = process.argv[2] || path.join(root, 'tests', 'output', 'capture');
const electronBin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'electron.cmd' : 'electron');

fs.mkdirSync(outDir, { recursive: true });
const gen = spawnSync(process.execPath, [path.join(root, 'scripts', 'generate-fixtures.js')], { stdio: 'inherit' });
if (gen.status !== 0) process.exit(gen.status || 1);

const resultPath = path.join(outDir, 'capture-result.json');
if (fs.existsSync(resultPath)) fs.unlinkSync(resultPath);

const child = spawn(
  electronBin,
  ['.', '--capture', `--out-dir=${outDir}`, '--no-sandbox'],
  {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ELECTRON_ENABLE_LOGGING: '1' },
  }
);

const started = Date.now();
const timeoutMs = 90000;

const timer = setInterval(() => {
  if (Date.now() - started > timeoutMs) {
    child.kill('SIGKILL');
    clearInterval(timer);
    console.error('Captura excedeu o tempo limite.');
    process.exit(1);
  }
  if (!fs.existsSync(resultPath)) return;
  clearInterval(timer);
  const result = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
  if (!result.ok) {
    console.error(result.error || 'Captura falhou');
    process.exit(1);
  }
  for (const file of result.files || []) {
    if (!fs.existsSync(file)) {
      console.error(`Arquivo ausente: ${file}`);
      process.exit(1);
    }
  }
  const docsDir = path.join(root, 'docs', 'screenshots');
  fs.mkdirSync(docsDir, { recursive: true });
  for (const name of ['sonivelo-16x9.png', 'sonivelo-9x16.png', 'sonivelo-sobre.png', 'sonivelo-particulas.png', 'sonivelo-tremor.png']) {
    const src = path.join(outDir, name);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(docsDir, name));
  }
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}, 400);

child.on('exit', (code) => {
  if (!fs.existsSync(resultPath) && code) {
    clearInterval(timer);
    process.exit(code);
  }
});
