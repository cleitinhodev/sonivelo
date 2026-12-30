import { spectrumColor, hexToRgb, rgba, lerpColor } from './color.js';
import { ParticleField } from './particles.js';
import { clipShape, fitRect, traceShape, clamp, smoothPulse } from './shapes.js';
import { fontFamilyFor } from './fonts.js';
import {
  applyMirror,
  reactionLevel,
  shouldMirrorVertically,
  PeakCaps,
  EchoHistory,
  ShockwaveField,
  hash01,
  formatClock,
} from './spectrum-fx.js';
import { followEnvelope, frameScale, shapedReaction } from './reaction.js';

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

function barAngle(i, count) {
  // Barras circulares são desenhadas no eixo +Y e depois rotacionadas; +π coloca i = 0 no topo.
  return (i / count) * Math.PI * 2 + Math.PI;
}

function polarAngle(i, count) {
  // Pontos em coordenadas polares: i = 0 no topo, crescimento horário.
  return (i / count) * Math.PI * 2 - Math.PI / 2;
}

function smoothClosedPath(ctx, points) {
  const n = points.length;
  if (n < 3) return;
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const start = mid(points[n - 1], points[0]);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const next = points[(i + 1) % n];
    const m = mid(p, next);
    ctx.quadraticCurveTo(p.x, p.y, m.x, m.y);
  }
  ctx.closePath();
}

export class VisualizerEngine {
  constructor() {
    this.particles = new ParticleField();
    this.peaks = new PeakCaps();
    this.echo = new EchoHistory();
    this.shockwaves = new ShockwaveField();
    this.centerPulse = 0;
    this.bgPulse = 0;
    this.spectrumRotation = 0;
    this.centerRotation = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeRot = 0;
    this.particleEnv = 0;
    this.shakeEnv = 0;
    this.offscreen = null;
    this.fxCanvas = null;
  }

  ensureCanvas(slot, width, height) {
    const current = this[slot];
    if (typeof OffscreenCanvas !== 'undefined') {
      if (!current || current.width !== width || current.height !== height) {
        this[slot] = new OffscreenCanvas(width, height);
      }
      return this[slot];
    }
    if (typeof document !== 'undefined') {
      if (!current || current.width !== width || current.height !== height) {
        this[slot] = document.createElement('canvas');
        this[slot].width = width;
        this[slot].height = height;
      }
      return this[slot];
    }
    return null;
  }

  ensureOffscreen(width, height) {
    return this.ensureCanvas('offscreen', width, height);
  }

  resetMotion() {
    this.centerPulse = 0;
    this.bgPulse = 0;
    this.spectrumRotation = 0;
    this.centerRotation = 0;
    this.particles.reset();
    this.peaks.reset();
    this.echo.reset();
    this.shockwaves.reset();
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeRot = 0;
    this.particleEnv = 0;
    this.shakeEnv = 0;
  }

  shakeSettings(settings) {
    const shake = settings.shake || {};
    return {
      band: shake.band || 'bass',
      minHz: shake.minHz ?? 20,
      maxHz: shake.maxHz ?? 150,
      sensitivity: shake.sensitivity ?? 1,
      threshold: shake.threshold ?? 0.05,
      attack: shake.attack ?? 0.55,
      release: shake.release ?? 0.22,
      intensity: shake.intensity ?? settings.background?.beatShake ?? 0.35,
      maxOffset: shake.maxOffset ?? 1,
      rotation: shake.rotation ?? 0,
      speed: shake.speed ?? 1,
    };
  }

  particleReaction(settings) {
    const p = settings.particles || {};
    return {
      band: p.reactionBand || 'bass',
      minHz: p.reactionMinHz ?? 20,
      maxHz: p.reactionMaxHz ?? 150,
      sensitivity: p.reactionSensitivity ?? 1,
      threshold: p.reactionThreshold ?? 0,
      attack: p.reactionAttack ?? 0.5,
      release: p.reactionRelease ?? 0.2,
    };
  }

