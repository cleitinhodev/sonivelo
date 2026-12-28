export const SHAPE_IDS = ['circle', 'roundedSquare', 'hexagon', 'diamond', 'star', 'free'];

export const SHAPE_LABELS = {
  circle: 'Círculo',
  roundedSquare: 'Quadrado Arredondado',
  hexagon: 'Hexágono',
  diamond: 'Losango',
  star: 'Estrela',
  free: 'Livre',
};

export function hexagonVertices(cx, cy, radius, rotation = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = rotation + (i * Math.PI) / 3;
    pts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
  }
  return pts;
}

export function starVertices(cx, cy, radius, points = 5, innerRatio = 0.45, rotation = -Math.PI / 2) {
  const pts = [];
  const step = Math.PI / points;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? radius : radius * innerRatio;
    const a = rotation + i * step;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

export function diamondVertices(cx, cy, radius, rotation = 0) {
  const pts = [];
  for (let i = 0; i < 4; i++) {
    const a = rotation - Math.PI / 2 + (i * Math.PI) / 2;
    pts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
  }
  return pts;
}

export function roundedSquareVertices(cx, cy, radius) {
  const half = radius * 0.92;
  return [
    { x: cx - half, y: cy - half },
    { x: cx + half, y: cy - half },
    { x: cx + half, y: cy + half },
    { x: cx - half, y: cy + half },
  ];
}

function polygonPath(ctx, pts) {
  if (!pts.length) return;
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

export function traceShape(ctx, shape, cx, cy, radius) {
  ctx.beginPath();
  switch (shape) {
    case 'roundedSquare': {
      const half = radius * 0.92;
      const r = Math.max(8, radius * 0.22);
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(cx - half, cy - half, half * 2, half * 2, r);
      } else {
        roundedRectFallback(ctx, cx - half, cy - half, half * 2, half * 2, r);
      }
      break;
    }
    case 'hexagon':
      polygonPath(ctx, hexagonVertices(cx, cy, radius));
      break;
    case 'diamond':
      polygonPath(ctx, diamondVertices(cx, cy, radius));
      break;
    case 'star':
      polygonPath(ctx, starVertices(cx, cy, radius));
      break;
    case 'free':
      ctx.rect(cx - radius, cy - radius, radius * 2, radius * 2);
      break;
    case 'circle':
    default:
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      break;
  }
}

function roundedRectFallback(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function clipShape(ctx, shape, cx, cy, radius) {
  if (shape === 'free') return;
  traceShape(ctx, shape, cx, cy, radius);
  ctx.clip();
}

export function pointInPolygon(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x;
    const yi = pts[i].y;
    const xj = pts[j].x;
    const yj = pts[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 0.0) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInShape(shape, x, y, cx, cy, radius) {
  const dx = x - cx;
  const dy = y - cy;
  switch (shape) {
    case 'circle':
      return dx * dx + dy * dy <= radius * radius;
    case 'roundedSquare': {
      const half = radius * 0.92;
      return Math.abs(dx) <= half && Math.abs(dy) <= half;
    }
    case 'hexagon':
      return pointInPolygon(x, y, hexagonVertices(cx, cy, radius));
    case 'diamond':
      return pointInPolygon(x, y, diamondVertices(cx, cy, radius));
    case 'star':
      return pointInPolygon(x, y, starVertices(cx, cy, radius));
    case 'free':
      return Math.abs(dx) <= radius && Math.abs(dy) <= radius;
    default:
      return dx * dx + dy * dy <= radius * radius;
  }
}

export function fitRect(srcW, srcH, dstW, dstH, mode = 'cover') {
  if (!srcW || !srcH) return { x: 0, y: 0, w: dstW, h: dstH };
  const scale = mode === 'contain' ? Math.min(dstW / srcW, dstH / srcH) : Math.max(dstW / srcW, dstH / srcH);
  const w = srcW * scale;
  const h = srcH * scale;
  return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h };
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

export function smoothPulse(previous, target, smoothing) {
  const s = clamp(smoothing, 0, 0.95);
  return previous * s + target * (1 - s);
}
