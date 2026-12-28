const AUDIO_EXT = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a']);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const GIF_EXT = new Set(['.gif']);
const VIDEO_EXT = new Set(['.mp4', '.webm', '.mov']);

export function extname(filePath) {
  const base = String(filePath || '').split(/[\\/]/).pop() || '';
  const idx = base.lastIndexOf('.');
  return idx >= 0 ? base.slice(idx).toLowerCase() : '';
}

export function classifyPath(filePath) {
  const ext = extname(filePath);
  if (AUDIO_EXT.has(ext)) return 'audio';
  if (IMAGE_EXT.has(ext)) return 'image';
  if (GIF_EXT.has(ext)) return 'gif';
  if (VIDEO_EXT.has(ext)) return 'video';
  return 'unknown';
}

export function mimeForPath(filePath) {
  const ext = extname(filePath);
  return (
    {
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.flac': 'audio/flac',
      '.m4a': 'audio/mp4',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.mov': 'video/quicktime',
    }[ext] || 'application/octet-stream'
  );
}

function bufferToBlob(buffer, mime) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return new Blob([bytes], { type: mime });
}

export async function loadImageFromPath(filePath) {
  const data = await window.desktop.readFile(filePath);
  const url = URL.createObjectURL(bufferToBlob(data, mimeForPath(filePath)));
  const image = new Image();
  image.decoding = 'async';
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error('Não foi possível carregar a imagem.'));
    image.src = url;
  });
  return { kind: 'image', path: filePath, url, drawable: image, image };
}

export async function loadVideoFromPath(filePath) {
  const data = await window.desktop.readFile(filePath);
  const url = URL.createObjectURL(bufferToBlob(data, mimeForPath(filePath)));
  const video = document.createElement('video');
  video.src = url;
  video.loop = true;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  await new Promise((resolve, reject) => {
    video.onloadeddata = resolve;
    video.onerror = () => reject(new Error('Não foi possível carregar o vídeo.'));
  });
  try {
    await video.play();
  } catch (_) {}
  return { kind: 'video', path: filePath, url, drawable: video, video };
}

export async function loadGifFromPath(filePath) {
  const decoded = await window.desktop.decodeVisual(filePath, { fps: 12, maxFrames: 80, maxSize: 720 });
  const frames = [];
  for (const raw of decoded.frames) {
    const canvas = document.createElement('canvas');
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const ctx = canvas.getContext('2d');
    const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
    const copy = new Uint8ClampedArray(bytes.byteLength);
    copy.set(bytes);
    const imageData = new ImageData(copy, decoded.width, decoded.height);
    ctx.putImageData(imageData, 0, 0);
    frames.push(canvas);
  }
  if (!frames.length) {
    return loadImageFromPath(filePath);
  }
  const state = {
    kind: 'gif',
    path: filePath,
    frames,
    fps: decoded.fps || 12,
    drawable: frames[0],
    startedAt: performance.now(),
  };
  return state;
}

export function updateAnimatedMedia(media, timeSec) {
  if (!media) return;
  if (media.kind === 'gif' && media.frames?.length) {
    const idx = Math.floor(timeSec * media.fps) % media.frames.length;
    media.drawable = media.frames[idx];
  }
  if (media.kind === 'video' && media.video && media.video.paused) {
    media.video.play().catch(() => {});
  }
}

export async function seekVideoMedia(media, timeSec) {
  if (!media || media.kind !== 'video' || !media.video) return;
  const video = media.video;
  const duration = video.duration || 0;
  if (!duration) return;
  const t = ((timeSec % duration) + duration) % duration;
  if (Math.abs(video.currentTime - t) < 0.02) return;
  await new Promise((resolve) => {
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked);
    video.pause();
    video.currentTime = t;
  });
}

export async function loadVisualFromPath(filePath) {
  const kind = classifyPath(filePath);
  if (kind === 'gif') return loadGifFromPath(filePath);
  if (kind === 'video') return loadVideoFromPath(filePath);
  if (kind === 'image') return loadImageFromPath(filePath);
  throw new Error('Formato de mídia não suportado.');
}

export async function loadDefaultArtwork() {
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = '../assets/default-artwork.svg';
  });
  return { kind: 'image', path: null, drawable: image, image, builtin: true };
}

export function revokeMedia(media) {
  if (media?.url) URL.revokeObjectURL(media.url);
  if (media?.video) {
    media.video.pause();
    media.video.src = '';
  }
}
