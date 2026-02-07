import type { Tool } from './BaseTool';
import type { CanvasPointerEvent, CursorType, ToolType } from '../core/types';
import { useStore } from '../store/useStore';
import { createNode } from '../utils/node';
import { DEFAULT_TEXT_SIZE } from '../core/constants';

export class TextTool implements Tool {
  readonly name: ToolType = 'text';
  cursor: CursorType = 'text';

  onPointerDown(event: CanvasPointerEvent): void {
    const store = useStore.getState();

    const node = createNode('text', {
      x: event.canvasX,
      y: event.canvasY,
      width: DEFAULT_TEXT_SIZE.width,
      height: DEFAULT_TEXT_SIZE.height,
    });

    store.addNode(node);
    store.setSelection([node.id]);

    store.pushHistory({
      type: 'create',
      description: 'Create text',
      timestamp: Date.now(),
      nodeIds: [node.id],
      before: {},
      after: { [node.id]: { ...node } },
    });

    store.setActiveTool('select');
  }

  onPointerMove(_event: CanvasPointerEvent): void {
    // no-op
  }

  onPointerUp(_event: CanvasPointerEvent): void {
    // no-op
  }
}
