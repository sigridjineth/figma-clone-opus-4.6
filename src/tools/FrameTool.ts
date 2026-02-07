import type { Tool } from './BaseTool';
import type { CanvasPointerEvent, CursorType, ToolType } from '../core/types';
import { useStore } from '../store/useStore';
import { createNode } from '../utils/node';
import { normalizeRect } from '../utils/math';
import { MIN_NODE_SIZE, DEFAULT_FRAME_SIZE } from '../core/constants';

export class FrameTool implements Tool {
  readonly name: ToolType = 'frame';
  cursor: CursorType = 'crosshair';

  private _isDrawing = false;
  private _startX = 0;
  private _startY = 0;
  private _currentX = 0;
  private _currentY = 0;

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

    let rect = normalizeRect(
      this._startX,
      this._startY,
      this._currentX,
      this._currentY,
    );

    // Click without drag => create default-sized frame
    if (rect.width < MIN_NODE_SIZE && rect.height < MIN_NODE_SIZE) {
      rect = {
        x: this._startX,
        y: this._startY,
        width: DEFAULT_FRAME_SIZE.width,
        height: DEFAULT_FRAME_SIZE.height,
      };
    }

    // Shift = constrain to square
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

    const node = createNode('frame', {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    });

    store.addNode(node);
    store.setSelection([node.id]);

    store.pushHistory({
      type: 'create',
      description: 'Create frame',
      timestamp: Date.now(),
      nodeIds: [node.id],
      before: {},
      after: { [node.id]: { ...node } },
    });

    store.setActiveTool('select');
  }

  activate(): void {
    this.cursor = 'crosshair';
  }

  deactivate(): void {
    this._isDrawing = false;
    useStore.getState().setIsDrawing(false);
  }
}
