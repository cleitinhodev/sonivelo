const { spawn } = require('child_process');
const fs = require('fs');
const { resolveFfmpegPath } = require('./ffmpeg-path.cjs');

function runFfmpeg(args, { input = null, collectStdout = false } = {}) {
  return new Promise((resolve, reject) => {
    const ffmpeg = resolveFfmpegPath();
    const child = spawn(ffmpeg, args, { windowsHide: true });
    const stdout = [];
    const stderr = [];
    child.stdout.on('data', (chunk) => {
      if (collectStdout) stdout.push(chunk);
    });
    child.stderr.on('data', (chunk) => stderr.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      const errText = Buffer.concat(stderr).toString('utf8');
      if (code !== 0) {
        reject(new Error(errText || `FFmpeg encerrou com código ${code}`));
        return;
      }
      resolve({
        stdout: collectStdout ? Buffer.concat(stdout) : Buffer.alloc(0),
        stderr: errText,
      });
    });
    if (input) {
      child.stdin.write(input);
    }
    child.stdin.end();
  });
}

function parseProbe(stderr) {
  const durationMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  let duration = 0;
  if (durationMatch) {
    duration = Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3]);
  }
  const videoMatch = stderr.match(/Video:.*?(\d{2,5})x(\d{2,5})/);
  const videoCodecMatch = stderr.match(/Video:\s*([^\s,(]+)/);
  const pixFmtMatch = stderr.match(/Video:.*?,\s*(yuv[0-9a-z]+)/i);
  const fpsMatch = stderr.match(/([\d.]+)\s*fps/);
  const audioMatch = stderr.match(/Audio:\s*([^\s,]+).*?(\d+)\s*Hz/);
  return {
    duration,
    width: videoMatch ? Number(videoMatch[1]) : 0,
    height: videoMatch ? Number(videoMatch[2]) : 0,
    fps: fpsMatch ? Number(fpsMatch[1]) : 0,
    videoCodec: videoCodecMatch ? videoCodecMatch[1] : null,
    pixFmt: pixFmtMatch ? pixFmtMatch[1] : null,
    audioCodec: audioMatch ? audioMatch[1] : null,
    sampleRate: audioMatch ? Number(audioMatch[2]) : 0,
    raw: stderr,
  };
}

async function probeMedia(filePath) {
  const ffmpeg = resolveFfmpegPath();
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpeg, ['-hide_banner', '-i', filePath], { windowsHide: true });
    const stderr = [];
    child.stderr.on('data', (c) => stderr.push(c));
    child.on('error', reject);
    child.on('close', () => {
      resolve(parseProbe(Buffer.concat(stderr).toString('utf8')));
    });
  });
}

async function decodeAudioPcm(filePath, sampleRate = 44100) {
  const { stdout } = await runFfmpeg(
    ['-hide_banner', '-i', filePath, '-vn', '-ac', '1', '-ar', String(sampleRate), '-f', 'f32le', 'pipe:1'],
    { collectStdout: true }
  );
  const samples = new Float32Array(stdout.buffer, stdout.byteOffset, Math.floor(stdout.byteLength / 4));
  return {
    sampleRate,
    sampleCount: samples.length,
    duration: samples.length / sampleRate,
    pcm: Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength),
  };
}

async function decodeVisualFrames(filePath, { fps = 12, maxFrames = 90, maxSize = 720 } = {}) {
  const probe = await probeMedia(filePath);
  const srcW = probe.width || maxSize;
  const srcH = probe.height || maxSize;
  const scale = Math.min(1, maxSize / Math.max(srcW, srcH));
  const width = Math.max(2, Math.round((srcW * scale) / 2) * 2);
  const height = Math.max(2, Math.round((srcH * scale) / 2) * 2);
  const { stdout } = await runFfmpeg(
    [
      '-hide_banner',
      '-i',
      filePath,
      '-vf',
      `fps=${fps},scale=${width}:${height}:flags=lanczos`,
      '-frames:v',
      String(maxFrames),
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      'pipe:1',
    ],
    { collectStdout: true }
  );
  const frameSize = width * height * 4;
  const frameCount = Math.floor(stdout.length / frameSize);
  const frames = [];
  for (let i = 0; i < frameCount; i++) {
    frames.push(stdout.subarray(i * frameSize, (i + 1) * frameSize));
  }
  return { width, height, fps, frameCount, frames };
}

