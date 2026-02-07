import type { Tool } from './BaseTool';
import type {
  CanvasPointerEvent,
  CursorType,
  ToolType,
  HandlePosition,
  SceneNode,
  Point,
  Rect,
  SnapGuide,
} from '../core/types';
import { useStore } from '../store/useStore';
import {
  pointInRotatedRect,
  pointInRect,
  normalizeRect,
  rectsIntersect,
  distance,
  angleBetweenPoints,
  normalizeAngle,
} from '../utils/math';
import { getNodeRect, getNodeCenter, duplicateNode } from '../utils/node';
import {
  HANDLE_SIZE,
  ROTATION_HANDLE_OFFSET,
  SNAP_THRESHOLD,
  MIN_NODE_SIZE,
} from '../core/constants';

// ─── Types ─────────────────────────────────────────────────────

type InteractionMode = 'none' | 'move' | 'resize' | 'rotate' | 'marquee';

interface DragState {
  mode: InteractionMode;
  startCanvasX: number;
  startCanvasY: number;
  lastCanvasX: number;
  lastCanvasY: number;
  handle: HandlePosition | null;
  /** Snapshot of selected nodes at drag start (for computing deltas). */
  startNodeStates: Record<string, { x: number; y: number; width: number; height: number; rotation: number }>;
  /** For rotation: the initial angle from the selection center. */
  startAngle: number;
  /** For rotation: the initial node rotations. */
  startRotations: Record<string, number>;
  /** Alt+drag duplication: whether nodes have been duplicated already. */
  didDuplicate: boolean;
}

// ─── Handle Hit Testing ────────────────────────────────────────

const HANDLE_POSITIONS: HandlePosition[] = [
  'topLeft',
  'topCenter',
  'topRight',
  'middleLeft',
  'middleRight',
  'bottomLeft',
  'bottomCenter',
  'bottomRight',
  'rotation',
];

function getHandleRect(
  bounds: Rect,
  handle: HandlePosition,
  zoom: number,
): Rect {
  const size = HANDLE_SIZE / zoom;
  const half = size / 2;
  const { x, y, width, height } = bounds;
  const positions: Record<HandlePosition, Point> = {
    topLeft: { x, y },
    topCenter: { x: x + width / 2, y },
    topRight: { x: x + width, y },
    middleLeft: { x, y: y + height / 2 },
    middleRight: { x: x + width, y: y + height / 2 },
    bottomLeft: { x, y: y + height },
    bottomCenter: { x: x + width / 2, y: y + height },
    bottomRight: { x: x + width, y: y + height },
    rotation: { x: x + width / 2, y: y - ROTATION_HANDLE_OFFSET / zoom },
  };
  const pos = positions[handle];
  return { x: pos.x - half, y: pos.y - half, width: size, height: size };
}

function hitTestHandles(
  point: Point,
  bounds: Rect,
  rotation: number,
  zoom: number,
): HandlePosition | null {
  // Check rotation handle first
  for (const handle of HANDLE_POSITIONS) {
    const handleRect = getHandleRect(bounds, handle, zoom);
    if (rotation === 0) {
      if (pointInRect(point, handleRect)) return handle;
    } else {
      if (pointInRotatedRect(point, handleRect, rotation)) return handle;
    }
  }
  return null;
}

function getHandleCursor(handle: HandlePosition): CursorType {
  switch (handle) {
    case 'topLeft':
    case 'bottomRight':
      return 'nwse-resize';
    case 'topRight':
    case 'bottomLeft':
      return 'nesw-resize';
    case 'topCenter':
    case 'bottomCenter':
      return 'ns-resize';
    case 'middleLeft':
    case 'middleRight':
      return 'ew-resize';
    case 'rotation':
      return 'crosshair';
    default:
      return 'default';
  }
}

// ─── Snapping ──────────────────────────────────────────────────

