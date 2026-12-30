import { hexToRgb, rgba } from './color.js';
import { clamp } from './shapes.js';
import { createRng } from './spectrum-fx.js';
import { frameScale } from './reaction.js';

export class ParticleField {
  constructor(seed = 0xc0ffee) {
    this.seed = seed;
    this.rng = createRng(seed);
    this.particles = [];
    this.bursts = [];
    this.width = 0;
    this.height = 0;
    this.motion = null;
    this.shape = null;
    this.burstCooldown = 0;
  }

  reset(seed = this.seed) {
    this.seed = seed;
    this.rng = createRng(seed);
    this.particles = [];
    this.bursts = [];
    this.motion = null;
    this.shape = null;
    this.burstCooldown = 0;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    for (const p of this.particles) this.syncPixels(p);
    for (const p of this.bursts) this.syncPixels(p);
  }

  scale() {
    return frameScale(Math.min(this.width || 720, this.height || 720));
  }

  rand() {
    return this.rng();
  }

  syncPixels(p) {
    p.x = p.nx * (this.width || 1);
    p.y = p.ny * (this.height || 1);
    if (p.trail) {
      for (const point of p.trail) {
        point.x = point.nx * (this.width || 1);
        point.y = point.ny * (this.height || 1);
      }
    }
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
    const motion = settings.motion || 'float';
    const sizeMin = settings.sizeMin ?? 0.6;
    const sizeMax = settings.sizeMax ?? 2.4;
    const p = {
      nx: this.rand(),
      ny: this.rand(),
      nvx: 0,
      nvy: 0,
      size: sizeMin + this.rand() * Math.max(0.1, sizeMax - sizeMin),
      alpha: 0.28 + this.rand() * 0.62,
      twinkle: this.rand() * Math.PI * 2,
      angle: this.rand() * Math.PI * 2,
      radius: 0.08 + this.rand() * 0.42,
      orbitSpeed: (this.rand() > 0.5 ? 1 : -1) * (0.25 + this.rand() * 0.7),
      life: 1,
      trail: [],
    };

    if (motion === 'explode') {
      const ang = this.rand() * Math.PI * 2;
      const spd = 18 + this.rand() * 46;
      const dist = (8 + this.rand() * 18) / Math.max(w, h);
      p.nx = 0.5 + Math.cos(ang) * dist;
      p.ny = 0.5 + Math.sin(ang) * dist;
      p.nvx = (Math.cos(ang) * spd) / 720;
      p.nvy = (Math.sin(ang) * spd) / 720;
    } else if (motion === 'rise') {
      p.nx = this.rand();
      p.ny = randomLife ? this.rand() : 1 + this.rand() * 0.06;
      p.nvx = ((this.rand() - 0.5) * 12) / 720;
      p.nvy = (-10 - this.rand() * 22) / 720;
    } else if (motion === 'fall') {
      p.nx = this.rand();
      p.ny = randomLife ? this.rand() : -this.rand() * 0.06;
      p.nvx = ((this.rand() - 0.5) * 12) / 720;
      p.nvy = (10 + this.rand() * 22) / 720;
    } else if (motion === 'orbit') {
      p.nx = 0.5 + Math.cos(p.angle) * p.radius * (Math.min(w, h) / w);
      p.ny = 0.5 + Math.sin(p.angle) * p.radius * (Math.min(w, h) / h);
    } else {
      p.nx = this.rand();
      p.ny = randomLife ? this.rand() : 1 + this.rand() * 0.06;
      p.nvx = ((this.rand() - 0.5) * 10) / 720;
      p.nvy = (-6 - this.rand() * 14) / 720;
    }
    this.syncPixels(p);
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
    const reactSpeed = settings.reactSpeed !== false;
    const speed = settings.speed;
    const boost = 1 + (reactSpeed ? beat * settings.beatBoost : 0);
    const motion = settings.motion || 'float';
    const trailLen = Math.max(0, Math.round((settings.trail || 0) * 18));
    const w = this.width || 1;
    const h = this.height || 1;
    const minSide = Math.min(w, h);

    this.burstCooldown = Math.max(0, this.burstCooldown - dt);
    if (settings.reactSpawn && beat > 0.62 && this.burstCooldown <= 0) {
      const extra = Math.max(2, Math.round((settings.count || 0) * 0.12 * beat));
      for (let i = 0; i < extra; i++) {
        const burst = this.spawn(settings, false);
        burst.life = 0.55;
        this.bursts.push(burst);
      }
      this.burstCooldown = 0.16;
    }

    const advance = (p, fleeting) => {
      p.twinkle += dt * 3;
      if (trailLen > 0) {
        p.trail.push({ nx: p.nx, ny: p.ny, x: p.nx * w, y: p.ny * h });
        if (p.trail.length > trailLen) p.trail.shift();
      } else {
        p.trail.length = 0;
      }
      if (motion === 'orbit' && !fleeting) {
        p.angle += p.orbitSpeed * speed * boost * dt;
        p.radius += Math.sin(p.twinkle) * (4 / 720) * dt;
        p.nx = 0.5 + Math.cos(p.angle) * p.radius * (minSide / w);
        p.ny = 0.5 + Math.sin(p.angle) * p.radius * (minSide / h);
      } else {
        const pxPerRef = minSide / 720;
        p.nx += ((p.nvx * 720) * pxPerRef * speed * boost * dt) / w;
        p.ny += ((p.nvy * 720) * pxPerRef * speed * boost * dt) / h;
      }
      this.syncPixels(p);
      if (fleeting) p.life -= dt * 1.8;
    };

    for (const p of this.particles) {
      advance(p, false);
      const out =
        p.nx < -0.04 ||
        p.nx > 1.04 ||
        p.ny < -0.04 ||
        p.ny > 1.04 ||
        (motion === 'explode' && Math.hypot(p.x - w / 2, p.y - h / 2) > Math.max(w, h) * 0.62);
      if (out) this.recycle(p, settings);
    }
    for (const p of this.bursts) advance(p, true);
    this.bursts = this.bursts.filter((p) => p.life > 0);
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
    if (!settings.enabled || (!this.particles.length && !this.bursts.length)) return;
    const color = hexToRgb(settings.color);
    const glow = settings.glow * (settings.reactGlow === false ? 1 : 1 + beat * 0.85);
    const opacity = settings.opacity ?? 0.9;
    const sizePulse = settings.reactSize === false ? 1 : 1 + beat * settings.beatBoost * 0.35;
    const sizeMul = settings.size * sizePulse * this.scale();
    const shape = settings.shape || 'circle';
    const all = this.bursts.length ? this.particles.concat(this.bursts) : this.particles;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of all) {
      const tw = 0.65 + 0.35 * Math.sin(p.twinkle);
      const fade = p.life == null || p.life >= 1 ? 1 : clamp(p.life, 0, 1);
      const r = Math.max(0.4, p.size * sizeMul);
      if (p.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let i = 1; i < p.trail.length; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y);
        ctx.strokeStyle = rgba(color, clamp(p.alpha * tw * 0.35 * opacity * fade, 0, 1));
        ctx.lineWidth = Math.max(1, r * 0.7);
        ctx.stroke();
      }
      if (glow > 0) {
        ctx.save();
        ctx.fillStyle = rgba(color, clamp(p.alpha * tw * 0.16 * glow * opacity * fade, 0, 1));
        ctx.strokeStyle = ctx.fillStyle;
        this.drawShape(ctx, shape, p.x, p.y, r * (1.5 + glow * 0.55));
        ctx.restore();
      }
      ctx.fillStyle = rgba(color, clamp(p.alpha * tw * opacity * fade, 0, 1));
      ctx.strokeStyle = ctx.fillStyle;
      this.drawShape(ctx, shape, p.x, p.y, r);
    }
    ctx.restore();
  }
}
