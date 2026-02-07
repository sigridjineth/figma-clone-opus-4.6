import type { Tool } from './BaseTool';
import type { CanvasPointerEvent, CursorType, ToolType } from '../core/types';
import { useStore } from '../store/useStore';

export class HandTool implements Tool {
  readonly name: ToolType = 'hand';
  cursor: CursorType = 'grab';

  private _dragging = false;
  private _lastScreenX = 0;
  private _lastScreenY = 0;

  onPointerDown(event: CanvasPointerEvent): void {
    this._dragging = true;
    this._lastScreenX = event.screenX;
    this._lastScreenY = event.screenY;
    this.cursor = 'grabbing';
    useStore.getState().setIsPanning(true);
  }

  onPointerMove(event: CanvasPointerEvent): void {
    if (!this._dragging) return;
    const dx = event.screenX - this._lastScreenX;
    const dy = event.screenY - this._lastScreenY;
    this._lastScreenX = event.screenX;
    this._lastScreenY = event.screenY;
    useStore.getState().panBy(dx, dy);
  }

  onPointerUp(_event: CanvasPointerEvent): void {
    this._dragging = false;
    this.cursor = 'grab';
    useStore.getState().setIsPanning(false);
  }

  activate(): void {
    this.cursor = 'grab';
  }

  deactivate(): void {
    this._dragging = false;
    useStore.getState().setIsPanning(false);
  }
}