function computeSnapGuides(
  movingIds: Set<string>,
  movingRect: Rect,
  allNodes: SceneNode[],
): { guides: SnapGuide[]; adjustX: number; adjustY: number } {
  const guides: SnapGuide[] = [];
  let adjustX = 0;
  let adjustY = 0;
  let foundX = false;
  let foundY = false;

  const movingEdges = {
    left: movingRect.x,
    right: movingRect.x + movingRect.width,
    centerX: movingRect.x + movingRect.width / 2,
    top: movingRect.y,
    bottom: movingRect.y + movingRect.height,
    centerY: movingRect.y + movingRect.height / 2,
  };

  for (const node of allNodes) {
    if (movingIds.has(node.id)) continue;

    const rect = getNodeRect(node);
    const edges = {
      left: rect.x,
      right: rect.x + rect.width,
      centerX: rect.x + rect.width / 2,
      top: rect.y,
      bottom: rect.y + rect.height,
      centerY: rect.y + rect.height / 2,
    };

    // X-axis snaps
    if (!foundX) {
      const xPairs: [number, number, 'edge' | 'center'][] = [
        [movingEdges.left, edges.left, 'edge'],
        [movingEdges.left, edges.right, 'edge'],
        [movingEdges.right, edges.left, 'edge'],
        [movingEdges.right, edges.right, 'edge'],
        [movingEdges.centerX, edges.centerX, 'center'],
      ];
      for (const [movingVal, targetVal, snapType] of xPairs) {
        const diff = targetVal - movingVal;
        if (Math.abs(diff) <= SNAP_THRESHOLD) {
          adjustX = diff;
          foundX = true;
          guides.push({
            axis: 'x',
            position: targetVal,
            type: snapType,
            sourceNodeId: '',
            targetNodeId: node.id,
          });
          break;
        }
      }
    }

    // Y-axis snaps
    if (!foundY) {
      const yPairs: [number, number, 'edge' | 'center'][] = [
        [movingEdges.top, edges.top, 'edge'],
        [movingEdges.top, edges.bottom, 'edge'],
        [movingEdges.bottom, edges.top, 'edge'],
        [movingEdges.bottom, edges.bottom, 'edge'],
        [movingEdges.centerY, edges.centerY, 'center'],
      ];
      for (const [movingVal, targetVal, snapType] of yPairs) {
        const diff = targetVal - movingVal;
        if (Math.abs(diff) <= SNAP_THRESHOLD) {
          adjustY = diff;
          foundY = true;
          guides.push({
            axis: 'y',
            position: targetVal,
            type: snapType,
            sourceNodeId: '',
            targetNodeId: node.id,
          });
          break;
        }
      }
    }

    if (foundX && foundY) break;
  }

  return { guides, adjustX, adjustY };
}

// ─── SelectTool ───────────────────────────────────────────────

export class SelectTool implements Tool {
  readonly name: ToolType = 'select';
  cursor: CursorType = 'default';

  private _drag: DragState = this._emptyDrag();

  // ─── Pointer Down ─────────────────────────────────────────

  onPointerDown(event: CanvasPointerEvent): void {
    const store = useStore.getState();
    const point: Point = { x: event.canvasX, y: event.canvasY };
    const zoom = store.viewport.zoom;

    // 1. Check handles on current selection
    if (store.selectedNodeIds.length > 0) {
      const selectedNodes = store.getSelectedNodes();
      const bounds = this._getSelectionBounds(selectedNodes);
      if (bounds) {
        const avgRotation = selectedNodes.length === 1 ? selectedNodes[0].rotation : 0;
        const handle = hitTestHandles(point, bounds, avgRotation, zoom);
        if (handle) {
          if (handle === 'rotation') {
            this._startRotation(event, selectedNodes, bounds);
          } else {
            this._startResize(event, handle, selectedNodes, bounds);
          }
          return;
        }
      }
    }

    // 2. Hit test nodes (back-to-front, last in list = topmost)
    const pageNodes = store.getPageNodes();
    let hitNode: SceneNode | null = null;
    for (let i = pageNodes.length - 1; i >= 0; i--) {
      const node = pageNodes[i];
      if (node.locked || !node.visible) continue;
      const rect = getNodeRect(node);
      if (pointInRotatedRect(point, rect, node.rotation)) {
        hitNode = node;
        break;
      }
    }

    if (hitNode) {
      // Alt+click = duplicate then drag
      if (event.altKey) {
        const selected = store.selectedNodeIds.includes(hitNode.id)
          ? store.selectedNodeIds
          : [hitNode.id];
        store.setSelection(selected);
        store.duplicateNodes(selected);
        // Now selectedNodeIds contains the duplicates
        this._startMove(event, true);
        return;
      }

      if (event.shiftKey) {
        store.toggleSelection(hitNode.id);
      } else if (!store.selectedNodeIds.includes(hitNode.id)) {
        store.setSelection([hitNode.id]);
      }
      this._startMove(event, false);
    } else {
      // 3. Click on empty canvas => marquee selection (or deselect)
      if (!event.shiftKey) {
        store.clearSelection();
      }
      this._startMarquee(event);
    }
  }

