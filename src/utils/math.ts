/**
 * Math and geometry utilities for canvas operations.
 */
import type { Point, Rect, Transform } from '../core/types';
import { IDENTITY_TRANSFORM } from '../core/constants';

// ─── Vector Operations ──────────────────────────────────────

export function distance(a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function snapToGrid(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize;
}

// ─── Angle Operations ───────────────────────────────────────

export function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function radToDeg(radians: number): number {
  return (radians * 180) / Math.PI;
}

export function normalizeAngle(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

export function angleBetweenPoints(center: Point, point: Point): number {
  return radToDeg(Math.atan2(point.y - center.y, point.x - center.x));
}

// ─── Rectangle Operations ───────────────────────────────────

export function pointInRect(point: Point, rect: Rect): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return !(
    a.x + a.width < b.x ||
    b.x + b.width < a.x ||
    a.y + a.height < b.y ||
    b.y + b.height < a.y
  );
}

export function rectContainsRect(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

export function normalizeRect(x1: number, y1: number, x2: number, y2: number): Rect {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

export function expandRect(rect: Rect, padding: number): Rect {
  return {
    x: rect.x - padding,
    y: rect.y - padding,
    width: rect.width + padding * 2,
    height: rect.height + padding * 2,
  };
}

export function getBoundingRect(rects: Rect[]): Rect {
  if (rects.length === 0) return { x: 0, y: 0, width: 0, height: 0 };

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const r of rects) {
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.width);
    maxY = Math.max(maxY, r.y + r.height);
  }

  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

// ─── Transform Operations ───────────────────────────────────

export function multiplyTransforms(a: Transform, b: Transform): Transform {
  return {
    a: a.a * b.a + a.c * b.b,
    b: a.b * b.a + a.d * b.b,
    c: a.a * b.c + a.c * b.d,
    d: a.b * b.c + a.d * b.d,
    tx: a.a * b.tx + a.c * b.ty + a.tx,
    ty: a.b * b.tx + a.d * b.ty + a.ty,
  };
}

export function invertTransform(t: Transform): Transform {
  const det = t.a * t.d - t.b * t.c;
  if (Math.abs(det) < 1e-10) return IDENTITY_TRANSFORM;

  const invDet = 1 / det;
  return {
    a: t.d * invDet,
    b: -t.b * invDet,
    c: -t.c * invDet,
    d: t.a * invDet,
    tx: (t.c * t.ty - t.d * t.tx) * invDet,
    ty: (t.b * t.tx - t.a * t.ty) * invDet,
  };
}

export function applyTransform(point: Point, transform: Transform): Point {
  return {
    x: transform.a * point.x + transform.c * point.y + transform.tx,
    y: transform.b * point.x + transform.d * point.y + transform.ty,
  };
}

export function createRotationTransform(degrees: number, cx: number, cy: number): Transform {
  const rad = degToRad(degrees);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    a: cos,
    b: sin,
    c: -sin,
    d: cos,
    tx: cx - cos * cx + sin * cy,
    ty: cy - sin * cx - cos * cy,
  };
}

export function createScaleTransform(sx: number, sy: number, cx: number, cy: number): Transform {
  return {
    a: sx,
    b: 0,
    c: 0,
    d: sy,
    tx: cx - sx * cx,
    ty: cy - sy * cy,
  };
}

// ─── Hit Testing Helpers ────────────────────────────────────

export function pointInRotatedRect(
  point: Point,
  rect: Rect,
  rotation: number,
): boolean {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const inv = createRotationTransform(-rotation, cx, cy);
  const local = applyTransform(point, inv);
  return pointInRect(local, rect);
}

export function getRotatedCorners(rect: Rect, rotation: number): Point[] {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const t = createRotationTransform(rotation, cx, cy);
  return [
    applyTransform({ x: rect.x, y: rect.y }, t),
    applyTransform({ x: rect.x + rect.width, y: rect.y }, t),
    applyTransform({ x: rect.x + rect.width, y: rect.y + rect.height }, t),
    applyTransform({ x: rect.x, y: rect.y + rect.height }, t),
  ];
}
