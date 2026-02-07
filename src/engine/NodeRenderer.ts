/**
 * Renders individual SceneNodes onto a CanvasKit canvas.
 *
 * Every public draw* helper creates and disposes its own CanvasKit resources
 * (Paint, Path, Shader, etc.) so callers never need to worry about leaks.
 */
import type { CanvasKit, Canvas, Paint, Path, StrokeCap, StrokeJoin, TextAlign as CKTextAlign, BlendMode as CKBlendMode } from 'canvaskit-wasm';
import type {
  SceneNode,
  Fill,
  Stroke,
  BlendMode as AppBlendMode,
  Color as AppColor,
  PathCommand,
} from '../core/types';
import { colorToFloat4 } from '../utils/color';
import { degToRad } from '../utils/math';

// ─── Blend-mode mapping ────────────────────────────────────

const BLEND_MODE_MAP: Record<AppBlendMode, string> = {
  normal: 'SrcOver',
  multiply: 'Multiply',
  screen: 'Screen',
  overlay: 'Overlay',
  darken: 'Darken',
  lighten: 'Lighten',
  colorDodge: 'ColorDodge',
  colorBurn: 'ColorBurn',
  hardLight: 'HardLight',
  softLight: 'SoftLight',
  difference: 'Difference',
  exclusion: 'Exclusion',
  hue: 'Hue',
  saturation: 'Saturation',
  color: 'Color',
  luminosity: 'Luminosity',
};

function getBlendMode(ck: CanvasKit, mode: AppBlendMode): CKBlendMode {
  const key = BLEND_MODE_MAP[mode] ?? 'SrcOver';
  return (ck.BlendMode as unknown as Record<string, CKBlendMode>)[key];
}

// ─── Color helpers ─────────────────────────────────────────

function ckColor(ck: CanvasKit, c: AppColor, opacity = 1): Float32Array {
  const f = colorToFloat4(c);
  return ck.Color4f(f[0], f[1], f[2], f[3] * opacity);
}

// ─── Stroke-cap / join mapping ─────────────────────────────

function getStrokeCap(ck: CanvasKit, cap: string): StrokeCap {
  switch (cap) {
    case 'round': return ck.StrokeCap.Round;
    case 'square': return ck.StrokeCap.Square;
    default: return ck.StrokeCap.Butt;
  }
}

function getStrokeJoin(ck: CanvasKit, join: string): StrokeJoin {
  switch (join) {
    case 'round': return ck.StrokeJoin.Round;
    case 'bevel': return ck.StrokeJoin.Bevel;
    default: return ck.StrokeJoin.Miter;
  }
}

// ─── Fill paint helpers ────────────────────────────────────

function makeFillPaint(ck: CanvasKit, fill: Fill, nodeRect: Float32Array, nodeOpacity: number): Paint | null {
  if (!fill.visible || fill.opacity <= 0) return null;
  const paint = new ck.Paint();
  paint.setStyle(ck.PaintStyle.Fill);
  paint.setAntiAlias(true);
  paint.setAlphaf(fill.opacity * nodeOpacity);

  if (fill.type === 'solid') {
    const c = ckColor(ck, fill.color);
    paint.setColor(c);
  } else if (fill.type === 'linearGradient' && fill.gradient) {
    const stops = fill.gradient.stops;
    const angle = degToRad(fill.gradient.angle);
    const cx = (nodeRect[0] + nodeRect[2]) / 2;
    const cy = (nodeRect[1] + nodeRect[3]) / 2;
    const halfDiag = Math.sqrt(
      Math.pow(nodeRect[2] - nodeRect[0], 2) + Math.pow(nodeRect[3] - nodeRect[1], 2),
    ) / 2;
    const start = [cx - Math.cos(angle) * halfDiag, cy - Math.sin(angle) * halfDiag];
    const end = [cx + Math.cos(angle) * halfDiag, cy + Math.sin(angle) * halfDiag];
    const colors = stops.map((s) => ckColor(ck, s.color));
    const positions = stops.map((s) => s.position);
    const shader = ck.Shader.MakeLinearGradient(
      start as [number, number],
      end as [number, number],
      colors,
      positions,
      ck.TileMode.Clamp,
    );
    if (shader) {
      paint.setShader(shader);
      shader.delete();
    }
  } else if (fill.type === 'radialGradient' && fill.gradient) {
    const stops = fill.gradient.stops;
    const cx = (nodeRect[0] + nodeRect[2]) / 2;
    const cy = (nodeRect[1] + nodeRect[3]) / 2;
    const radius = Math.max(nodeRect[2] - nodeRect[0], nodeRect[3] - nodeRect[1]) / 2;
    const colors = stops.map((s) => ckColor(ck, s.color));
    const positions = stops.map((s) => s.position);
    const shader = ck.Shader.MakeRadialGradient(
      [cx, cy],
      radius,
      colors,
      positions,
      ck.TileMode.Clamp,
    );
    if (shader) {
      paint.setShader(shader);
      shader.delete();
    }
  }

  return paint;
}

