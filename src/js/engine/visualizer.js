import { spectrumColor, hexToRgb, rgba, lerpColor } from './color.js';
import { ParticleField } from './particles.js';
import { clipShape, fitRect, traceShape, clamp, smoothPulse } from './shapes.js';

function mediaSize(media) {
  if (!media) return { w: 0, h: 0 };
  if (media.videoWidth) return { w: media.videoWidth, h: media.videoHeight };
  if (media.width && media.height) return { w: media.width, h: media.height };
  if (media.naturalWidth) return { w: media.naturalWidth, h: media.naturalHeight };
  return { w: 0, h: 0 };
}

function drawMediaFitted(ctx, media, x, y, w, h, fit) {
  const { w: sw, h: sh } = mediaSize(media);
  if (!sw || !sh) return false;
  const rect = fitRect(sw, sh, w, h, fit);
  ctx.drawImage(media, x + rect.x, y + rect.y, rect.w, rect.h);
  return true;
}

function roundedBar(ctx, x, y, w, h, r) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rr);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, w, h);
  }
}

export class VisualizerEngine {
  constructor() {
    this.particles = new ParticleField();
    this.centerPulse = 0;
    this.bgPulse = 0;
    this.spectrumRotation = 0;
    this.centerRotation = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.offscreen = null;
  }

  ensureOffscreen(width, height) {
    if (typeof OffscreenCanvas !== 'undefined') {
      if (!this.offscreen || this.offscreen.width !== width || this.offscreen.height !== height) {
        this.offscreen = new OffscreenCanvas(width, height);
      }
      return this.offscreen;
    }
    if (typeof document !== 'undefined') {
      if (!this.offscreen || this.offscreen.width !== width || this.offscreen.height !== height) {
        this.offscreen = document.createElement('canvas');
        this.offscreen.width = width;
        this.offscreen.height = height;
      }
      return this.offscreen;
    }
    return null;
  }

  resetMotion() {
    this.centerPulse = 0;
    this.bgPulse = 0;
    this.spectrumRotation = 0;
    this.centerRotation = 0;
  }

  render(ctx, settings, analysis, media, timeSec, dt) {
    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    const minSide = Math.min(width, height);
    this.particles.resize(width, height);

    const beat = analysis?.beat || 0;
    this.bgPulse = smoothPulse(this.bgPulse, beat, 0.55);
    this.centerPulse = smoothPulse(this.centerPulse, beat, settings.center.pulseSmoothing);
    this.spectrumRotation += (settings.spectrum.rotationSpeed * Math.PI) / 180 * dt;
    this.centerRotation += (settings.center.rotationSpeed * Math.PI) / 180 * dt;

    const shakeAmt = settings.background.beatShake * this.bgPulse * minSide * 0.012;
    this.shakeX = Math.sin(timeSec * 37.1) * shakeAmt;
    this.shakeY = Math.cos(timeSec * 29.7) * shakeAmt;

    ctx.save();
    ctx.clearRect(0, 0, width, height);
    ctx.translate(this.shakeX, this.shakeY);

    this.drawBackground(ctx, settings, media?.background, width, height, minSide);
    this.particles.update(dt, beat, settings.particles);
    this.particles.draw(ctx, settings.particles, beat);

    const cx = width / 2 + settings.center.offsetX * width;
    const cy = height / 2 + settings.center.offsetY * height;
    this.drawSpectrum(ctx, settings, analysis, cx, cy, minSide, timeSec);
    this.drawCenter(ctx, settings, media?.center, cx, cy, minSide);
    this.drawText(ctx, settings, width, height, beat);
    ctx.restore();
  }

  drawBackground(ctx, settings, background, width, height, minSide) {
    const bg = settings.background;
    const zoom = 1 + bg.beatZoom * this.bgPulse;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-width / 2, -height / 2);

