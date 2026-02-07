/**
 * Renders selection-related overlays: bounding boxes, resize handles,
 * rotation handles, hover outlines, snap guides, and marquee rectangles.
 *
 * All rendering is done in **screen space** (after applying viewport transform)
 * so that strokes and handles remain constant-size regardless of zoom level.
 */
import type { CanvasKit, Canvas } from 'canvaskit-wasm';
import type { SceneNode, SnapGuide, Rect, Viewport } from '../core/types';
import {
  SELECTION_COLOR,
  SELECTION_FILL_COLOR,
  GUIDE_COLOR,
  HANDLE_SIZE,
  HANDLE_BORDER,
  ROTATION_HANDLE_OFFSET,
} from '../core/constants';
import { colorToFloat4 } from '../utils/color';
import { getBoundingRect } from '../utils/math';

// ─── Helpers ───────────────────────────────────────────────

function ckColor(ck: CanvasKit, c: { r: number; g: number; b: number; a: number }): Float32Array {
  const f = colorToFloat4(c);
  return ck.Color4f(f[0], f[1], f[2], f[3]);
}

function nodeToScreenRect(node: SceneNode, viewport: Viewport): Rect {
  return {
    x: node.x * viewport.zoom + viewport.offsetX,
    y: node.y * viewport.zoom + viewport.offsetY,
    width: node.width * viewport.zoom,
    height: node.height * viewport.zoom,
  };
}

// ─── Selection bounding box ────────────────────────────────

export function renderSelection(
  ck: CanvasKit,
  canvas: Canvas,
  selectedNodes: SceneNode[],
  viewport: Viewport,
): void {
  if (selectedNodes.length === 0) return;

  const rects = selectedNodes.map((n) => nodeToScreenRect(n, viewport));
  const bounds = getBoundingRect(rects);

  // Draw bounding box
  const strokePaint = new ck.Paint();
  strokePaint.setStyle(ck.PaintStyle.Stroke);
  strokePaint.setStrokeWidth(1);
  strokePaint.setColor(ckColor(ck, SELECTION_COLOR));
  strokePaint.setAntiAlias(true);

  canvas.drawRect(
    ck.XYWHRect(bounds.x, bounds.y, bounds.width, bounds.height),
    strokePaint,
  );
  strokePaint.delete();

  // Draw individual selection boxes when multi-select
  if (selectedNodes.length > 1) {
    const individualPaint = new ck.Paint();
    individualPaint.setStyle(ck.PaintStyle.Stroke);
    individualPaint.setStrokeWidth(1);
    individualPaint.setColor(ckColor(ck, { ...SELECTION_COLOR, a: 0.5 }));
    individualPaint.setAntiAlias(true);
    for (const r of rects) {
      canvas.drawRect(ck.XYWHRect(r.x, r.y, r.width, r.height), individualPaint);
    }
    individualPaint.delete();
  }

  // Draw resize handles
  drawResizeHandles(ck, canvas, bounds);

  // Draw rotation handle
  drawRotationHandle(ck, canvas, bounds);
}

// ─── Resize handles ────────────────────────────────────────