function makeStrokePaint(ck: CanvasKit, stroke: Stroke, nodeOpacity: number): Paint | null {
  if (!stroke.visible || stroke.opacity <= 0 || stroke.width <= 0) return null;
  const paint = new ck.Paint();
  paint.setStyle(ck.PaintStyle.Stroke);
  paint.setAntiAlias(true);
  paint.setStrokeWidth(stroke.width);
  paint.setColor(ckColor(ck, stroke.color));
  paint.setAlphaf(stroke.opacity * nodeOpacity);
  paint.setStrokeCap(getStrokeCap(ck, stroke.cap));
  paint.setStrokeJoin(getStrokeJoin(ck, stroke.join));

  if (stroke.dashPattern.length >= 2) {
    const effect = ck.PathEffect.MakeDash(stroke.dashPattern);
    if (effect) {
      paint.setPathEffect(effect);
      effect.delete();
    }
  }

  return paint;
}

// ─── Shadow rendering ──────────────────────────────────────

function drawShadows(
  ck: CanvasKit,
  canvas: Canvas,
  node: SceneNode,
  drawShapeFn: (canvas: Canvas, paint: Paint) => void,
): void {
  for (const shadow of node.shadows) {
    if (!shadow.visible || shadow.type !== 'drop') continue;
    const paint = new ck.Paint();
    paint.setStyle(ck.PaintStyle.Fill);
    paint.setAntiAlias(true);
    paint.setColor(ckColor(ck, shadow.color));
    if (shadow.blur > 0) {
      const filter = ck.MaskFilter.MakeBlur(ck.BlurStyle.Normal, shadow.blur / 2, true);
      paint.setMaskFilter(filter);
      filter.delete();
    }
    canvas.save();
    canvas.translate(shadow.offsetX, shadow.offsetY);
    drawShapeFn(canvas, paint);
    canvas.restore();
    paint.delete();
  }
}

// ─── Path building ─────────────────────────────────────────

function buildPath(ck: CanvasKit, commands: PathCommand[], closed: boolean): Path {
  const path = new ck.Path();
  for (const cmd of commands) {
    switch (cmd.type) {
      case 'M':
        if (cmd.points[0]) path.moveTo(cmd.points[0].x, cmd.points[0].y);
        break;
      case 'L':
        if (cmd.points[0]) path.lineTo(cmd.points[0].x, cmd.points[0].y);
        break;
      case 'C':
        if (cmd.points.length >= 3) {
          path.cubicTo(
            cmd.points[0].x, cmd.points[0].y,
            cmd.points[1].x, cmd.points[1].y,
            cmd.points[2].x, cmd.points[2].y,
          );
        }
        break;
      case 'Q':
        if (cmd.points.length >= 2) {
          path.quadTo(
            cmd.points[0].x, cmd.points[0].y,
            cmd.points[1].x, cmd.points[1].y,
          );
        }
        break;
      case 'Z':
        path.close();
        break;
    }
  }
  if (closed && commands.length > 0 && commands[commands.length - 1].type !== 'Z') {
    path.close();
  }
  return path;
}

// ─── Shape path helpers ────────────────────────────────────

