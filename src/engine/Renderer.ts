/**
 * Main render pipeline.
 *
 * Creates a CanvasKit GPU surface from an HTML <canvas> element, runs a
 * requestAnimationFrame loop, and orchestrates node rendering, selection
 * overlays, snap guides, rulers, and the pixel grid.
 *
 * Designed for React integration via mount() / unmount() / forceRender().
 */
import type { CanvasKit, Surface, Canvas } from 'canvaskit-wasm';
import type { Rect, SceneNode, Viewport } from '../core/types';
import {
  CANVAS_BG_COLOR,
  GRID_SIZE,
} from '../core/constants';
import { colorToFloat4 } from '../utils/color';
import { getCanvasKit } from './CanvasKitInit';
import { renderNode } from './NodeRenderer';
import {
  renderSelection,
  renderHover,
  renderSnapGuides,
  renderMarquee,
} from './SelectionRenderer';
import { useStore } from '../store/useStore';

// ─── Font loading ──────────────────────────────────────────

const FONT_URL = 'https://fonts.gstatic.com/s/inter/v18/UcCo3FwrK3iLTcviYwY.ttf';

async function loadFont(): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(FONT_URL);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

// ─── Renderer class ────────────────────────────────────────

export class Renderer {
  private ck: CanvasKit | null = null;
  private surface: Surface | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private animFrameId = 0;
  private fontData: ArrayBuffer | null = null;
  private dirty = true;
  private mounted = false;
  private unsubscribe: (() => void) | null = null;

  // Marquee rectangle (screen-space), set externally by interaction handler
  marqueeRect: Rect | null = null;

  /**
   * Initialise CanvasKit, create the surface, start the render loop, and
   * subscribe to Zustand store changes.
   */
  async mount(canvas: HTMLCanvasElement): Promise<void> {
    this.canvasEl = canvas;
    this.mounted = true;

    // Load CanvasKit + font in parallel
    const [ck, fontData] = await Promise.all([getCanvasKit(), loadFont()]);
    if (!this.mounted) return; // unmounted while loading

    this.ck = ck;
    this.fontData = fontData;

    // Size canvas to container
    this.resizeCanvas();

    // Create WebGL surface (GPU-accelerated), fall back to CPU
    this.surface =
      ck.MakeWebGLCanvasSurface(canvas) ?? ck.MakeSWCanvasSurface(canvas);

    if (!this.surface) {
      console.error('Renderer: failed to create CanvasKit surface');
      return;
    }

    // Mark CanvasKit ready in the store
    useStore.getState().setCanvasKitReady(true);

    // Subscribe to store to mark dirty on any state change
    this.unsubscribe = useStore.subscribe(() => {
      this.dirty = true;
    });

    // Start render loop
    this.scheduleFrame();
  }