function drawResizeHandles(
  ck: CanvasKit,
  canvas: Canvas,
  bounds: Rect,
): void {
  const half = HANDLE_SIZE / 2;
  const positions = [
    // Corners
    { x: bounds.x, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
    { x: bounds.x, y: bounds.y + bounds.height },
    // Edge midpoints
    { x: bounds.x + bounds.width / 2, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 },
    { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
    { x: bounds.x, y: bounds.y + bounds.height / 2 },
  ];

  const fillPaint = new ck.Paint();
  fillPaint.setStyle(ck.PaintStyle.Fill);
  fillPaint.setColor(ck.Color4f(1, 1, 1, 1));
  fillPaint.setAntiAlias(true);

  const borderPaint = new ck.Paint();
  borderPaint.setStyle(ck.PaintStyle.Stroke);
  borderPaint.setStrokeWidth(HANDLE_BORDER);
  borderPaint.setColor(ckColor(ck, SELECTION_COLOR));
  borderPaint.setAntiAlias(true);

  for (const pos of positions) {
    const rect = ck.XYWHRect(pos.x - half, pos.y - half, HANDLE_SIZE, HANDLE_SIZE);
    canvas.drawRect(rect, fillPaint);
    canvas.drawRect(rect, borderPaint);
  }

  fillPaint.delete();
  borderPaint.delete();
}

// ─── Rotation handle ───────────────────────────────────────

function drawRotationHandle(
  ck: CanvasKit,
  canvas: Canvas,
  bounds: Rect,
): void {
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y - ROTATION_HANDLE_OFFSET;
  const radius = 4;

  // Line connecting to top center
  const linePaint = new ck.Paint();
  linePaint.setStyle(ck.PaintStyle.Stroke);
  linePaint.setStrokeWidth(1);
  linePaint.setColor(ckColor(ck, SELECTION_COLOR));
  linePaint.setAntiAlias(true);
  canvas.drawLine(cx, bounds.y, cx, cy + radius, linePaint);
  linePaint.delete();

  // Circle
  const fillPaint = new ck.Paint();
  fillPaint.setStyle(ck.PaintStyle.Fill);
  fillPaint.setColor(ck.Color4f(1, 1, 1, 1));
  fillPaint.setAntiAlias(true);
  canvas.drawCircle(cx, cy, radius, fillPaint);
  fillPaint.delete();

  const borderPaint = new ck.Paint();
  borderPaint.setStyle(ck.PaintStyle.Stroke);
  borderPaint.setStrokeWidth(HANDLE_BORDER);
  borderPaint.setColor(ckColor(ck, SELECTION_COLOR));
  borderPaint.setAntiAlias(true);
  canvas.drawCircle(cx, cy, radius, borderPaint);
  borderPaint.delete();
}

// ─── Hover outline ─────────────────────────────────────────

export function renderHover(
  ck: CanvasKit,
  canvas: Canvas,
  hoveredNode: SceneNode | null,
  selectedNodeIds: string[],
  viewport: Viewport,
): void {
  if (!hoveredNode) return;
  // Skip if already selected
  if (selectedNodeIds.includes(hoveredNode.id)) return;

  const rect = nodeToScreenRect(hoveredNode, viewport);
  const paint = new ck.Paint();
  paint.setStyle(ck.PaintStyle.Stroke);
  paint.setStrokeWidth(1);
  paint.setColor(ckColor(ck, { ...SELECTION_COLOR, a: 0.5 }));
  paint.setAntiAlias(true);

  // Dashed outline
  const dashEffect = ck.PathEffect.MakeDash([4, 4]);
  if (dashEffect) {
    paint.setPathEffect(dashEffect);
  }

  canvas.drawRect(
    ck.XYWHRect(rect.x, rect.y, rect.width, rect.height),
    paint,
  );

  if (dashEffect) dashEffect.delete();
  paint.delete();
}

// ─── Snap guides ───────────────────────────────────────────

export function renderSnapGuides(
  ck: CanvasKit,
  canvas: Canvas,
  guides: SnapGuide[],
  viewport: Viewport,
  canvasWidth: number,
  canvasHeight: number,
): void {
  if (guides.length === 0) return;

  const paint = new ck.Paint();
  paint.setStyle(ck.PaintStyle.Stroke);
  paint.setStrokeWidth(1);
  paint.setColor(ckColor(ck, GUIDE_COLOR));
  paint.setAntiAlias(true);

  for (const guide of guides) {
    const screenPos = guide.axis === 'x'
      ? guide.position * viewport.zoom + viewport.offsetX
      : guide.position * viewport.zoom + viewport.offsetY;

    if (guide.axis === 'x') {
      canvas.drawLine(screenPos, 0, screenPos, canvasHeight, paint);
    } else {
      canvas.drawLine(0, screenPos, canvasWidth, screenPos, paint);
    }
  }

  paint.delete();
}

// ─── Marquee selection rectangle ───────────────────────────

export function renderMarquee(
  ck: CanvasKit,
  canvas: Canvas,
  marquee: Rect | null,
): void {
  if (!marquee) return;

  // Fill
  const fillPaint = new ck.Paint();
  fillPaint.setStyle(ck.PaintStyle.Fill);
  fillPaint.setColor(ckColor(ck, SELECTION_FILL_COLOR));
  fillPaint.setAntiAlias(true);
  canvas.drawRect(
    ck.XYWHRect(marquee.x, marquee.y, marquee.width, marquee.height),
    fillPaint,
  );
  fillPaint.delete();

  // Stroke
  const strokePaint = new ck.Paint();
  strokePaint.setStyle(ck.PaintStyle.Stroke);
  strokePaint.setStrokeWidth(1);
  strokePaint.setColor(ckColor(ck, SELECTION_COLOR));
  strokePaint.setAntiAlias(true);
  canvas.drawRect(
    ck.XYWHRect(marquee.x, marquee.y, marquee.width, marquee.height),
    strokePaint,
  );
  strokePaint.delete();
}