  maxShakePad(settings, width, height, minSide) {
    const shake = this.shakeSettings(settings);
    const translate = Math.abs(shake.intensity) * Math.abs(shake.maxOffset) * minSide * 0.018;
    const rotation = Math.abs(shake.rotation) * 0.035;
    const corner = Math.hypot(width, height) * 0.5 * rotation;
    return Math.ceil(translate + corner + minSide * 0.03);
  }

  render(ctx, settings, analysis, media, timeSec, dt, playback = {}) {
    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    const minSide = Math.min(width, height);
    const scale = frameScale(minSide);
    this.particles.resize(width, height);

    const reaction = reactionLevel(analysis, settings.reactionBand || 'bass');
    const particleCfg = this.particleReaction(settings);
    const shakeCfg = this.shakeSettings(settings);
    this.particleEnv = followEnvelope(
      this.particleEnv,
      shapedReaction(analysis, particleCfg),
      particleCfg.attack,
      particleCfg.release,
      dt
    );
    this.shakeEnv = followEnvelope(
      this.shakeEnv,
      shapedReaction(analysis, shakeCfg),
      shakeCfg.attack,
      shakeCfg.release,
      dt
    );
    this.bgPulse = smoothPulse(this.bgPulse, reaction, 0.55);
    this.centerPulse = smoothPulse(this.centerPulse, reaction, settings.center.pulseSmoothing);
    this.spectrumRotation += ((settings.spectrum.rotationSpeed * Math.PI) / 180) * dt;
    this.centerRotation += ((settings.center.rotationSpeed * Math.PI) / 180) * dt;

    const shakeAmt = shakeCfg.intensity * shakeCfg.maxOffset * this.shakeEnv * minSide * 0.018;
    const shakeSpeed = shakeCfg.speed || 1;
    this.shakeX = Math.sin(timeSec * 37.1 * shakeSpeed) * shakeAmt;
    this.shakeY = Math.cos(timeSec * 29.7 * shakeSpeed) * shakeAmt;
    this.shakeRot = Math.sin(timeSec * 21.4 * shakeSpeed) * shakeCfg.rotation * this.shakeEnv * 0.035;
    const pad = this.maxShakePad(settings, width, height, minSide);

    const scene = this.ensureCanvas('fxCanvas', width, height);
    const sctx = scene ? scene.getContext('2d') : ctx;
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, width, height);
    sctx.fillStyle = settings.background?.colorA || '#05060c';
    sctx.fillRect(0, 0, width, height);

    const applyShake = (target) => {
      target.save();
      target.translate(width / 2, height / 2);
      target.rotate(this.shakeRot);
      target.translate(this.shakeX, this.shakeY);
      target.translate(-width / 2, -height / 2);
    };

    applyShake(sctx);
    this.drawBackground(sctx, settings, media?.background, width, height, minSide, scale, pad);
    sctx.restore();

    applyShake(sctx);
    this.particles.update(dt, this.particleEnv, settings.particles);
    this.particles.draw(sctx, settings.particles, this.particleEnv);

    const cx = width / 2 + settings.center.offsetX * width;
    const cy = height / 2 + settings.center.offsetY * height;
    this.shockwaves.update(dt, reaction, settings.shockwave || { enabled: false }, minSide);
    this.drawSpectrum(sctx, settings, analysis, cx, cy, minSide, timeSec, dt, scale);
    this.drawShockwaves(sctx, settings, cx, cy, scale);
    this.drawCenter(sctx, settings, media?.center, cx, cy, minSide, scale);
    this.drawProgress(sctx, settings, cx, cy, minSide, width, height, playback, scale);
    this.drawText(sctx, settings, width, height, reaction, scale);
    this.drawLogo(sctx, settings, media?.logo, width, height, minSide);
    sctx.restore();

