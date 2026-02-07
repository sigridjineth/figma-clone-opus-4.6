import type { Tool } from './BaseTool';
import type { CanvasPointerEvent, CursorType, ToolType } from '../core/types';
import { useStore } from '../store/useStore';

const ZOOM_FACTOR_IN = 1.5;
const ZOOM_FACTOR_OUT = 1 / ZOOM_FACTOR_IN;

export class ZoomTool implements Tool {
  readonly name: ToolType = 'zoom';
  cursor: CursorType = 'zoom-in';

  onPointerDown(event: CanvasPointerEvent): void {
    const store = useStore.getState();
    const factor = event.altKey ? ZOOM_FACTOR_OUT : ZOOM_FACTOR_IN;
    const newZoom = store.viewport.zoom * factor;
    store.zoomAtPoint(newZoom, event.screenX, event.screenY);
  }

  onPointerMove(event: CanvasPointerEvent): void {
    this.cursor = event.altKey ? 'zoom-out' : 'zoom-in';
  }

  onPointerUp(_event: CanvasPointerEvent): void {
    // no-op
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.altKey) this.cursor = 'zoom-out';
  }

  onKeyUp(_event: KeyboardEvent): void {
    this.cursor = 'zoom-in';
  }

  activate(): void {
    this.cursor = 'zoom-in';
  }
}
