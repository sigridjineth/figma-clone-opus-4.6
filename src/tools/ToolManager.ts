import type { Tool } from './BaseTool';
import type { ToolType, CanvasPointerEvent, CursorType } from '../core/types';
import { useStore } from '../store/useStore';
import { SelectTool } from './SelectTool';
import { HandTool } from './HandTool';
import { FrameTool } from './FrameTool';
import { RectangleTool, EllipseTool, LineTool, PolygonTool, StarTool } from './ShapeTools';
import { PenTool } from './PenTool';
import { TextTool } from './TextTool';
import { ZoomTool } from './ZoomTool';

class ToolManagerImpl {
  private _tools: Map<ToolType, Tool>;
  private _spaceHeld = false;
  private _toolBeforeSpace: ToolType | null = null;

  constructor() {
    this._tools = new Map<ToolType, Tool>([
      ['select', new SelectTool()],
      ['hand', new HandTool()],
      ['frame', new FrameTool()],
      ['rectangle', new RectangleTool()],
      ['ellipse', new EllipseTool()],
      ['line', new LineTool()],
      ['polygon', new PolygonTool()],
      ['star', new StarTool()],
      ['pen', new PenTool()],
      ['text', new TextTool()],
      ['zoom', new ZoomTool()],
    ]);
  }

  get activeTool(): Tool {
    const toolType = useStore.getState().activeTool;
    return this._tools.get(toolType) ?? this._tools.get('select')!;
  }

  get cursor(): CursorType {
    return this.activeTool.cursor;
  }

  getTool<T extends Tool>(type: ToolType): T {
    return this._tools.get(type) as T;
  }

  setTool(type: ToolType): void {
    const store = useStore.getState();
    const currentType = store.activeTool;
    if (currentType === type) return;

    const current = this._tools.get(currentType);
    const next = this._tools.get(type);

    current?.deactivate?.();
    store.setActiveTool(type);
    next?.activate?.();
  }

  // ─── Event Delegation ─────────────────────────────────────

  handlePointerDown(event: CanvasPointerEvent): void {
    this.activeTool.onPointerDown(event);
  }

  handlePointerMove(event: CanvasPointerEvent): void {
    this.activeTool.onPointerMove(event);
  }

  handlePointerUp(event: CanvasPointerEvent): void {
    this.activeTool.onPointerUp(event);
  }

  handleDoubleClick(event: CanvasPointerEvent): void {
    this.activeTool.onDoubleClick?.(event);
  }

  handleKeyDown(event: KeyboardEvent): void {
    // Space => temporarily switch to hand tool
    if (event.code === 'Space' && !this._spaceHeld && !this._isTyping(event)) {
      this._spaceHeld = true;
      this._toolBeforeSpace = useStore.getState().activeTool;
      this.setTool('hand');
      event.preventDefault();
      return;
    }

    this.activeTool.onKeyDown?.(event);
  }

  handleKeyUp(event: KeyboardEvent): void {
    // Space released => restore previous tool
    if (event.code === 'Space' && this._spaceHeld) {
      this._spaceHeld = false;
      if (this._toolBeforeSpace) {
        this.setTool(this._toolBeforeSpace);
        this._toolBeforeSpace = null;
      }
      return;
    }

    this.activeTool.onKeyUp?.(event);
  }

  private _isTyping(event: KeyboardEvent): boolean {
    const target = event.target as HTMLElement | null;
    if (!target) return false;
    const tag = target.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || target.isContentEditable;
  }
}

/** Singleton ToolManager instance. */
export const toolManager = new ToolManagerImpl();