    this.drawVignette(sctx, settings, width, height, minSide, reaction);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (scene) ctx.drawImage(scene, 0, 0);
    this.applyCameraFx(ctx, settings, width, height, minSide, reaction, timeSec, scale);
  }

  drawBackground(ctx, settings, background, width, height, minSide, scale, pad) {
    const bg = settings.background;
    const zoom = 1 + bg.beatZoom * this.bgPulse;
    const bleed = Math.max(pad, minSide * 0.04);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-width / 2, -height / 2);

    const source = background?.drawable;
    if (source && mediaSize(source).w) {
      const layerW = width + bleed * 2;
      const layerH = height + bleed * 2;
      const layer = this.ensureOffscreen(layerW, layerH);
      const lctx = layer ? layer.getContext('2d') : ctx;
      if (layer) {
        lctx.setTransform(1, 0, 0, 1, 0, 0);
        lctx.clearRect(0, 0, layerW, layerH);
        lctx.filter = `blur(${(bg.blur || 0) * scale}px) brightness(${bg.brightness}) saturate(${bg.saturation})`;
        drawMediaFitted(lctx, source, 0, 0, layerW, layerH, bg.fit);
        lctx.filter = 'none';
        ctx.drawImage(layer, -bleed, -bleed);
      } else {
        ctx.filter = `blur(${(bg.blur || 0) * scale}px) brightness(${bg.brightness}) saturate(${bg.saturation})`;
        drawMediaFitted(ctx, source, -bleed, -bleed, width + bleed * 2, height + bleed * 2, bg.fit);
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
      ctx.fillRect(-bleed - width, -bleed - height, width * 3 + bleed * 2, height * 3 + bleed * 2);
      ctx.fillStyle = `rgba(0,0,0,${1 - bg.brightness})`;
      ctx.fillRect(-bleed - width, -bleed - height, width * 3 + bleed * 2, height * 3 + bleed * 2);
    }
    ctx.restore();
  }

  drawVignette(ctx, settings, width, height, minSide, reaction) {
    const bg = settings.background || {};
    const pulseVignette = (settings.camera?.vignettePulse || 0) * reaction;
    const vignette = clamp((bg.vignette || 0) + pulseVignette, 0, 1);
    if (vignette <= 0) return;
    const vg = ctx.createRadialGradient(width / 2, height / 2, minSide * 0.2, width / 2, height / 2, Math.hypot(width, height) * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(0,0,0,${vignette})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);
  }

  drawCenter(ctx, settings, centerMedia, cx, cy, minSide, scale = 1) {
    const c = settings.center;
    const radius = minSide * c.size * (1 + this.centerPulse * c.pulseIntensity);
    const source = centerMedia?.drawable;
    const border = (c.borderThickness || 0) * scale;
    const glow = (c.glowRadius || 0) * scale;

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
      ctx.shadowBlur = glow;
      traceShape(ctx, c.shape === 'free' ? 'circle' : c.shape, cx, cy, radius);
      ctx.strokeStyle = c.glowColor;
      ctx.lineWidth = Math.max(2 * scale, border);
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
      ctx.lineWidth = border;
      ctx.strokeStyle = c.borderColor;
      ctx.stroke();
    } else if (c.borderThickness > 0 && c.shape === 'free') {
      ctx.strokeStyle = c.borderColor;
      ctx.lineWidth = border;
      ctx.strokeRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }
    ctx.restore();
  }

  barHeight(value, spec, minSide) {
    const minH = spec.minHeight * (minSide / 720);
    const maxH = spec.maxHeight * (minSide / 720);
    return minH + clamp(value, 0, 1) * (maxH - minH);
  }

  drawSpectrum(ctx, settings, analysis, cx, cy, minSide, timeSec, dt, scale = 1) {
    this.fxScale = scale;
    const spec = settings.spectrum;
    const raw = analysis?.bars || new Float32Array(spec.barCount);
    const count = Math.min(spec.barCount, raw.length || spec.barCount);
    const mirrored = applyMirror(raw, spec.mirror || 'none');
    const bars = mirrored.subarray(0, count);
    this.echo.push(bars);

    const heights = new Float32Array(count);
    for (let i = 0; i < count; i++) heights[i] = this.barHeight(bars[i] || 0, spec, minSide);
    if (spec.peaks?.enabled) this.peaks.update(heights, dt, spec.peaks.gravity || 1.6);

    const inner = minSide * spec.innerRadius;
    const echo = spec.echo || { layers: 0 };
    const layers = clamp(Math.round(echo.layers || 0), 0, 3);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.spectrumRotation);

    for (let layer = layers; layer >= 1; layer--) {
      const delayed = this.echo.delayed(echo.delay || 0.5, layer - 1) || bars;
      const layerBars = delayed.subarray(0, count);
      const colorKey = `color${layer}`;
      const layerSpec = {
        ...spec,
        colorMode: 'solid',
        colorA: echo[colorKey] || spec.colorA,
        colorB: echo[colorKey] || spec.colorB,
        glow: spec.glow * 0.85,
      };
      ctx.save();
      ctx.globalAlpha = (echo.opacity || 0.4) * (1 - (layer - 1) * 0.16);
      const layerInner = inner + layer * (echo.scale || 0.1) * minSide * 0.18;
      this.drawSpectrumStyle(ctx, spec.style, layerBars, count, layerSpec, layerInner, minSide, timeSec, cx, cy, 1 + layer * (echo.scale || 0.1));
      ctx.restore();
    }

    this.drawSpectrumStyle(ctx, spec.style, bars, count, spec, inner, minSide, timeSec, cx, cy, 1);
    if (spec.peaks?.enabled) {
      this.drawPeaks(ctx, spec, bars, count, inner, minSide, cx, cy);
    }
    ctx.restore();
  }

  drawSpectrumStyle(ctx, style, bars, count, spec, inner, minSide, timeSec, cx, cy, heightScale) {
    const scaled = { ...spec, maxHeight: spec.maxHeight * heightScale, minHeight: spec.minHeight * Math.min(1.15, heightScale) };
    switch (style) {
      case 'radialWave':
        this.drawRadialWave(ctx, bars, count, scaled, inner, minSide, timeSec);
        break;
      case 'smoothArea':
        this.drawSmoothArea(ctx, bars, count, scaled, inner, minSide, timeSec);
        break;
      case 'mirroredBars':
        this.drawMirroredBars(ctx, bars, count, scaled, minSide, timeSec);
        break;
      case 'radialDots':
        this.drawRadialDots(ctx, bars, count, scaled, inner, minSide, timeSec);
        break;
      case 'linearBars':
        this.drawLinearBars(ctx, bars, count, scaled, minSide, timeSec, cx, cy);
        break;
      case 'linearCentered':
        this.drawLinearCentered(ctx, bars, count, scaled, minSide, timeSec, cx, cy);
        break;
      case 'dualRing':
        this.drawDualRing(ctx, bars, count, scaled, inner, minSide, timeSec);
        break;
      case 'circularBars':
      default:
        this.drawCircularBars(ctx, bars, count, scaled, inner, minSide, timeSec);
        break;
    }
  }

  paintBar(ctx, spec, index, count, timeSec, draw) {
    const color = spectrumColor(spec.colorMode, index, count, timeSec, spec.colorA, spec.colorB);
    if (spec.glow > 0) {
      ctx.save();
      ctx.globalAlpha = 0.28 * spec.glow;
      ctx.fillStyle = rgba(color, 1);
      ctx.shadowColor = rgba(color, 0.9);
      ctx.shadowBlur = 10 * spec.glow * (this.fxScale || 1);
      draw(ctx, 1.35);
      ctx.restore();
    }
    ctx.fillStyle = rgba(color, 0.96);
    draw(ctx, 1);
  }

  drawCircularBars(ctx, bars, count, spec, inner, minSide, timeSec) {
    const thickness = spec.thickness * (minSide / 720);
    const radial = spec.mirror === 'radial';
    for (let i = 0; i < count; i++) {
      const value = bars[i] || 0;
      const h = this.barHeight(value, spec, minSide);
      const angle = barAngle(i, count);
      this.paintBar(ctx, spec, i, count, timeSec, (c, glowScale) => {
        c.save();
        c.rotate(angle);
        const tw = thickness * glowScale;
        roundedBar(c, -tw / 2, inner, tw, h, tw * spec.rounding);
        if (radial) roundedBar(c, -tw / 2, inner - h, tw, h, tw * spec.rounding);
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
      const angle = barAngle(i, count);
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

  wavePoints(bars, count, spec, inner, minSide, inward = false) {
    const points = [];
    for (let i = 0; i < count; i++) {
      const h = this.barHeight(bars[i] || 0, spec, minSide);
      const angle = polarAngle(i, count);
      const r = inward ? Math.max(4 * (this.fxScale || 1), inner - h * 0.72) : inner + h;
      points.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r, h, angle, r });
    }
    return points;
  }

  drawRadialWave(ctx, bars, count, spec, inner, minSide, timeSec) {
    const points = this.wavePoints(bars, count, spec, inner, minSide, false);
    ctx.beginPath();
    points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    const color = spectrumColor(spec.colorMode, 0, count, timeSec, spec.colorA, spec.colorB);
    if (spec.glow > 0) {
      ctx.save();
      ctx.shadowColor = rgba(color, 0.9);
      ctx.shadowBlur = 16 * spec.glow * (this.fxScale || 1);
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

    if (spec.mirror === 'radial') {
      const innerPts = this.wavePoints(bars, count, spec, inner, minSide, true);
      ctx.beginPath();
      innerPts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.strokeStyle = rgba(color, 0.8);
      ctx.stroke();
    }
  }

  drawSmoothArea(ctx, bars, count, spec, inner, minSide, timeSec) {
    const points = this.wavePoints(bars, count, spec, inner, minSide, false);
    const color = spectrumColor(spec.colorMode, 0, count, timeSec, spec.colorA, spec.colorB);
    smoothClosedPath(ctx, points);
    if (spec.glow > 0) {
      ctx.save();
      ctx.shadowColor = rgba(color, 0.95);
      ctx.shadowBlur = 18 * spec.glow * (this.fxScale || 1);
      ctx.fillStyle = rgba(color, 0.28);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = rgba(color, 0.34);
    ctx.fill();
    ctx.strokeStyle = rgba(color, 0.95);
    ctx.lineWidth = Math.max(1.5, spec.thickness * (minSide / 720) * 0.55);
    ctx.stroke();

    if (spec.mirror === 'radial') {
      const innerPts = this.wavePoints(bars, count, spec, inner, minSide, true);
      smoothClosedPath(ctx, innerPts);
      ctx.fillStyle = rgba(color, 0.18);
      ctx.fill();
      ctx.strokeStyle = rgba(color, 0.75);
      ctx.stroke();
    }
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
    const radial = spec.mirror === 'radial';
    for (let i = 0; i < count; i++) {
      const h = this.barHeight(bars[i] || 0, spec, minSide);
      const angle = polarAngle(i, count);
      const r = inner + h;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      const radius = Math.max(1.5, spec.thickness * (minSide / 720) * (0.7 + (bars[i] || 0)));
      this.paintBar(ctx, spec, i, count, timeSec, (c, glowScale) => {
        c.beginPath();
        c.arc(x, y, radius * glowScale, 0, Math.PI * 2);
        c.fill();
        if (radial) {
          const ir = Math.max(4, inner - h * 0.72);
          c.beginPath();
          c.arc(Math.cos(angle) * ir, Math.sin(angle) * ir, radius * glowScale * 0.85, 0, Math.PI * 2);
          c.fill();
        }
      });
    }
  }

  drawLinearBars(ctx, bars, count, spec, minSide, timeSec, cx, cy) {
    ctx.save();
    ctx.rotate(-this.spectrumRotation);
    ctx.translate(-cx, -cy);
    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    const thickness = Math.max(2 * (this.fxScale || 1), (width / count) * 0.62);
    const gap = width / count;
    const verticalMirror = shouldMirrorVertically(spec.style, spec.mirror);
    const midY = height * 0.62;
    for (let i = 0; i < count; i++) {
      const h = this.barHeight(bars[i] || 0, spec, minSide) * 1.35;
      const x = i * gap + (gap - thickness) / 2;
      this.paintBar(ctx, spec, i, count, timeSec, (c, glowScale) => {
        const tw = thickness * glowScale;
        if (verticalMirror) {
          roundedBar(c, x, midY - h, tw, h, tw * spec.rounding);
          roundedBar(c, x, midY, tw, h, tw * spec.rounding);
        } else {
          roundedBar(c, x, height - h - height * 0.04, tw, h, tw * spec.rounding);
        }
      });
    }
    ctx.restore();
  }

  drawLinearCentered(ctx, bars, count, spec, minSide, timeSec, cx, cy) {
    ctx.save();
    ctx.rotate(-this.spectrumRotation);
    ctx.translate(-cx, -cy);
    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    const thickness = Math.max(2 * (this.fxScale || 1), (width / count) * 0.58);
    const gap = width / count;
    const midY = height * 0.5;
    for (let i = 0; i < count; i++) {
      const h = this.barHeight(bars[i] || 0, spec, minSide) * 1.15;
      const x = i * gap + (gap - thickness) / 2;
      this.paintBar(ctx, spec, i, count, timeSec, (c, glowScale) => {
        const tw = thickness * glowScale;
        roundedBar(c, x, midY - h, tw, h, tw * spec.rounding);
        roundedBar(c, x, midY, tw, h, tw * spec.rounding);
      });
    }
    ctx.restore();
  }

  drawPeaks(ctx, spec, bars, count, inner, minSide, cx, cy) {
    const color = hexToRgb(spec.peaks.color || '#ffffff');
    const size = Math.max(2.6, spec.thickness * (minSide / 720) * 0.95);
    ctx.save();
    ctx.fillStyle = rgba(color, 0.95);
    ctx.shadowColor = rgba(color, 0.8);
    ctx.shadowBlur = 8 * (this.fxScale || 1);
    const style = spec.style;
    if (style === 'linearBars' || style === 'linearCentered' || style === 'mirroredBars') {
      ctx.rotate(-this.spectrumRotation);
      ctx.translate(-cx, -cy);
      const canvas = ctx.canvas;
      const width = canvas.width;
      const height = canvas.height;
      if (style === 'mirroredBars') {
        ctx.translate(cx, cy);
        const thickness = spec.thickness * (minSide / 720);
        const gap = thickness * 0.55;
        const total = count * (thickness + gap);
        const startX = -total / 2;
        const baseY = minSide * 0.34;
        for (let i = 0; i < count; i++) {
          const h = this.peaks.values[i] || this.barHeight(bars[i] || 0, spec, minSide);
          const x = startX + i * (thickness + gap) + thickness / 2;
          ctx.beginPath();
          ctx.arc(x, -baseY - h - size, size, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(x, baseY + h + size, size, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const gap = width / count;
        const midY = style === 'linearCentered' ? height * 0.5 : shouldMirrorVertically(style, spec.mirror) ? height * 0.62 : height - height * 0.04;
        for (let i = 0; i < count; i++) {
          const h = (this.peaks.values[i] || this.barHeight(bars[i] || 0, spec, minSide)) * (style === 'linearCentered' ? 1.15 : 1.35);
          const x = i * gap + gap / 2;
          ctx.beginPath();
          ctx.arc(x, midY - h - size, size, 0, Math.PI * 2);
          ctx.fill();
          if (style === 'linearCentered' || shouldMirrorVertically(style, spec.mirror)) {
            ctx.beginPath();
            ctx.arc(x, midY + h + size, size, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else {
      for (let i = 0; i < count; i++) {
        const h = this.peaks.values[i] || this.barHeight(bars[i] || 0, spec, minSide);
        const angle = polarAngle(i, count);
        const r = inner + h + size * 0.4;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * r, Math.sin(angle) * r, size, 0, Math.PI * 2);
        ctx.fill();
        if (spec.mirror === 'radial') {
          const ir = Math.max(4, inner - h * 0.72 - size * 0.4);
          ctx.beginPath();
          ctx.arc(Math.cos(angle) * ir, Math.sin(angle) * ir, size * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  drawShockwaves(ctx, settings, cx, cy, scale = 1) {
    const sw = settings.shockwave;
    if (!sw?.enabled || !this.shockwaves.waves.length) return;
    const color = hexToRgb(sw.color || '#7af7ff');
    ctx.save();
    for (const wave of this.shockwaves.waves) {
      ctx.beginPath();
      ctx.arc(cx, cy, wave.radius, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(color, clamp(wave.alpha, 0, 1));
      ctx.lineWidth = (sw.thickness || 3) * scale;
      if (sw.glow > 0) {
        ctx.shadowColor = rgba(color, 0.9);
        ctx.shadowBlur = 16 * sw.glow * scale;
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawProgress(ctx, settings, cx, cy, minSide, width, height, playback, scale = 1) {
    const p = settings.progress;
    if (!p || p.mode === 'off') return;
    const duration = playback.duration || 0;
    const current = playback.current || 0;
    const ratio = duration > 0 ? clamp(current / duration, 0, 1) : 0;
    const color = hexToRgb(p.color || '#6ce7ff');
    ctx.save();
    ctx.globalAlpha = p.opacity ?? 0.85;
    ctx.strokeStyle = rgba(color, 1);
    ctx.fillStyle = rgba(color, 1);
    ctx.lineWidth = (p.thickness || 4) * scale;
    ctx.lineCap = 'round';

    if (p.mode === 'bottom' || p.mode === 'top') {
      const y = p.mode === 'top' ? height * 0.035 : height * 0.965;
      const x0 = width * 0.08;
      const x1 = width * 0.92;
      ctx.globalAlpha = (p.opacity ?? 0.85) * 0.28;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
      ctx.globalAlpha = p.opacity ?? 0.85;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + (x1 - x0) * ratio, y);
      ctx.stroke();
      if (p.showTime) {
        ctx.font = `600 ${Math.round(minSide * 0.028)}px "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`${formatClock(current)} / ${formatClock(duration)}`, width / 2, y + (p.mode === 'top' ? minSide * 0.04 : -minSide * 0.02));
      }
    } else if (p.mode === 'arc') {
      const radius = minSide * (settings.center.size + 0.055);
      ctx.globalAlpha = (p.opacity ?? 0.85) * 0.25;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = p.opacity ?? 0.85;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
      ctx.stroke();
      if (p.showTime) {
        ctx.font = `600 ${Math.round(minSide * 0.026)}px "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`${formatClock(current)} / ${formatClock(duration)}`, cx, cy + radius + minSide * 0.09);
      }
    }
    ctx.restore();
  }

  drawText(ctx, settings, width, height, beat, scale = 1) {
    const t = settings.text;
    if (!t.enabled) return;
    const pulse = t.beatPulse ? 1 + beat * 0.06 : 1;
    const y = height * t.vertical + (t.offsetY || 0) * height;
    const x = width / 2 + (t.offsetX || 0) * width;
    const family = fontFamilyFor(t);
    const fontSize = (t.fontSize || 42) * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(t.letterSpacing || 0) * scale}px`;
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = (t.shadow ?? 12) * scale;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    const drawLine = (text, size, weight, yy, alpha) => {
      ctx.font = `${weight} ${size}px ${family}`;
      ctx.globalAlpha = alpha;
      if ((t.stroke || 0) > 0) {
        ctx.lineWidth = t.stroke * scale;
        ctx.strokeStyle = t.strokeColor || '#000000';
        ctx.strokeText(text || '', 0, yy);
      }
      ctx.fillStyle = t.color;
      ctx.fillText(text || '', 0, yy);
    };

    drawLine(t.title || '', fontSize, 700, 0, 1);
    drawLine(t.artist || '', Math.round(fontSize * 0.52), 500, fontSize * 0.85, 0.86);
    ctx.restore();
  }

  drawLogo(ctx, settings, logoMedia, width, height, minSide) {
    const logo = settings.logo;
    if (!logo?.enabled) return;
    const source = logoMedia?.drawable;
    if (!source || !mediaSize(source).w) return;
    const size = minSide * (logo.size || 0.12);
    const { w, h } = mediaSize(source);
    const aspect = w / Math.max(1, h);
    const dw = aspect >= 1 ? size : size * aspect;
    const dh = aspect >= 1 ? size / aspect : size;
    const margin = minSide * 0.035;
    let x = margin;
    let y = margin;
    if (logo.corner === 'tr') {
      x = width - margin - dw;
      y = margin;
    } else if (logo.corner === 'bl') {
      x = margin;
      y = height - margin - dh;
    } else if (logo.corner === 'br') {
      x = width - margin - dw;
      y = height - margin - dh;
    } else if (logo.corner === 'custom') {
      x = (logo.x || 0.9) * width - dw / 2;
      y = (logo.y || 0.9) * height - dh / 2;
    }
    ctx.save();
    ctx.globalAlpha = logo.opacity ?? 0.85;
    ctx.drawImage(source, x, y, dw, dh);
    ctx.restore();
  }

  applyCameraFx(ctx, settings, width, height, minSide, reaction, timeSec, scale = 1) {
    const cam = settings.camera || {};
    if ((cam.rgbSplit || 0) > 0) this.applyRgbSplit(ctx, width, height, cam.rgbSplit * (0.35 + reaction * 0.9));
    if (cam.glitch) this.applyGlitch(ctx, width, height, cam.glitchIntensity || 0.35, timeSec, reaction, scale);
    if ((cam.flash || 0) > 0 && reaction > 0.08) {
      const rgb = hexToRgb(cam.flashColor || '#ffffff');
      ctx.save();
      ctx.fillStyle = rgba(rgb, clamp(cam.flash * reaction * 0.45, 0, 0.55));
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  applyRgbSplit(ctx, width, height, amount) {
    const shift = Math.max(1, Math.round(amount * Math.min(width, height) * 0.014));
    if (shift < 1) return;
    const image = ctx.getImageData(0, 0, width, height);
    const src = new Uint8ClampedArray(image.data);
    const dst = image.data;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const xr = Math.min(width - 1, Math.max(0, x - shift));
        const xb = Math.min(width - 1, Math.max(0, x + shift));
        dst[i] = src[(y * width + xr) * 4];
        dst[i + 1] = src[i + 1];
        dst[i + 2] = src[(y * width + xb) * 4 + 2];
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  applyGlitch(ctx, width, height, intensity, timeSec, reaction, scale = 1) {
    const scan = Math.max(2, Math.round(3 * scale));
    ctx.save();
    ctx.globalAlpha = 0.07 + intensity * 0.1;
    ctx.fillStyle = '#000';
    for (let y = 0; y < height; y += scan) ctx.fillRect(0, y, width, Math.max(1, Math.round(scale)));
    ctx.restore();

    if (reaction < 0.32 && hash01(Math.floor(timeSec * 12)) < 0.72) return;
    const slices = 2 + Math.floor(intensity * 7);
    const image = ctx.getImageData(0, 0, width, height);
    const src = new Uint8ClampedArray(image.data);
    const frame = Math.floor(timeSec * 30);
    for (let s = 0; s < slices; s++) {
      const y0 = Math.floor(hash01(frame * 17 + s * 9) * height);
      const h = Math.max(2, Math.round((2 + hash01(frame * 13 + s * 5) * (8 + intensity * 18)) * scale));
      const dx = Math.round((hash01(frame * 11 + s * 3) - 0.5) * intensity * width * 0.08);
      for (let y = y0; y < Math.min(height, y0 + h); y++) {
        for (let x = 0; x < width; x++) {
          const sx = Math.min(width - 1, Math.max(0, x - dx));
          const di = (y * width + x) * 4;
          const si = (y * width + sx) * 4;
          image.data[di] = src[si];
          image.data[di + 1] = src[si + 1];
          image.data[di + 2] = src[si + 2];
        }
      }
    }
    ctx.putImageData(image, 0, 0);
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
