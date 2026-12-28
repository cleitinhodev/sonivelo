const path = require('path');
const fs = require('fs');

function resolveFfmpegPath() {
  let ffmpegPath = require('ffmpeg-static');
  if (!ffmpegPath) {
    throw new Error('Binário do FFmpeg não encontrado (ffmpeg-static).');
  }
  if (ffmpegPath.includes('app.asar')) {
    ffmpegPath = ffmpegPath.replace('app.asar', 'app.asar.unpacked');
  }
  if (!fs.existsSync(ffmpegPath)) {
    const fallback = path.join(__dirname, '..', 'node_modules', 'ffmpeg-static', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
    if (fs.existsSync(fallback)) return fallback;
    throw new Error(`FFmpeg não encontrado em: ${ffmpegPath}`);
  }
  return ffmpegPath;
}

module.exports = { resolveFfmpegPath };
