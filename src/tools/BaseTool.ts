import type { ToolType, CursorType, CanvasPointerEvent } from '../core/types';

export interface Tool {
  name: ToolType;
  cursor: CursorType;
  onPointerDown(event: CanvasPointerEvent): void;
  onPointerMove(event: CanvasPointerEvent): void;
  onPointerUp(event: CanvasPointerEvent): void;
  onDoubleClick?(event: CanvasPointerEvent): void;
  onKeyDown?(event: KeyboardEvent): void;
  onKeyUp?(event: KeyboardEvent): void;
  activate?(): void;
  deactivate?(): void;
}
