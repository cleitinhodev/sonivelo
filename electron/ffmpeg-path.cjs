const path = require('path');
const fs = require('fs');

function binaryName(platform) {
  return platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
}

function unpackAsarPath(filePath) {
  if (!filePath) return filePath;
  return filePath.replace(/app\.asar(?!\.unpacked)/g, 'app.asar.unpacked');
}

function unique(paths) {
  const seen = new Set();
  const out = [];
  for (const item of paths) {
    if (!item || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

function collectCandidatePaths(options = {}) {
  const platform = options.platform || process.platform;
  const resourcesPath = options.resourcesPath !== undefined ? options.resourcesPath : process.resourcesPath;
  const dirname = options.dirname || __dirname;
  const execName = binaryName(platform);
  const candidates = [];

  if (resourcesPath) {
    candidates.push(path.join(resourcesPath, 'ffmpeg', execName));
    candidates.push(path.join(resourcesPath, 'ffmpeg', 'ffmpeg.exe'));
    candidates.push(
      path.join(resourcesPath, 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', execName)
    );
    candidates.push(
      path.join(resourcesPath, 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
    );
  }

  const unpackedDir = unpackAsarPath(dirname);
  if (platform === 'win32') {
    candidates.push(path.join(unpackedDir, '..', 'vendor', 'ffmpeg', 'win32-x64', 'ffmpeg.exe'));
    candidates.push(path.join(dirname, '..', 'vendor', 'ffmpeg', 'win32-x64', 'ffmpeg.exe'));
  }
  candidates.push(path.join(unpackedDir, '..', 'node_modules', 'ffmpeg-static', execName));

  try {
    const staticPath = options.ffmpegStaticPath !== undefined ? options.ffmpegStaticPath : require('ffmpeg-static');
    if (staticPath) {
      candidates.push(unpackAsarPath(staticPath));
      if (platform === 'win32') {
        candidates.push(unpackAsarPath(path.join(path.dirname(staticPath), 'ffmpeg.exe')));
      }
    }
  } catch (_) {}

  candidates.push(
    path.join(dirname, '..', 'node_modules', 'ffmpeg-static', execName)
  );

  return unique(candidates);
}

function isAcceptableBinary(filePath, platform) {
  if (!filePath || !fs.existsSync(filePath)) return false;
  if (platform === 'win32' && !filePath.toLowerCase().endsWith('.exe')) return false;
  return true;
}

function resolveFfmpegPath(options = {}) {
  const platform = options.platform || process.platform;
  const candidates = collectCandidatePaths(options);
  for (const candidate of candidates) {
    if (isAcceptableBinary(candidate, platform)) {
      return candidate;
    }
  }
  throw new Error(
    `FFmpeg não encontrado. Candidatos verificados: ${candidates.join(' | ') || '(nenhum)'}`
  );
}

module.exports = {
  binaryName,
  unpackAsarPath,
  collectCandidatePaths,
  resolveFfmpegPath,
};