  /**
   * Stop the render loop, dispose the surface, and unsubscribe from the store.
   */
  unmount(): void {
    this.mounted = false;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = 0;
    }
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    if (this.surface) {
      this.surface.delete();
      this.surface = null;
    }
    this.ck = null;
    this.canvasEl = null;
  }

  /** Force a render on the next frame even if the store hasn't changed. */
  forceRender(): void {
    this.dirty = true;
  }

  /** Call when the container resizes. */
  resize(): void {
    this.resizeCanvas();
    if (this.ck && this.canvasEl) {
      if (this.surface) this.surface.delete();
      this.surface =
        this.ck.MakeWebGLCanvasSurface(this.canvasEl) ??
        this.ck.MakeSWCanvasSurface(this.canvasEl);
    }
    this.dirty = true;
  }

  // ─── Private ──────────────────────────────────────────────

  private resizeCanvas(): void {
    if (!this.canvasEl) return;
    const dpr = window.devicePixelRatio || 1;
    const parent = this.canvasEl.parentElement;
    const w = parent?.clientWidth ?? window.innerWidth;
    const h = parent?.clientHeight ?? window.innerHeight;
    this.canvasEl.width = w * dpr;
    this.canvasEl.height = h * dpr;
    this.canvasEl.style.width = `${w}px`;
    this.canvasEl.style.height = `${h}px`;
  }

  private scheduleFrame = (): void => {
    if (!this.mounted) return;
    this.animFrameId = requestAnimationFrame(this.frame);
  };

  private frame = (): void => {
    if (!this.mounted || !this.ck || !this.surface) return;

    // Only render when dirty
    if (this.dirty) {
      this.dirty = false;
      this.render();
    }

    this.scheduleFrame();
  };

  private render(): void {
    const ck = this.ck!;
    const surface = this.surface!;
    const canvas = surface.getCanvas();
    const state = useStore.getState();
    const { viewport } = state;
    const canvasWidth = this.canvasEl?.width ?? 0;
    const canvasHeight = this.canvasEl?.height ?? 0;
    const dpr = window.devicePixelRatio || 1;

    // Scale for device pixel ratio
    canvas.save();
    canvas.scale(dpr, dpr);

    const logicalWidth = canvasWidth / dpr;
    const logicalHeight = canvasHeight / dpr;

    // ── 1. Clear background ──────────────────────────
    const bgF = colorToFloat4(CANVAS_BG_COLOR);
    canvas.clear(ck.Color4f(bgF[0], bgF[1], bgF[2], bgF[3]));

    // ── 2. Apply viewport transform ──────────────────
    canvas.save();
    canvas.translate(viewport.offsetX, viewport.offsetY);
    canvas.scale(viewport.zoom, viewport.zoom);

    // ── 3. Grid ──────────────────────────────────────
    if (state.showGrid) {
      this.renderGrid(ck, canvas, viewport, logicalWidth, logicalHeight);
    }

    // ── 4. Render page nodes ─────────────────────────
    const page = state.document.pages.find((p) => p.id === state.currentPageId);
    if (page) {
      for (const nodeId of page.nodeIds) {
        const node = state.document.nodes[nodeId];
        if (node) {
          renderNode(ck, canvas, node, state.document.nodes, this.fontData);
        }
      }
    }

    // ── 5. Restore viewport transform ────────────────
    canvas.restore();

    // ── 6. Selection overlay (screen space) ──────────
    const selectedNodes = state.selectedNodeIds
      .map((id) => state.document.nodes[id])
      .filter(Boolean) as SceneNode[];

    renderSelection(ck, canvas, selectedNodes, viewport);

    // ── 7. Hover ─────────────────────────────────────
    const hoveredNode = state.hoveredNodeId
      ? state.document.nodes[state.hoveredNodeId] ?? null
      : null;
    renderHover(ck, canvas, hoveredNode, state.selectedNodeIds, viewport);

    // ── 8. Snap guides ───────────────────────────────
    renderSnapGuides(ck, canvas, state.snapGuides, viewport, logicalWidth, logicalHeight);

    // ── 9. Marquee ───────────────────────────────────
    renderMarquee(ck, canvas, this.marqueeRect);

    // ── 10. Rulers ───────────────────────────────────
    if (state.showRulers) {
      this.renderRulers(ck, canvas, viewport, logicalWidth, logicalHeight);
    }

    // ── 11. Pixel grid when zoomed in ────────────────
    if (state.showPixelGrid && viewport.zoom >= 8) {
      this.renderPixelGrid(ck, canvas, viewport, logicalWidth, logicalHeight);
    }

    canvas.restore(); // dpr scale
    surface.flush();
  }

  // ─── Grid ──────────────────────────────────────────

  private renderGrid(
    ck: CanvasKit,
    canvas: Canvas,
    viewport: Viewport,
    canvasWidth: number,
    canvasHeight: number,
  ): void {
    const dotPaint = new ck.Paint();
    dotPaint.setColor(ck.Color4f(0, 0, 0, 0.1));
    dotPaint.setAntiAlias(true);

    const gridSize = GRID_SIZE;
    const startX = Math.floor(-viewport.offsetX / viewport.zoom / gridSize) * gridSize;
    const startY = Math.floor(-viewport.offsetY / viewport.zoom / gridSize) * gridSize;
    const endX = startX + canvasWidth / viewport.zoom + gridSize;
    const endY = startY + canvasHeight / viewport.zoom + gridSize;

    // Limit dot count to avoid performance issues at low zoom
    const dotSpacing = gridSize;
    const maxDots = 10000;
    const xCount = Math.ceil((endX - startX) / dotSpacing);
    const yCount = Math.ceil((endY - startY) / dotSpacing);

    if (xCount * yCount > maxDots) {
      dotPaint.delete();
      return;
    }

    const dotRadius = Math.max(0.5, 1 / viewport.zoom);
    for (let x = startX; x < endX; x += dotSpacing) {
      for (let y = startY; y < endY; y += dotSpacing) {
        canvas.drawCircle(x, y, dotRadius, dotPaint);
      }
    }

    dotPaint.delete();
  }

  // ─── Rulers ────────────────────────────────────────

  private renderRulers(
    ck: CanvasKit,
    canvas: Canvas,
    viewport: Viewport,
    canvasWidth: number,
    canvasHeight: number,
  ): void {
    const RULER_SIZE = 20;

    // Ruler background
    const bgPaint = new ck.Paint();
    bgPaint.setColor(ck.Color4f(0.2, 0.2, 0.2, 1));
    bgPaint.setStyle(ck.PaintStyle.Fill);

    // Horizontal ruler
    canvas.drawRect(ck.XYWHRect(0, 0, canvasWidth, RULER_SIZE), bgPaint);
    // Vertical ruler
    canvas.drawRect(ck.XYWHRect(0, 0, RULER_SIZE, canvasHeight), bgPaint);

    bgPaint.delete();

    // Tick marks and labels
    const tickPaint = new ck.Paint();
    tickPaint.setColor(ck.Color4f(0.6, 0.6, 0.6, 1));
    tickPaint.setStrokeWidth(1);
    tickPaint.setAntiAlias(true);

    const labelPaint = new ck.Paint();
    labelPaint.setColor(ck.Color4f(0.6, 0.6, 0.6, 1));
    labelPaint.setAntiAlias(true);
    const font = new ck.Font(null, 9);

    // Calculate step based on zoom
    const step = this.calculateRulerStep(viewport.zoom);

    // Horizontal ticks
    const hStart = Math.floor(-viewport.offsetX / viewport.zoom / step) * step;
    const hEnd = hStart + canvasWidth / viewport.zoom + step;
    for (let v = hStart; v < hEnd; v += step) {
      const sx = v * viewport.zoom + viewport.offsetX;
      if (sx < RULER_SIZE || sx > canvasWidth) continue;
      canvas.drawLine(sx, RULER_SIZE - 6, sx, RULER_SIZE, tickPaint);
      canvas.drawText(String(Math.round(v)), sx + 2, RULER_SIZE - 8, labelPaint, font);
    }

    // Vertical ticks
    const vStart = Math.floor(-viewport.offsetY / viewport.zoom / step) * step;
    const vEnd = vStart + canvasHeight / viewport.zoom + step;
    for (let v = vStart; v < vEnd; v += step) {
      const sy = v * viewport.zoom + viewport.offsetY;
      if (sy < RULER_SIZE || sy > canvasHeight) continue;
      canvas.drawLine(RULER_SIZE - 6, sy, RULER_SIZE, sy, tickPaint);
      canvas.save();
      canvas.translate(RULER_SIZE - 8, sy + 2);
      canvas.rotate(-90, 0, 0);
      canvas.drawText(String(Math.round(v)), 0, 0, labelPaint, font);
      canvas.restore();
    }

    // Corner square
    const cornerPaint = new ck.Paint();
    cornerPaint.setColor(ck.Color4f(0.15, 0.15, 0.15, 1));
    cornerPaint.setStyle(ck.PaintStyle.Fill);
    canvas.drawRect(ck.XYWHRect(0, 0, RULER_SIZE, RULER_SIZE), cornerPaint);
    cornerPaint.delete();

    tickPaint.delete();
    labelPaint.delete();
    font.delete();
  }

  private calculateRulerStep(zoom: number): number {
    const pixelsPerUnit = zoom;
    const minPixelsBetweenTicks = 80;
    const candidates = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
    for (const step of candidates) {
      if (step * pixelsPerUnit >= minPixelsBetweenTicks) return step;
    }
    return 5000;
  }

  // ─── Pixel grid ────────────────────────────────────

  private renderPixelGrid(
    ck: CanvasKit,
    canvas: Canvas,
    viewport: Viewport,
    canvasWidth: number,
    canvasHeight: number,
  ): void {
    const paint = new ck.Paint();
    paint.setColor(ck.Color4f(0, 0, 0, 0.15));
    paint.setStrokeWidth(0.5);
    paint.setAntiAlias(false);
    paint.setStyle(ck.PaintStyle.Stroke);

    const startX = Math.floor(-viewport.offsetX / viewport.zoom);
    const startY = Math.floor(-viewport.offsetY / viewport.zoom);
    const endX = startX + Math.ceil(canvasWidth / viewport.zoom) + 1;
    const endY = startY + Math.ceil(canvasHeight / viewport.zoom) + 1;

    // Limit lines to avoid performance issues
    const xLines = endX - startX;
    const yLines = endY - startY;
    if (xLines * yLines > 50000) {
      paint.delete();
      return;
    }

    // Draw in canvas space using the viewport transform
    canvas.save();
    canvas.translate(viewport.offsetX, viewport.offsetY);
    canvas.scale(viewport.zoom, viewport.zoom);

    for (let x = startX; x <= endX; x++) {
      canvas.drawLine(x, startY, x, endY, paint);
    }
    for (let y = startY; y <= endY; y++) {
      canvas.drawLine(startX, y, endX, y, paint);
    }

    canvas.restore();
    paint.delete();
  }
}