  // ─── Pointer Move ─────────────────────────────────────────

  onPointerMove(event: CanvasPointerEvent): void {
    const store = useStore.getState();

    switch (this._drag.mode) {
      case 'move':
        this._handleMove(event);
        break;
      case 'resize':
        this._handleResize(event);
        break;
      case 'rotate':
        this._handleRotate(event);
        break;
      case 'marquee':
        this._handleMarquee(event);
        break;
      case 'none':
        this._handleHover(event);
        break;
    }
  }

  // ─── Pointer Up ───────────────────────────────────────────

  onPointerUp(event: CanvasPointerEvent): void {
    const store = useStore.getState();
    const mode = this._drag.mode;

    if (mode === 'marquee') {
      this._finishMarquee(event);
    }

    if (mode === 'move' || mode === 'resize' || mode === 'rotate') {
      this._pushInteractionHistory(mode);
    }

    // Reset state
    store.setIsDragging(false);
    store.setIsResizing(false);
    store.setIsRotating(false);
    store.setDragHandle(null);
    store.setSnapGuides([]);
    this._drag = this._emptyDrag();
    this.cursor = 'default';
  }

  // ─── Double Click ─────────────────────────────────────────

  onDoubleClick(event: CanvasPointerEvent): void {
    const store = useStore.getState();
    const point: Point = { x: event.canvasX, y: event.canvasY };

    // Check if double-clicking a selected frame/group => enter it
    const selectedNodes = store.getSelectedNodes();
    if (selectedNodes.length === 1) {
      const node = selectedNodes[0];
      if ((node.type === 'frame' || node.type === 'group') && node.childIds.length > 0) {
        // Hit test children to select one inside
        for (let i = node.childIds.length - 1; i >= 0; i--) {
          const child = store.getNode(node.childIds[i]);
          if (!child || child.locked || !child.visible) continue;
          const rect = getNodeRect(child);
          // Children positions are relative to the parent
          const absoluteRect = {
            x: rect.x + node.x,
            y: rect.y + node.y,
            width: rect.width,
            height: rect.height,
          };
          if (pointInRotatedRect(point, absoluteRect, child.rotation)) {
            store.setSelection([child.id]);
            return;
          }
        }
      }
      // Double-click text => could enter edit mode (flag for overlay)
      // This is handled by the UI layer
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    // Arrow keys to nudge selected nodes
    const store = useStore.getState();
    if (store.selectedNodeIds.length === 0) return;

    const step = event.shiftKey ? 10 : 1;
    let dx = 0;
    let dy = 0;

    switch (event.key) {
      case 'ArrowLeft': dx = -step; break;
      case 'ArrowRight': dx = step; break;
      case 'ArrowUp': dy = -step; break;
      case 'ArrowDown': dy = step; break;
      default: return;
    }

    event.preventDefault();
    const updates: Record<string, Partial<SceneNode>> = {};
    for (const id of store.selectedNodeIds) {
      const node = store.getNode(id);
      if (node) {
        updates[id] = { x: node.x + dx, y: node.y + dy };
      }
    }
    store.updateNodes(updates);
  }

  activate(): void {
    this.cursor = 'default';
  }

  deactivate(): void {
    const store = useStore.getState();
    store.setIsDragging(false);
    store.setIsResizing(false);
    store.setIsRotating(false);
    store.setSnapGuides([]);
    this._drag = this._emptyDrag();
  }

  // ─── Move ─────────────────────────────────────────────────

  private _startMove(event: CanvasPointerEvent, didDuplicate: boolean): void {
    const store = useStore.getState();
    store.setIsDragging(true);
    this._drag = {
      mode: 'move',
      startCanvasX: event.canvasX,
      startCanvasY: event.canvasY,
      lastCanvasX: event.canvasX,
      lastCanvasY: event.canvasY,
      handle: null,
      startNodeStates: this._snapshotSelection(),
      startAngle: 0,
      startRotations: {},
      didDuplicate,
    };
    this.cursor = 'move';
  }

  private _handleMove(event: CanvasPointerEvent): void {
    const store = useStore.getState();
    const dx = event.canvasX - this._drag.startCanvasX;
    const dy = event.canvasY - this._drag.startCanvasY;

    const updates: Record<string, Partial<SceneNode>> = {};
    const movingIds = new Set(store.selectedNodeIds);

    // Compute where nodes would be
    for (const id of store.selectedNodeIds) {
      const start = this._drag.startNodeStates[id];
      if (start) {
        updates[id] = { x: start.x + dx, y: start.y + dy };
      }
    }

    // Snapping
    if (store.selectedNodeIds.length > 0) {
      const rects = store.selectedNodeIds
        .map((id) => {
          const start = this._drag.startNodeStates[id];
          if (!start) return null;
          return {
            x: start.x + dx,
            y: start.y + dy,
            width: start.width,
            height: start.height,
          };
        })
        .filter(Boolean) as Rect[];

      if (rects.length > 0) {
        const movingBounds = rects.length === 1
          ? rects[0]
          : {
              x: Math.min(...rects.map((r) => r.x)),
              y: Math.min(...rects.map((r) => r.y)),
              width: 0,
              height: 0,
            };
        if (rects.length > 1) {
          movingBounds.width =
            Math.max(...rects.map((r) => r.x + r.width)) - movingBounds.x;
          movingBounds.height =
            Math.max(...rects.map((r) => r.y + r.height)) - movingBounds.y;
        }

        const pageNodes = store.getPageNodes();
        const { guides, adjustX, adjustY } = computeSnapGuides(
          movingIds,
          movingBounds,
          pageNodes,
        );

        store.setSnapGuides(guides);

        // Apply snap adjustment
        for (const id of store.selectedNodeIds) {
          const u = updates[id];
          if (u && u.x !== undefined && u.y !== undefined) {
            u.x += adjustX;
            u.y += adjustY;
          }
        }
      }
    }

    store.updateNodes(updates);
    this._drag.lastCanvasX = event.canvasX;
    this._drag.lastCanvasY = event.canvasY;
  }

  // ─── Resize ───────────────────────────────────────────────

  private _startResize(
    event: CanvasPointerEvent,
    handle: HandlePosition,
    _nodes: SceneNode[],
    _bounds: Rect,
  ): void {
    const store = useStore.getState();
    store.setIsResizing(true);
    store.setDragHandle(handle);
    this._drag = {
      mode: 'resize',
      startCanvasX: event.canvasX,
      startCanvasY: event.canvasY,
      lastCanvasX: event.canvasX,
      lastCanvasY: event.canvasY,
      handle,
      startNodeStates: this._snapshotSelection(),
      startAngle: 0,
      startRotations: {},
      didDuplicate: false,
    };
    this.cursor = getHandleCursor(handle);
  }

  private _handleResize(event: CanvasPointerEvent): void {
    const store = useStore.getState();
    const handle = this._drag.handle;
    if (!handle) return;

    const dx = event.canvasX - this._drag.startCanvasX;
    const dy = event.canvasY - this._drag.startCanvasY;

    const updates: Record<string, Partial<SceneNode>> = {};

    for (const id of store.selectedNodeIds) {
      const start = this._drag.startNodeStates[id];
      if (!start) continue;

      let newX = start.x;
      let newY = start.y;
      let newW = start.width;
      let newH = start.height;

      // Map handle to which edges move
      const affectsLeft = handle === 'topLeft' || handle === 'middleLeft' || handle === 'bottomLeft';
      const affectsRight = handle === 'topRight' || handle === 'middleRight' || handle === 'bottomRight';
      const affectsTop = handle === 'topLeft' || handle === 'topCenter' || handle === 'topRight';
      const affectsBottom = handle === 'bottomLeft' || handle === 'bottomCenter' || handle === 'bottomRight';

      if (affectsLeft) {
        newX = start.x + dx;
        newW = start.width - dx;
      }
      if (affectsRight) {
        newW = start.width + dx;
      }
      if (affectsTop) {
        newY = start.y + dy;
        newH = start.height - dy;
      }
      if (affectsBottom) {
        newH = start.height + dy;
      }

      // Shift = maintain aspect ratio
      if (event.shiftKey && start.width > 0 && start.height > 0) {
        const aspect = start.width / start.height;
        if (Math.abs(dx) > Math.abs(dy)) {
          newH = newW / aspect;
          if (affectsTop) newY = start.y + start.height - newH;
        } else {
          newW = newH * aspect;
          if (affectsLeft) newX = start.x + start.width - newW;
        }
      }

      // Alt = resize from center
      if (event.altKey) {
        const cx = start.x + start.width / 2;
        const cy = start.y + start.height / 2;
        newX = cx - newW / 2;
        newY = cy - newH / 2;
      }

      // Enforce minimum size
      if (newW < MIN_NODE_SIZE) {
        newW = MIN_NODE_SIZE;
        if (affectsLeft) newX = start.x + start.width - MIN_NODE_SIZE;
      }
      if (newH < MIN_NODE_SIZE) {
        newH = MIN_NODE_SIZE;
        if (affectsTop) newY = start.y + start.height - MIN_NODE_SIZE;
      }

      updates[id] = { x: newX, y: newY, width: newW, height: newH };
    }

    store.updateNodes(updates);
  }

  // ─── Rotation ─────────────────────────────────────────────

  private _startRotation(
    event: CanvasPointerEvent,
    nodes: SceneNode[],
    bounds: Rect,
  ): void {
    const store = useStore.getState();
    const center: Point = {
      x: bounds.x + bounds.width / 2,
      y: bounds.y + bounds.height / 2,
    };
    const startAngle = angleBetweenPoints(center, {
      x: event.canvasX,
      y: event.canvasY,
    });

    const startRotations: Record<string, number> = {};
    for (const node of nodes) {
      startRotations[node.id] = node.rotation;
    }

    store.setIsRotating(true);
    store.setDragHandle('rotation');

    this._drag = {
      mode: 'rotate',
      startCanvasX: event.canvasX,
      startCanvasY: event.canvasY,
      lastCanvasX: event.canvasX,
      lastCanvasY: event.canvasY,
      handle: 'rotation',
      startNodeStates: this._snapshotSelection(),
      startAngle,
      startRotations,
      didDuplicate: false,
    };
    this.cursor = 'crosshair';
  }

  private _handleRotate(event: CanvasPointerEvent): void {
    const store = useStore.getState();
    const nodes = store.getSelectedNodes();
    if (nodes.length === 0) return;

    const bounds = this._getSelectionBounds(nodes);
    if (!bounds) return;

    const center: Point = {
      x: bounds.x + bounds.width / 2,
      y: bounds.y + bounds.height / 2,
    };
    let currentAngle = angleBetweenPoints(center, {
      x: event.canvasX,
      y: event.canvasY,
    });
    let deltaAngle = currentAngle - this._drag.startAngle;

    // Shift = snap to 15-degree increments
    if (event.shiftKey) {
      deltaAngle = Math.round(deltaAngle / 15) * 15;
    }

    const updates: Record<string, Partial<SceneNode>> = {};
    for (const id of store.selectedNodeIds) {
      const startRot = this._drag.startRotations[id] ?? 0;
      updates[id] = { rotation: normalizeAngle(startRot + deltaAngle) };
    }
    store.updateNodes(updates);
  }

  // ─── Marquee ──────────────────────────────────────────────

  private _startMarquee(event: CanvasPointerEvent): void {
    this._drag = {
      mode: 'marquee',
      startCanvasX: event.canvasX,
      startCanvasY: event.canvasY,
      lastCanvasX: event.canvasX,
      lastCanvasY: event.canvasY,
      handle: null,
      startNodeStates: {},
      startAngle: 0,
      startRotations: {},
      didDuplicate: false,
    };
    this.cursor = 'crosshair';
  }

  private _handleMarquee(event: CanvasPointerEvent): void {
    this._drag.lastCanvasX = event.canvasX;
    this._drag.lastCanvasY = event.canvasY;
    // The marquee rectangle rendering is handled by the canvas overlay
  }

  private _finishMarquee(event: CanvasPointerEvent): void {
    const store = useStore.getState();
    const marqueeRect = normalizeRect(
      this._drag.startCanvasX,
      this._drag.startCanvasY,
      event.canvasX,
      event.canvasY,
    );

    // If the marquee is too small, treat it as a click (deselect)
    if (marqueeRect.width < 2 && marqueeRect.height < 2) return;

    const pageNodes = store.getPageNodes();
    const hitIds: string[] = [];

    for (const node of pageNodes) {
      if (node.locked || !node.visible) continue;
      const nodeRect = getNodeRect(node);
      if (rectsIntersect(marqueeRect, nodeRect)) {
        hitIds.push(node.id);
      }
    }

    if (event.shiftKey) {
      // Add to existing selection
      const current = new Set(store.selectedNodeIds);
      for (const id of hitIds) {
        if (current.has(id)) {
          current.delete(id);
        } else {
          current.add(id);
        }
      }
      store.setSelection(Array.from(current));
    } else {
      store.setSelection(hitIds);
    }
  }

  // ─── Hover ────────────────────────────────────────────────

  private _handleHover(event: CanvasPointerEvent): void {
    const store = useStore.getState();
    const point: Point = { x: event.canvasX, y: event.canvasY };
    const zoom = store.viewport.zoom;

    // Check handles
    if (store.selectedNodeIds.length > 0) {
      const selectedNodes = store.getSelectedNodes();
      const bounds = this._getSelectionBounds(selectedNodes);
      if (bounds) {
        const avgRotation = selectedNodes.length === 1 ? selectedNodes[0].rotation : 0;
        const handle = hitTestHandles(point, bounds, avgRotation, zoom);
        if (handle) {
          this.cursor = getHandleCursor(handle);
          return;
        }
      }
    }

    // Check node hover
    const pageNodes = store.getPageNodes();
    for (let i = pageNodes.length - 1; i >= 0; i--) {
      const node = pageNodes[i];
      if (node.locked || !node.visible) continue;
      const rect = getNodeRect(node);
      if (pointInRotatedRect(point, rect, node.rotation)) {
        store.setHoveredNode(node.id);
        this.cursor = 'default';
        return;
      }
    }

    store.setHoveredNode(null);
    this.cursor = 'default';
  }

  // ─── Helpers ──────────────────────────────────────────────

  private _snapshotSelection(): DragState['startNodeStates'] {
    const store = useStore.getState();
    const snap: DragState['startNodeStates'] = {};
    for (const id of store.selectedNodeIds) {
      const node = store.getNode(id);
      if (node) {
        snap[id] = {
          x: node.x,
          y: node.y,
          width: node.width,
          height: node.height,
          rotation: node.rotation,
        };
      }
    }
    return snap;
  }

  private _getSelectionBounds(nodes: SceneNode[]): Rect | null {
    if (nodes.length === 0) return null;
    const rects = nodes.map((n) => getNodeRect(n));
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const r of rects) {
      minX = Math.min(minX, r.x);
      minY = Math.min(minY, r.y);
      maxX = Math.max(maxX, r.x + r.width);
      maxY = Math.max(maxY, r.y + r.height);
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  private _pushInteractionHistory(mode: InteractionMode): void {
    const store = useStore.getState();
    const before: Record<string, Partial<SceneNode>> = {};
    const after: Record<string, Partial<SceneNode>> = {};

    for (const id of store.selectedNodeIds) {
      const startState = this._drag.startNodeStates[id];
      const node = store.getNode(id);
      if (!startState || !node) continue;

      before[id] = { ...startState };
      after[id] = {
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
        rotation: node.rotation,
      };
    }

    // Only push history if something actually changed
    const changed = Object.keys(before).some((id) => {
      const b = before[id];
      const a = after[id];
      return b.x !== a.x || b.y !== a.y || b.width !== a.width || b.height !== a.height || b.rotation !== a.rotation;
    });

    if (!changed) return;

    const descriptions: Record<InteractionMode, string> = {
      move: 'Move',
      resize: 'Resize',
      rotate: 'Rotate',
      marquee: '',
      none: '',
    };

    store.pushHistory({
      type: 'modify',
      description: descriptions[mode],
      timestamp: Date.now(),
      nodeIds: store.selectedNodeIds,
      before,
      after,
    });
  }

  /** Returns the current marquee rect in canvas coordinates (used by renderer). */
  getMarqueeRect(): Rect | null {
    if (this._drag.mode !== 'marquee') return null;
    return normalizeRect(
      this._drag.startCanvasX,
      this._drag.startCanvasY,
      this._drag.lastCanvasX,
      this._drag.lastCanvasY,
    );
  }

  private _emptyDrag(): DragState {
    return {
      mode: 'none',
      startCanvasX: 0,
      startCanvasY: 0,
      lastCanvasX: 0,
      lastCanvasY: 0,
      handle: null,
      startNodeStates: {},
      startAngle: 0,
      startRotations: {},
      didDuplicate: false,
    };
  }
}
