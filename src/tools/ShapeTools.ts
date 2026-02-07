import type { Tool } from './BaseTool';
import type { CanvasPointerEvent, CursorType, ToolType, NodeType, Point } from '../core/types';
import { useStore } from '../store/useStore';
import { createNode } from '../utils/node';
import { normalizeRect } from '../utils/math';
import { MIN_NODE_SIZE, DEFAULT_SHAPE_SIZE } from '../core/constants';

// ─── Base Shape Drawing Logic ─────────────────────────────────

abstract class BaseShapeTool implements Tool {
  abstract readonly name: ToolType;
  abstract readonly nodeType: NodeType;
  cursor: CursorType = 'crosshair';

  protected _isDrawing = false;
  protected _startX = 0;
  protected _startY = 0;
  protected _currentX = 0;
  protected _currentY = 0;

  onPointerDown(event: CanvasPointerEvent): void {
    this._isDrawing = true;
    this._startX = event.canvasX;
    this._startY = event.canvasY;
    this._currentX = event.canvasX;
    this._currentY = event.canvasY;
    useStore.getState().setIsDrawing(true);
  }

  onPointerMove(event: CanvasPointerEvent): void {
    if (!this._isDrawing) return;
    this._currentX = event.canvasX;
    this._currentY = event.canvasY;
  }

  onPointerUp(event: CanvasPointerEvent): void {
    if (!this._isDrawing) return;
    this._isDrawing = false;

    const store = useStore.getState();
    store.setIsDrawing(false);

    this._currentX = event.canvasX;
    this._currentY = event.canvasY;

    const node = this.createShapeNode(event);
    if (!node) return;

    store.addNode(node);
    store.setSelection([node.id]);

    store.pushHistory({
      type: 'create',
      description: `Create ${this.nodeType}`,
      timestamp: Date.now(),
      nodeIds: [node.id],
      before: {},
      after: { [node.id]: { ...node } },
    });

    store.setActiveTool('select');
  }

  protected createShapeNode(event: CanvasPointerEvent) {
    let rect = normalizeRect(
      this._startX,
      this._startY,
      this._currentX,
      this._currentY,
    );

    // If barely dragged, create a default-sized shape
    if (rect.width < MIN_NODE_SIZE && rect.height < MIN_NODE_SIZE) {
      rect = {
        x: this._startX,
        y: this._startY,
        width: DEFAULT_SHAPE_SIZE.width,
        height: DEFAULT_SHAPE_SIZE.height,
      };
    }

    // Shift = constrain to square/circle
    if (event.shiftKey) {
      const side = Math.max(rect.width, rect.height);
      rect.width = side;
      rect.height = side;
    }

    // Alt = draw from center
    if (event.altKey) {
      rect.x = this._startX - rect.width / 2;
      rect.y = this._startY - rect.height / 2;
    }

    return createNode(this.nodeType, {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    });
  }

  activate(): void {
    this.cursor = 'crosshair';
  }

  deactivate(): void {
    this._isDrawing = false;
    useStore.getState().setIsDrawing(false);
  }
}

// ─── Concrete Shape Tools ─────────────────────────────────────

export class RectangleTool extends BaseShapeTool {
  readonly name: ToolType = 'rectangle';
  readonly nodeType: NodeType = 'rectangle';
}

export class EllipseTool extends BaseShapeTool {
  readonly name: ToolType = 'ellipse';
  readonly nodeType: NodeType = 'ellipse';
}

export class PolygonTool extends BaseShapeTool {
  readonly name: ToolType = 'polygon';
  readonly nodeType: NodeType = 'polygon';
}

export class StarTool extends BaseShapeTool {
  readonly name: ToolType = 'star';
  readonly nodeType: NodeType = 'star';
}

export class LineTool extends BaseShapeTool {
  readonly name: ToolType = 'line';
  readonly nodeType: NodeType = 'line';

  protected override createShapeNode(event: CanvasPointerEvent) {
    let endX = this._currentX;
    let endY = this._currentY;

    // Shift constrains to 45-degree increments
    if (event.shiftKey) {
      const dx = endX - this._startX;
      const dy = endY - this._startY;
      const angle = Math.atan2(dy, dx);
      const snappedAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
      const len = Math.sqrt(dx * dx + dy * dy);
      endX = this._startX + Math.cos(snappedAngle) * len;
      endY = this._startY + Math.sin(snappedAngle) * len;
    }

    const dx = endX - this._startX;
    const dy = endY - this._startY;
    const length = Math.sqrt(dx * dx + dy * dy);

    if (length < MIN_NODE_SIZE) {
      return createNode('line', {
        x: this._startX,
        y: this._startY,
        width: DEFAULT_SHAPE_SIZE.width,
        height: 0,
        rotation: 0,
      });
    }

    const rotation = (Math.atan2(dy, dx) * 180) / Math.PI;

    return createNode('line', {
      x: this._startX,
      y: this._startY,
      width: length,
      height: 0,
      rotation,
    });
  }
}

/**
 * Returns the current draw preview rect for the active shape tool.
 * Used by the rendering layer to show a preview while drawing.
 */
export function getShapePreviewRect(tool: BaseShapeTool): {
  x: number;
  y: number;
  width: number;
  height: number;
} | null {
  if (!(tool as any)._isDrawing) return null;
  const t = tool as any;
  return normalizeRect(t._startX, t._startY, t._currentX, t._currentY);
}