    const source = background?.drawable;
    if (source && mediaSize(source).w) {
      const layer = this.ensureOffscreen(width, height);
      const lctx = layer ? layer.getContext('2d') : ctx;
      if (layer) {
        lctx.setTransform(1, 0, 0, 1, 0, 0);
        lctx.clearRect(0, 0, width, height);
        lctx.filter = `blur(${bg.blur}px) brightness(${bg.brightness}) saturate(${bg.saturation})`;
        drawMediaFitted(lctx, source, 0, 0, width, height, bg.fit);
        lctx.filter = 'none';
        ctx.drawImage(layer, 0, 0);
      } else {
        ctx.filter = `blur(${bg.blur}px) brightness(${bg.brightness}) saturate(${bg.saturation})`;
        drawMediaFitted(ctx, source, 0, 0, width, height, bg.fit);
        ctx.filter = 'none';
      }
    } else {
      const angle = ((bg.gradientAngle || 135) * Math.PI) / 180;
      const x1 = width / 2 - Math.cos(angle) * width;
      const y1 = height / 2 - Math.sin(angle) * height;
      const x2 = width / 2 + Math.cos(angle) * width;
      const y2 = height / 2 + Math.sin(angle) * height;
      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0, bg.colorA);
      grad.addColorStop(1, bg.colorB);
      ctx.fillStyle = grad;
      ctx.fillRect(-width, -height, width * 3, height * 3);
      ctx.fillStyle = `rgba(0,0,0,${1 - bg.brightness})`;
      ctx.fillRect(-width, -height, width * 3, height * 3);
    }
    ctx.restore();

    if (bg.vignette > 0) {
      const vg = ctx.createRadialGradient(width / 2, height / 2, minSide * 0.2, width / 2, height / 2, minSide * 0.78);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(0,0,0,${clamp(bg.vignette, 0, 1)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, width, height);
    }
  }

  drawCenter(ctx, settings, centerMedia, cx, cy, minSide) {
    const c = settings.center;
    const radius = minSide * c.size * (1 + this.centerPulse * c.pulseIntensity);
    const source = centerMedia?.drawable;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.centerRotation);
    ctx.translate(-cx, -cy);

    if (c.shadow > 0) {
      ctx.save();
      ctx.shadowColor = `rgba(0,0,0,${c.shadow})`;
      ctx.shadowBlur = minSide * 0.04;
      ctx.shadowOffsetY = minSide * 0.012;
      traceShape(ctx, c.shape === 'free' ? 'circle' : c.shape, cx, cy, radius);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fill();
      ctx.restore();
    }

    if (c.glowRadius > 0) {
      ctx.save();
      ctx.shadowColor = c.glowColor;
      ctx.shadowBlur = c.glowRadius;
      traceShape(ctx, c.shape === 'free' ? 'circle' : c.shape, cx, cy, radius);
      ctx.strokeStyle = c.glowColor;
      ctx.lineWidth = Math.max(2, c.borderThickness);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    clipShape(ctx, c.shape, cx, cy, radius);
    if (source && mediaSize(source).w) {
      drawMediaFitted(ctx, source, cx - radius, cy - radius, radius * 2, radius * 2, c.fit);
    } else {
      const g = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius);
      g.addColorStop(0, '#2a3358');
      g.addColorStop(1, '#0d1224');
      ctx.fillStyle = g;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }
    ctx.restore();

    if (c.borderThickness > 0 && c.shape !== 'free') {
      traceShape(ctx, c.shape, cx, cy, radius);
      ctx.lineWidth = c.borderThickness;
      ctx.strokeStyle = c.borderColor;
      ctx.stroke();
    } else if (c.borderThickness > 0 && c.shape === 'free') {
      ctx.strokeStyle = c.borderColor;
      ctx.lineWidth = c.borderThickness;
      ctx.strokeRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }
    ctx.restore();
  }

  barHeight(value, spec, minSide) {
    const minH = spec.minHeight * (minSide / 720);
    const maxH = spec.maxHeight * (minSide / 720);
    return minH + clamp(value, 0, 1) * (maxH - minH);
  }

  drawSpectrum(ctx, settings, analysis, cx, cy, minSide, timeSec) {
    const spec = settings.spectrum;
    const bars = analysis?.bars || new Float32Array(spec.barCount);
    const count = Math.min(spec.barCount, bars.length || spec.barCount);
    const inner = minSide * spec.innerRadius;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.spectrumRotation);

    switch (spec.style) {
      case 'radialWave':
        this.drawRadialWave(ctx, bars, count, spec, inner, minSide, timeSec);
        break;
      case 'mirroredBars':
        this.drawMirroredBars(ctx, bars, count, spec, minSide, timeSec);
        break;
      case 'radialDots':
        this.drawRadialDots(ctx, bars, count, spec, inner, minSide, timeSec);
        break;
      case 'linearBars':
        this.drawLinearBars(ctx, bars, count, spec, minSide, timeSec, cx, cy);
        break;
      case 'dualRing':
        this.drawDualRing(ctx, bars, count, spec, inner, minSide, timeSec);
        break;
      case 'circularBars':
      default:
        this.drawCircularBars(ctx, bars, count, spec, inner, minSide, timeSec);
        break;
    }
    ctx.restore();
  }

  paintBar(ctx, spec, index, count, timeSec, draw) {
    const color = spectrumColor(spec.colorMode, index, count, timeSec, spec.colorA, spec.colorB);
    if (spec.glow > 0) {
      ctx.save();
      ctx.globalAlpha = 0.28 * spec.glow;
      ctx.fillStyle = rgba(color, 1);
      ctx.shadowColor = rgba(color, 0.9);
      ctx.shadowBlur = 10 * spec.glow;
      draw(ctx, 1.35);
      ctx.restore();
    }
    ctx.fillStyle = rgba(color, 0.96);
    draw(ctx, 1);
  }

  drawCircularBars(ctx, bars, count, spec, inner, minSide, timeSec) {
    const thickness = spec.thickness * (minSide / 720);
    for (let i = 0; i < count; i++) {
      const value = bars[i] || 0;
      const h = this.barHeight(value, spec, minSide);
      const angle = (i / count) * Math.PI * 2;
      this.paintBar(ctx, spec, i, count, timeSec, (c, glowScale) => {
        c.save();
        c.rotate(angle);
        const tw = thickness * glowScale;
        roundedBar(c, -tw / 2, inner, tw, h, tw * spec.rounding);
        c.restore();
      });
    }
  }

  drawDualRing(ctx, bars, count, spec, inner, minSide, timeSec) {
    this.drawCircularBars(ctx, bars, count, spec, inner, minSide, timeSec);
    const outerInner = inner + this.barHeight(0.35, spec, minSide) * 0.15;
    ctx.save();
    ctx.rotate(Math.PI / count);
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < count; i++) {
      const value = bars[(i + Math.floor(count / 3)) % count] || 0;
      const h = this.barHeight(value, spec, minSide) * 0.62;
      const angle = (i / count) * Math.PI * 2;
      const color = spectrumColor(spec.colorMode, count - 1 - i, count, timeSec, spec.colorB, spec.colorA);
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = rgba(color, 0.9);
      const tw = spec.thickness * (minSide / 720) * 0.85;
      roundedBar(ctx, -tw / 2, -(outerInner + h), tw, h, tw * spec.rounding);
      ctx.restore();
    }
    ctx.restore();
  }

  drawRadialWave(ctx, bars, count, spec, inner, minSide, timeSec) {
    ctx.beginPath();
    for (let i = 0; i <= count; i++) {
      const idx = i % count;
      const h = this.barHeight(bars[idx] || 0, spec, minSide);
      const angle = (idx / count) * Math.PI * 2;
      const r = inner + h;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const color = spectrumColor(spec.colorMode, 0, count, timeSec, spec.colorA, spec.colorB);
    if (spec.glow > 0) {
      ctx.save();
      ctx.shadowColor = rgba(color, 0.9);
      ctx.shadowBlur = 16 * spec.glow;
      ctx.strokeStyle = rgba(color, 0.9);
      ctx.lineWidth = spec.thickness * (minSide / 720);
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = rgba(color, 0.95);
    ctx.lineWidth = spec.thickness * (minSide / 720);
    ctx.stroke();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = rgba(color, 1);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawMirroredBars(ctx, bars, count, spec, minSide, timeSec) {
    const thickness = spec.thickness * (minSide / 720);
    const gap = thickness * 0.55;
    const total = count * (thickness + gap);
    const startX = -total / 2;
    const baseY = minSide * 0.34;
    for (let i = 0; i < count; i++) {
      const h = this.barHeight(bars[i] || 0, spec, minSide);
      const x = startX + i * (thickness + gap);
      this.paintBar(ctx, spec, i, count, timeSec, (c, glowScale) => {
        const tw = thickness * glowScale;
        roundedBar(c, x, -baseY - h, tw, h, tw * spec.rounding);
        roundedBar(c, x, baseY, tw, h, tw * spec.rounding);
      });
    }
  }

  drawRadialDots(ctx, bars, count, spec, inner, minSide, timeSec) {
    for (let i = 0; i < count; i++) {
      const h = this.barHeight(bars[i] || 0, spec, minSide);
      const angle = (i / count) * Math.PI * 2;
      const r = inner + h;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      const radius = Math.max(1.5, spec.thickness * (minSide / 720) * (0.7 + (bars[i] || 0)));
      this.paintBar(ctx, spec, i, count, timeSec, (c, glowScale) => {
        c.beginPath();
        c.arc(x, y, radius * glowScale, 0, Math.PI * 2);
        c.fill();
      });
    }
  }

  drawLinearBars(ctx, bars, count, spec, minSide, timeSec, cx, cy) {
    // Desfaz a translação do centro para ancorar as barras na base do quadro.
    ctx.save();
    ctx.rotate(-this.spectrumRotation);
    ctx.translate(-cx, -cy);
    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    const thickness = Math.max(2, (width / count) * 0.62);
    const gap = width / count;
    for (let i = 0; i < count; i++) {
      const h = this.barHeight(bars[i] || 0, spec, minSide) * 1.35;
      const x = i * gap + (gap - thickness) / 2;
      this.paintBar(ctx, spec, i, count, timeSec, (c, glowScale) => {
        const tw = thickness * glowScale;
        roundedBar(c, x, height - h - height * 0.04, tw, h, tw * spec.rounding);
      });
    }
    ctx.restore();
  }

  drawText(ctx, settings, width, height, beat) {
    const t = settings.text;
    if (!t.enabled) return;
    const pulse = t.beatPulse ? 1 + beat * 0.06 : 1;
    const y = height * t.vertical;
    ctx.save();
    ctx.translate(width / 2, y);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = t.color;
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 12;
    ctx.font = `700 ${t.fontSize}px "Segoe UI", "Noto Sans", sans-serif`;
    ctx.fillText(t.title || '', 0, 0);
    ctx.font = `500 ${Math.round(t.fontSize * 0.52)}px "Segoe UI", "Noto Sans", sans-serif`;
    ctx.globalAlpha = 0.86;
    ctx.fillText(t.artist || '', 0, t.fontSize * 0.85);
    ctx.restore();
  }
}

export function createDefaultArtworkCanvas(size = 800) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.05, size * 0.5, size * 0.5, size * 0.7);
  g.addColorStop(0, '#7af7ff');
  g.addColorStop(0.35, '#5b4bff');
  g.addColorStop(0.7, '#1a1038');
  g.addColorStop(1, '#070814');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * (0.12 + i * 0.02), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0b1020';
  ctx.beginPath();
  ctx.moveTo(size * 0.47, size * 0.44);
  ctx.lineTo(size * 0.47, size * 0.56);
  ctx.lineTo(size * 0.58, size * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = `700 ${Math.round(size * 0.06)}px "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('VISUALIZER', size / 2, size * 0.78);
  return canvas;
}

export { hexToRgb, lerpColor };
