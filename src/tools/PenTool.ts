import type { Tool } from './BaseTool';
import type {
  CanvasPointerEvent,
  CursorType,
  ToolType,
  PathCommand,
  Point,
} from '../core/types';
import { useStore } from '../store/useStore';
import { createNode } from '../utils/node';
import { distance, getBoundingRect } from '../utils/math';

const CLOSE_THRESHOLD = 8;

export class PenTool implements Tool {
  readonly name: ToolType = 'pen';
  cursor: CursorType = 'crosshair';

  private _commands: PathCommand[] = [];
  private _isDrawing = false;
  private _isDragging = false;
  private _dragStart: Point = { x: 0, y: 0 };
  private _currentPoint: Point = { x: 0, y: 0 };
  /** The control handle produced by the current drag (for smooth curves). */
  private _lastControlOut: Point | null = null;

  onPointerDown(event: CanvasPointerEvent): void {
    const pt: Point = { x: event.canvasX, y: event.canvasY };
    this._dragStart = pt;
    this._isDragging = true;

    // First click starts the path
    if (!this._isDrawing) {
      this._isDrawing = true;
      this._commands = [{ type: 'M', points: [pt] }];
      this._lastControlOut = null;
      useStore.getState().setIsDrawing(true);
      return;
    }

    // Click near start point => close path
    if (this._commands.length > 1) {
      const firstPt = this._commands[0].points[0];
      if (distance(pt, firstPt) < CLOSE_THRESHOLD / useStore.getState().viewport.zoom) {
        this._finishPath(true);
        return;
      }
    }
  }

  onPointerMove(event: CanvasPointerEvent): void {
    this._currentPoint = { x: event.canvasX, y: event.canvasY };

    if (!this._isDragging || !this._isDrawing) return;

    // Dragging creates a smooth (cubic bezier) segment.
    // The control handle is the vector from dragStart to current.
    // We'll commit the segment on pointerUp.
  }

  onPointerUp(event: CanvasPointerEvent): void {
    if (!this._isDrawing) return;

    const pt: Point = { x: event.canvasX, y: event.canvasY };
    const dragDist = distance(this._dragStart, pt);
    const zoom = useStore.getState().viewport.zoom;

    if (dragDist < 3 / zoom) {
      // Simple click => LineTo
      if (this._lastControlOut) {
        // Previous segment had a control handle coming in, so add a curve
        const cp1 = this._lastControlOut;
        const cp2 = pt; // coincident handle
        this._commands.push({ type: 'C', points: [cp1, cp2, pt] });
        this._lastControlOut = null;
      } else {
        this._commands.push({ type: 'L', points: [pt] });
      }
    } else {
      // Click+drag => Cubic bezier anchor
      const cp1 = this._lastControlOut ?? this._dragStart;
      const cpOut: Point = { x: pt.x, y: pt.y };
      // Mirror handle for smooth continuation
      const cpIn: Point = {
        x: 2 * this._dragStart.x - pt.x,
        y: 2 * this._dragStart.y - pt.y,
      };

      if (this._commands.length === 1) {
        // First segment from MoveTo => add the curve using the drag handles
        this._commands.push({
          type: 'C',
          points: [this._dragStart, cpIn, this._dragStart],
        });
        // Overwrite: we store control-out for the next segment
        this._lastControlOut = cpOut;
        // Actually this first segment should just record the handle
        this._commands.pop();
        this._lastControlOut = cpOut;
      } else {
        const segStart = this._getLastPoint();
        this._commands.push({
          type: 'C',
          points: [cp1, cpIn, this._dragStart],
        });
        this._lastControlOut = cpOut;
      }
    }

    this._isDragging = false;
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' || event.key === 'Enter') {
      if (this._isDrawing) {
        this._finishPath(false);
      }
    }
  }

  activate(): void {
    this.cursor = 'crosshair';
    this._reset();
  }

  deactivate(): void {
    if (this._isDrawing) {
      this._finishPath(false);
    }
    this._reset();
  }

  private _finishPath(closed: boolean): void {
    if (this._commands.length < 2) {
      this._reset();
      useStore.getState().setIsDrawing(false);
      return;
    }

    if (closed) {
      this._commands.push({ type: 'Z', points: [] });
    }

    // Compute bounding box for the path
    const allPoints = this._commands.flatMap((cmd) => cmd.points);
    if (allPoints.length === 0) {
      this._reset();
      useStore.getState().setIsDrawing(false);
      return;
    }

    const bounds = getBoundingRect(
      allPoints.map((p) => ({ x: p.x, y: p.y, width: 0, height: 0 })),
    );

    // Normalize path points relative to the node origin
    const normalizedCommands: PathCommand[] = this._commands.map((cmd) => ({
      type: cmd.type,
      points: cmd.points.map((p) => ({
        x: p.x - bounds.x,
        y: p.y - bounds.y,
      })),
    }));

    const node = createNode('path', {
      x: bounds.x,
      y: bounds.y,
      width: Math.max(bounds.width, 1),
      height: Math.max(bounds.height, 1),
      pathData: normalizedCommands,
      closed,
      strokes: [
        {
          color: { r: 0, g: 0, b: 0, a: 1 },
          width: 2,
          opacity: 1,
          visible: true,
          alignment: 'center',
          cap: 'round',
          join: 'miter',
          dashPattern: [],
        },
      ],
      fills: closed ? undefined : [],
    });

    const store = useStore.getState();
    store.addNode(node);
    store.setSelection([node.id]);
    store.setIsDrawing(false);

    store.pushHistory({
      type: 'create',
      description: 'Create path',
      timestamp: Date.now(),
      nodeIds: [node.id],
      before: {},
      after: { [node.id]: { ...node } },
    });

    this._reset();
  }

  private _getLastPoint(): Point {
    for (let i = this._commands.length - 1; i >= 0; i--) {
      const cmd = this._commands[i];
      if (cmd.points.length > 0) {
        return cmd.points[cmd.points.length - 1];
      }
    }
    return { x: 0, y: 0 };
  }

  private _reset(): void {
    this._commands = [];
    this._isDrawing = false;
    this._isDragging = false;
    this._lastControlOut = null;
  }
}