function makeRectPath(ck: CanvasKit, node: SceneNode): Path {
  const path = new ck.Path();
  const cr = node.cornerRadius;
  if (cr.topLeft > 0 || cr.topRight > 0 || cr.bottomRight > 0 || cr.bottomLeft > 0) {
    const rrect = ck.RRectXY(
      ck.XYWHRect(0, 0, node.width, node.height),
      cr.independent ? 0 : cr.topLeft,
      cr.independent ? 0 : cr.topLeft,
    );
    if (cr.independent) {
      // For independent radii we build the path manually with 4-corner radii
      const radii = [
        cr.topLeft, cr.topLeft,
        cr.topRight, cr.topRight,
        cr.bottomRight, cr.bottomRight,
        cr.bottomLeft, cr.bottomLeft,
      ];
      // CanvasKit RRect takes [x, y, right, bottom, ...8 radii]
      const fullRRect = new Float32Array([
        0, 0, node.width, node.height,
        ...radii,
      ]);
      path.addRRect(fullRRect);
    } else {
      path.addRRect(rrect);
    }
  } else {
    path.addRect(ck.XYWHRect(0, 0, node.width, node.height));
  }
  return path;
}

function makeEllipsePath(ck: CanvasKit, node: SceneNode): Path {
  const path = new ck.Path();
  const rect = ck.XYWHRect(0, 0, node.width, node.height);
  const startAngle = node.arcStartAngle ?? 0;
  const endAngle = node.arcEndAngle ?? 360;
  const sweep = endAngle - startAngle;

  if (Math.abs(sweep) >= 360) {
    path.addOval(rect);
  } else {
    path.addArc(rect, startAngle, sweep);
    if (node.arcInnerRadius && node.arcInnerRadius > 0) {
      // Donut shape
      const inset = Math.min(node.width, node.height) * (1 - node.arcInnerRadius) / 2;
      const innerRect = ck.XYWHRect(inset, inset, node.width - inset * 2, node.height - inset * 2);
      const innerPath = new ck.Path();
      innerPath.addArc(innerRect, endAngle, -sweep);
      path.addPath(innerPath);
      innerPath.delete();
    }
    path.close();
  }
  return path;
}

function makePolygonPath(ck: CanvasKit, node: SceneNode): Path {
  const path = new ck.Path();
  const n = node.pointCount ?? 3;
  const cx = node.width / 2;
  const cy = node.height / 2;
  const rx = node.width / 2;
  const ry = node.height / 2;

  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n - Math.PI / 2;
    const x = cx + rx * Math.cos(angle);
    const y = cy + ry * Math.sin(angle);
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.close();
  return path;
}

