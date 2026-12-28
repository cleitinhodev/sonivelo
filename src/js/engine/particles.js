import { hexToRgb, rgba } from './color.js';
import { clamp } from './shapes.js';
import { createRng } from './spectrum-fx.js';

export class ParticleField {
  constructor(seed = 0xc0ffee) {
    this.seed = seed;
    this.rng = createRng(seed);
    this.particles = [];
    this.width = 0;
    this.height = 0;
    this.motion = null;
    this.shape = null;
  }

  reset(seed = this.seed) {
    this.seed = seed;
    this.rng = createRng(seed);
    this.particles = [];
    this.motion = null;
    this.shape = null;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  rand() {
    return this.rng();
  }

  ensure(count, settings) {
    const target = Math.max(0, Math.floor(count));
    if (this.motion !== settings.motion || this.shape !== settings.shape) {
      this.particles = [];
      this.motion = settings.motion;
      this.shape = settings.shape;
    }
    while (this.particles.length < target) this.particles.push(this.spawn(settings, true));
    if (this.particles.length > target) this.particles.length = target;
  }

  spawn(settings, randomLife = false) {
    const w = this.width || 1;
    const h = this.height || 1;
    const cx = w / 2;
    const cy = h / 2;
    const motion = settings.motion || 'float';
    const sizeMin = settings.sizeMin ?? 0.6;
    const sizeMax = settings.sizeMax ?? 2.4;
    const p = {
      x: this.rand() * w,
      y: this.rand() * h,
      vx: 0,
      vy: 0,
      size: sizeMin + this.rand() * Math.max(0.1, sizeMax - sizeMin),
      alpha: 0.28 + this.rand() * 0.62,
      twinkle: this.rand() * Math.PI * 2,
      angle: this.rand() * Math.PI * 2,
      radius: Math.min(w, h) * (0.08 + this.rand() * 0.42),
      orbitSpeed: (this.rand() > 0.5 ? 1 : -1) * (0.25 + this.rand() * 0.7),
      trail: [],
    };

    if (motion === 'explode') {
      const ang = this.rand() * Math.PI * 2;
      const spd = 18 + this.rand() * 46;
      p.x = cx + Math.cos(ang) * (8 + this.rand() * 18);
      p.y = cy + Math.sin(ang) * (8 + this.rand() * 18);
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
    } else if (motion === 'rise') {
      p.x = this.rand() * w;
      p.y = randomLife ? this.rand() * h : h + this.rand() * 40;
      p.vx = (this.rand() - 0.5) * 12;
      p.vy = -10 - this.rand() * 22;
    } else if (motion === 'fall') {
      p.x = this.rand() * w;
      p.y = randomLife ? this.rand() * h : -this.rand() * 40;
      p.vx = (this.rand() - 0.5) * 12;
      p.vy = 10 + this.rand() * 22;
    } else if (motion === 'orbit') {
      p.x = cx + Math.cos(p.angle) * p.radius;
      p.y = cy + Math.sin(p.angle) * p.radius;
    } else {
      p.x = this.rand() * w;
      p.y = randomLife ? this.rand() * h : h + this.rand() * 40;
      p.vx = (this.rand() - 0.5) * 10;
      p.vy = -6 - this.rand() * 14;
    }
    return p;
  }

  recycle(p, settings) {
    const next = this.spawn(settings, false);
    Object.assign(p, next);
    p.trail = [];
  }

  update(dt, beat, settings) {
    if (!settings.enabled) return;
    this.ensure(settings.count, settings);
    const speed = settings.speed;
    const boost = 1 + beat * settings.beatBoost;
    const motion = settings.motion || 'float';
    const trailLen = Math.max(0, Math.round((settings.trail || 0) * 18));
    const cx = this.width / 2;
    const cy = this.height / 2;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.twinkle += dt * 3;
      if (trailLen > 0) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > trailLen) p.trail.shift();
      } else {
        p.trail.length = 0;
      }

      if (motion === 'orbit') {
        p.angle += p.orbitSpeed * speed * boost * dt;
        p.radius += Math.sin(p.twinkle) * 4 * dt;
        p.x = cx + Math.cos(p.angle) * p.radius;
        p.y = cy + Math.sin(p.angle) * p.radius;
      } else {
        p.x += p.vx * speed * boost * dt;
        p.y += p.vy * speed * boost * dt;
      }

      const out =
        p.x < -30 ||
        p.x > this.width + 30 ||
        p.y < -30 ||
        p.y > this.height + 30 ||
        (motion === 'explode' && Math.hypot(p.x - cx, p.y - cy) > Math.max(this.width, this.height) * 0.62);
      if (out) this.recycle(p, settings);
    }
  }

  drawShape(ctx, shape, x, y, r) {
    if (shape === 'square') {
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      return;
    }
    if (shape === 'ring') {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1, r * 0.45);
      ctx.stroke();
      return;
    }
    if (shape === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? r : r * 0.45;
        const px = x + Math.cos(ang) * rad;
        const py = y + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      return;
    }
    if (shape === 'spark') {
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.8);
      ctx.lineTo(x + r * 0.35, y);
      ctx.lineTo(x, y + r * 1.8);
      ctx.lineTo(x - r * 0.35, y);
      ctx.closePath();
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  draw(ctx, settings, beat) {
    if (!settings.enabled || !this.particles.length) return;
    const color = hexToRgb(settings.color);
    const glow = settings.glow;
    const opacity = settings.opacity ?? 0.9;
    const sizeMul = settings.size * (1 + beat * settings.beatBoost * 0.35);
    const shape = settings.shape || 'circle';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const tw = 0.65 + 0.35 * Math.sin(p.twinkle);
      const r = Math.max(0.4, p.size * sizeMul);
      if (p.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let i = 1; i < p.trail.length; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y);
        ctx.strokeStyle = rgba(color, clamp(p.alpha * tw * 0.35 * opacity, 0, 1));
        ctx.lineWidth = Math.max(1, r * 0.7);
        ctx.stroke();
      }
      if (glow > 0) {
        ctx.save();
        ctx.fillStyle = rgba(color, clamp(p.alpha * tw * 0.16 * glow * opacity, 0, 1));
        ctx.strokeStyle = ctx.fillStyle;
        this.drawShape(ctx, shape, p.x, p.y, r * (1.5 + glow * 0.55));
        ctx.restore();
      }
      ctx.fillStyle = rgba(color, clamp(p.alpha * tw * opacity, 0, 1));
      ctx.strokeStyle = ctx.fillStyle;
      this.drawShape(ctx, shape, p.x, p.y, r);
    }
    ctx.restore();
  }
}
