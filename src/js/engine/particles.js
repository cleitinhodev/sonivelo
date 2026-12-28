import { hexToRgb, rgba } from './color.js';
import { clamp } from './shapes.js';

export class ParticleField {
  constructor() {
    this.particles = [];
    this.width = 0;
    this.height = 0;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  ensure(count) {
    const target = Math.max(0, Math.floor(count));
    while (this.particles.length < target) this.particles.push(this.spawn(true));
    if (this.particles.length > target) this.particles.length = target;
  }

  spawn(randomY = false) {
    const w = this.width || 1;
    const h = this.height || 1;
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : h + Math.random() * 40,
      vx: (Math.random() - 0.5) * 12,
      vy: -8 - Math.random() * 18,
      size: 0.6 + Math.random() * 1.8,
      alpha: 0.25 + Math.random() * 0.6,
      twinkle: Math.random() * Math.PI * 2,
    };
  }

  update(dt, beat, settings) {
    if (!settings.enabled) return;
    this.ensure(settings.count);
    const speed = settings.speed;
    const boost = 1 + beat * settings.beatBoost;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.twinkle += dt * 3;
      p.x += p.vx * speed * boost * dt;
      p.y += p.vy * speed * boost * dt;
      if (p.y < -20 || p.x < -20 || p.x > this.width + 20) {
        this.particles[i] = this.spawn(false);
        this.particles[i].x = Math.random() * this.width;
      }
    }
  }

  draw(ctx, settings, beat) {
    if (!settings.enabled || !this.particles.length) return;
    const color = hexToRgb(settings.color);
    const glow = settings.glow;
    const sizeMul = settings.size * (1 + beat * settings.beatBoost * 0.35);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const tw = 0.65 + 0.35 * Math.sin(p.twinkle);
      const r = Math.max(0.4, p.size * sizeMul);
      if (glow > 0) {
        ctx.beginPath();
        ctx.fillStyle = rgba(color, clamp(p.alpha * tw * 0.16 * glow, 0, 1));
        ctx.arc(p.x, p.y, r * (1.5 + glow * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.fillStyle = rgba(color, clamp(p.alpha * tw, 0, 1));
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