class ExportSession {
  constructor() {
    this.child = null;
    this.outputPath = null;
    this.cancelled = false;
    this.stderr = '';
  }

  start(options) {
    if (this.child) {
      throw new Error('Já existe uma exportação em andamento.');
    }
    const {
      width,
      height,
      fps,
      audioPath,
      outputPath,
      startSec = 0,
      durationSec,
      crf = 18,
      preset = 'medium',
      audioBitrate = '192k',
    } = options;

    this.cancelled = false;
    this.finished = false;
    this.stderr = '';
    this.outputPath = outputPath;
    const ffmpeg = resolveFfmpegPath();
    const args = [
      '-y',
      '-hide_banner',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      `${width}x${height}`,
      '-r',
      String(fps),
      '-i',
      'pipe:0',
    ];
    if (startSec > 0) args.push('-ss', String(startSec));
    if (durationSec && durationSec > 0) args.push('-t', String(durationSec));
    args.push(
      '-i',
      audioPath,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-c:v',
      'libx264',
      '-preset',
      preset,
      '-crf',
      String(crf),
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      audioBitrate,
      '-shortest',
      '-movflags',
      '+faststart',
      outputPath
    );

    this.child = spawn(ffmpeg, args, { windowsHide: true });
    this.child.stderr.on('data', (chunk) => {
      this.stderr += chunk.toString('utf8');
      if (this.stderr.length > 20000) this.stderr = this.stderr.slice(-12000);
    });
    this.child.stdin.on('error', () => {});
    return { pid: this.child.pid };
  }

  writeFrame(buffer) {
    return new Promise((resolve, reject) => {
      if (this.cancelled) {
        reject(new Error('Exportação cancelada.'));
        return;
      }
      if (!this.child || !this.child.stdin.writable) {
        reject(new Error(this.stderr || 'FFmpeg não está disponível para receber quadros.'));
        return;
      }
      const ok = this.child.stdin.write(Buffer.from(buffer));
      if (ok) resolve();
      else this.child.stdin.once('drain', resolve);
    });
  }

  finish() {
    return new Promise((resolve, reject) => {
      if (!this.child) {
        reject(new Error('Nenhuma exportação ativa.'));
        return;
      }
      const child = this.child;
      child.on('close', (code) => {
        this.child = null;
        if (this.cancelled) {
          this.cleanupPartial();
          reject(new Error('Exportação cancelada.'));
          return;
        }
        if (code !== 0) {
          reject(new Error(this.stderr || `FFmpeg falhou com código ${code}`));
          return;
        }
        this.finished = true;
        resolve({ outputPath: this.outputPath });
      });
      child.stdin.end();
    });
  }

  cancel() {
    if (this.finished && !this.child) return;
    this.cancelled = true;
    const child = this.child;
    if (child) {
      const clear = () => {
        if (this.child === child) this.child = null;
        this.cleanupPartial();
      };
      child.once('close', clear);
      try {
        child.stdin.destroy();
      } catch (_) {}
      try {
        child.kill('SIGTERM');
      } catch (_) {}
      setTimeout(() => {
        if (this.child === child) {
          try {
            child.kill('SIGKILL');
          } catch (_) {}
        }
      }, 1500);
    } else {
      this.cleanupPartial();
    }
  }

  cleanupPartial() {
    if (this.finished) return;
    if (this.outputPath && fs.existsSync(this.outputPath)) {
      try {
        fs.unlinkSync(this.outputPath);
      } catch (_) {}
    }
  }
}

module.exports = {
  resolveFfmpegPath,
  runFfmpeg,
  probeMedia,
  parseProbe,
  decodeAudioPcm,
  decodeVisualFrames,
  ExportSession,
};
