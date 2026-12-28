import { OfflineAnalyzer } from '../engine/audio-analyzer.js';
import { QUALITY_PRESETS } from '../engine/presets.js';
import { seekVideoMedia, updateAnimatedMedia } from '../media.js';

function pcmFromPayload(payload) {
  const bytes = payload.pcm instanceof Uint8Array ? payload.pcm : new Uint8Array(payload.pcm);
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return new Float32Array(copy);
}

export function estimateRemaining(elapsedMs, done, total) {
  if (done <= 0) return null;
  const per = elapsedMs / done;
  return Math.max(0, per * (total - done));
}

export function formatDuration(ms) {
  if (ms == null || !Number.isFinite(ms)) return '—';
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export class VideoExporter {
  constructor({ engine, getSettings, getMedia }) {
    this.engine = engine;
    this.getSettings = getSettings;
    this.getMedia = getMedia;
    this.cancelled = false;
    this.running = false;
  }

  cancel() {
    this.cancelled = true;
    return window.desktop.cancelExport();
  }

  async exportVideo(options, onProgress) {
    if (this.running) throw new Error('Já existe uma exportação em andamento.');
    this.running = true;
    this.cancelled = false;

    const {
      audioPath,
      outputPath,
      width,
      height,
      fps,
      quality = 'alta',
      startSec = 0,
      endSec,
    } = options;

    const qualityPreset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.alta;
    const probe = await window.desktop.probe(audioPath);
    const audioDuration = probe.duration || 0;
    const start = Math.max(0, startSec || 0);
    const end = Math.min(endSec || audioDuration, audioDuration || endSec || 0);
    if (!(end > start)) {
      this.running = false;
      throw new Error('Intervalo de exportação inválido.');
    }

    const durationSec = end - start;
    const totalFrames = Math.max(1, Math.round(durationSec * fps));
    const decoded = await window.desktop.decodeAudio(audioPath);
    const pcm = pcmFromPayload(decoded);
    const settings = this.getSettings();
    const analyzer = new OfflineAnalyzer(pcm, decoded.sampleRate, {
      fftSize: 2048,
      smoothing: settings.spectrum.smoothing,
      gain: settings.spectrum.sensitivity,
      barCount: settings.spectrum.barCount,
      focus: settings.spectrum.focus,
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const media = this.getMedia();
    const startedAt = performance.now();

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await document.fonts.ready;
    }

    await window.desktop.startExport({
      width,
      height,
      fps,
      audioPath,
      outputPath,
      startSec: start,
      durationSec,
      crf: qualityPreset.crf,
      preset: qualityPreset.preset,
      audioBitrate: qualityPreset.audioBitrate,
    });

    try {
      this.engine.resetMotion();
      analyzer.reset();
      for (let i = 0; i < totalFrames; i++) {
        if (this.cancelled) throw new Error('Exportação cancelada.');
        const t = start + i / fps;
        const analysis = analyzer.frameAt(t);
        updateAnimatedMedia(media.background, t);
        updateAnimatedMedia(media.center, t);
        await seekVideoMedia(media.background, t);
        await seekVideoMedia(media.center, t);
        this.engine.render(ctx, settings, analysis, media, t, 1 / fps, {
          current: t,
          duration: audioDuration,
        });
        const pixels = ctx.getImageData(0, 0, width, height).data;
        await window.desktop.writeFrame(pixels);
        if (onProgress) {
          const elapsed = performance.now() - startedAt;
          onProgress({
            frame: i + 1,
            totalFrames,
            ratio: (i + 1) / totalFrames,
            elapsedMs: elapsed,
            remainingMs: estimateRemaining(elapsed, i + 1, totalFrames),
          });
        }
      }
      const result = await window.desktop.finishExport();
      return { ...result, totalFrames, durationSec, width, height, fps };
    } catch (err) {
      try {
        await window.desktop.cancelExport();
      } catch (_) {}
      throw err;
    } finally {
      this.running = false;
    }
  }
}
