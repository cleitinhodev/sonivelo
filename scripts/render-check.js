import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const outDir = path.join(root, 'tests', 'output', 'render-check');
const electronBin = require('electron');

fs.mkdirSync(outDir, { recursive: true });
const resultPath = path.join(outDir, 'render-check.json');
if (fs.existsSync(resultPath)) fs.unlinkSync(resultPath);

const child = spawn(electronBin, ['.', '--render-check', `--out-dir=${outDir}`, '--no-sandbox'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, ELECTRON_ENABLE_LOGGING: '1' },
});

const started = Date.now();
const timeoutMs = 90000;

const timer = setInterval(() => {
  if (Date.now() - started > timeoutMs) {
    child.kill('SIGKILL');
    clearInterval(timer);
    console.error('Render check excedeu o tempo limite.');
    process.exit(1);
  }
  if (!fs.existsSync(resultPath)) return;
  clearInterval(timer);
  const result = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
  if (!result.ok) {
    console.error(result.error || 'Render check falhou');
    process.exit(1);
  }
  if (!(result.minCorner >= 90) || !(result.maxVignetteCorner <= 120) || result.coverage?.length !== 5) {
    console.error('Render check não confirmou cobertura ou cantos.');
    process.exit(1);
  }
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}, 300);

child.on('error', (err) => {
  clearInterval(timer);
  console.error(err.message || String(err));
  process.exit(1);
});

child.on('exit', (code) => {
  if (!fs.existsSync(resultPath)) {
    clearInterval(timer);
    process.exit(code || 1);
  }
});