function makeStarPath(ck: CanvasKit, node: SceneNode): Path {
  const path = new ck.Path();
  const n = node.pointCount ?? 5;
  const cx = node.width / 2;
  const cy = node.height / 2;
  const outerRx = node.width / 2;
  const outerRy = node.height / 2;
  const innerRatio = node.innerRadius ?? 0.5;
  const innerRx = outerRx * innerRatio;
  const innerRy = outerRy * innerRatio;
  const total = n * 2;

  for (let i = 0; i < total; i++) {
    const angle = (2 * Math.PI * i) / total - Math.PI / 2;
    const isOuter = i % 2 === 0;
    const rx = isOuter ? outerRx : innerRx;
    const ry = isOuter ? outerRy : innerRy;
    const x = cx + rx * Math.cos(angle);
    const y = cy + ry * Math.sin(angle);
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.close();
  return path;
}

// ─── Shape draw function (used for both shadow and fill/stroke) ──

function createShapeDrawFn(
  ck: CanvasKit,
  node: SceneNode,
): (canvas: Canvas, paint: Paint) => void {
  switch (node.type) {
    case 'rectangle':
    case 'frame': {
      return (canvas, paint) => {
        const path = makeRectPath(ck, node);
        canvas.drawPath(path, paint);
        path.delete();
      };
    }
    case 'ellipse': {
      return (canvas, paint) => {
        const path = makeEllipsePath(ck, node);
        canvas.drawPath(path, paint);
        path.delete();
      };
    }
    case 'polygon': {
      return (canvas, paint) => {
        const path = makePolygonPath(ck, node);
        canvas.drawPath(path, paint);
        path.delete();
      };
    }
    case 'star': {
      return (canvas, paint) => {
        const path = makeStarPath(ck, node);
        canvas.drawPath(path, paint);
        path.delete();
      };
    }
    case 'path': {
      return (canvas, paint) => {
        if (!node.pathData) return;
        const path = buildPath(ck, node.pathData, node.closed ?? false);
        canvas.drawPath(path, paint);
        path.delete();
      };
    }
    case 'line': {
      return (canvas, paint) => {
        canvas.drawLine(0, 0, node.width, node.height, paint);
      };
    }
    default: {
      return (canvas, paint) => {
        canvas.drawRect(ck.XYWHRect(0, 0, node.width, node.height), paint);
      };
    }
  }
}

// ─── Public: render a single node ──────────────────────────

/**
 * Renders a complete SceneNode including transforms, fills, strokes,
 * shadows, blur, opacity, blend mode, and child clipping.
 *
 * @param fontData - Loaded font ArrayBuffer for text rendering (can be null).
 */
export function renderNode(
  ck: CanvasKit,
  canvas: Canvas,
  node: SceneNode,
  nodes: Record<string, SceneNode>,
  fontData: ArrayBuffer | null,
): void {
  if (!node.visible) return;

  canvas.save();

  // Position & rotation
  canvas.translate(node.x, node.y);
  if (node.rotation !== 0) {
    canvas.rotate(node.rotation, node.width / 2, node.height / 2);
  }

  // Blend mode + opacity via saveLayer when needed
  const needsLayer = node.opacity < 1 || node.blendMode !== 'normal' || node.blur !== null;
  if (needsLayer) {
    const layerPaint = new ck.Paint();
    layerPaint.setAlphaf(node.opacity);
    if (node.blendMode !== 'normal') {
      layerPaint.setBlendMode(getBlendMode(ck, node.blendMode));
    }
    if (node.blur?.visible && node.blur.type === 'layer') {
      const blurFilter = ck.ImageFilter.MakeBlur(
        node.blur.radius, node.blur.radius, ck.TileMode.Clamp, null,
      );
      layerPaint.setImageFilter(blurFilter);
      blurFilter.delete();
    }
    canvas.saveLayer(layerPaint);
    layerPaint.delete();
  }

  const nodeRect = ck.LTRBRect(0, 0, node.width, node.height);
  const effectiveOpacity = needsLayer ? 1 : node.opacity;

  // Draw based on type
  switch (node.type) {
    case 'rectangle':
    case 'polygon':
    case 'star':
    case 'path':
    case 'ellipse':
      drawShape(ck, canvas, node, nodeRect, effectiveOpacity);
      break;

    case 'line':
      drawLine(ck, canvas, node, nodeRect, effectiveOpacity);
      break;

    case 'text':
      drawText(ck, canvas, node, nodeRect, effectiveOpacity, fontData);
      break;

    case 'frame':
      drawFrame(ck, canvas, node, nodeRect, effectiveOpacity, nodes, fontData);
      break;

    case 'group':
      drawGroup(ck, canvas, node, nodes, fontData);
      break;

    case 'image':
      // Image rendering would require async image loading; render as a placeholder rect
      drawShape(ck, canvas, node, nodeRect, effectiveOpacity);
      break;

    default:
      drawShape(ck, canvas, node, nodeRect, effectiveOpacity);
      break;
  }

  if (needsLayer) {
    canvas.restore();
  }
  canvas.restore();
}

// ─── Shape rendering ───────────────────────────────────────

function drawShape(
  ck: CanvasKit,
  canvas: Canvas,
  node: SceneNode,
  nodeRect: Float32Array,
  opacity: number,
): void {
  const shapeDraw = createShapeDrawFn(ck, node);

  // Shadows (behind fills)
  drawShadows(ck, canvas, node, shapeDraw);

  // Fills
  for (const fill of node.fills) {
    const paint = makeFillPaint(ck, fill, nodeRect, opacity);
    if (paint) {
      shapeDraw(canvas, paint);
      paint.delete();
    }
  }

  // Strokes
  for (const stroke of node.strokes) {
    const paint = makeStrokePaint(ck, stroke, opacity);
    if (paint) {
      shapeDraw(canvas, paint);
      paint.delete();
    }
  }
}

// ─── Line rendering ────────────────────────────────────────

function drawLine(
  ck: CanvasKit,
  canvas: Canvas,
  node: SceneNode,
  _nodeRect: Float32Array,
  opacity: number,
): void {
  for (const stroke of node.strokes) {
    const paint = makeStrokePaint(ck, stroke, opacity);
    if (paint) {
      canvas.drawLine(0, 0, node.width, node.height, paint);
      paint.delete();
    }
  }
  // Lines may also have fills for the endpoint
  for (const fill of node.fills) {
    const paint = makeFillPaint(ck, fill, ck.LTRBRect(0, 0, node.width, node.height), opacity);
    if (paint) {
      paint.setStyle(ck.PaintStyle.Stroke);
      paint.setStrokeWidth(node.strokes[0]?.width ?? 1);
      canvas.drawLine(0, 0, node.width, node.height, paint);
      paint.delete();
    }
  }
}

// ─── Text rendering ────────────────────────────────────────

function drawText(
  ck: CanvasKit,
  canvas: Canvas,
  node: SceneNode,
  nodeRect: Float32Array,
  opacity: number,
  fontData: ArrayBuffer | null,
): void {
  if (!node.text || !node.textStyle) return;

  // Draw background fills/strokes first (text box background)
  drawShape(ck, canvas, node, nodeRect, opacity);

  const ts = node.textStyle;

  if (fontData) {
    // Use paragraph API for richer text
    const fontMgr = ck.FontMgr.FromData(fontData);
    if (fontMgr) {
      const paraStyle = new ck.ParagraphStyle({
        textAlign: textAlignToEnum(ck, ts.textAlign),
        textStyle: {
          color: ckColor(ck, ts.color, opacity),
          fontFamilies: [ts.fontFamily],
          fontSize: ts.fontSize,
          fontStyle: {
            weight: ck.FontWeight?.values?.[ts.fontWeight / 100] ?? { value: ts.fontWeight },
            slant: ts.fontStyle === 'italic' ? ck.FontSlant?.Italic : undefined,
          } as Record<string, unknown>,
          letterSpacing: ts.letterSpacing,
          heightMultiplier: ts.lineHeight,
          decoration: ts.textDecoration === 'underline' ? 1 : ts.textDecoration === 'strikethrough' ? 2 : 0,
        },
      });

      const builder = ck.ParagraphBuilder.Make(paraStyle, fontMgr);
      builder.addText(node.text);
      const paragraph = builder.build();
      paragraph.layout(node.width);
      canvas.drawParagraph(paragraph, 0, 0);

      paragraph.delete();
      builder.delete();
      fontMgr.delete();
    }
  } else {
    // Fallback: use basic drawText with default font
    const font = new ck.Font(null, ts.fontSize);
    const paint = new ck.Paint();
    paint.setColor(ckColor(ck, ts.color, opacity));
    paint.setAntiAlias(true);
    canvas.drawText(node.text, 0, ts.fontSize, paint, font);
    paint.delete();
    font.delete();
  }
}

function textAlignToEnum(ck: CanvasKit, align: string): CKTextAlign {
  switch (align) {
    case 'center': return ck.TextAlign.Center;
    case 'right': return ck.TextAlign.End;
    case 'justify': return ck.TextAlign.Justify;
    default: return ck.TextAlign.Start;
  }
}

// ─── Frame rendering ───────────────────────────────────────

function drawFrame(
  ck: CanvasKit,
  canvas: Canvas,
  node: SceneNode,
  nodeRect: Float32Array,
  opacity: number,
  nodes: Record<string, SceneNode>,
  fontData: ArrayBuffer | null,
): void {
  // Draw fills/strokes for the frame itself
  drawShape(ck, canvas, node, nodeRect, opacity);

  // Draw frame name label above
  const labelPaint = new ck.Paint();
  labelPaint.setColor(ck.Color4f(0.6, 0.6, 0.6, 1));
  labelPaint.setAntiAlias(true);
  const font = new ck.Font(null, 11);
  canvas.drawText(node.name, 0, -4, labelPaint, font);
  labelPaint.delete();
  font.delete();

  // Clip children if clipContent is true
  if (node.clipContent) {
    canvas.save();
    canvas.clipRect(ck.XYWHRect(0, 0, node.width, node.height), ck.ClipOp.Intersect, true);
  }

  // Render children
  for (const childId of node.childIds) {
    const child = nodes[childId];
    if (child) {
      renderNode(ck, canvas, child, nodes, fontData);
    }
  }

  if (node.clipContent) {
    canvas.restore();
  }
}

// ─── Group rendering ───────────────────────────────────────

function drawGroup(
  ck: CanvasKit,
  canvas: Canvas,
  node: SceneNode,
  nodes: Record<string, SceneNode>,
  fontData: ArrayBuffer | null,
): void {
  // Group just renders children; opacity/blend is handled by the layer
  for (const childId of node.childIds) {
    const child = nodes[childId];
    if (child) {
      renderNode(ck, canvas, child, nodes, fontData);
    }
  }
}
