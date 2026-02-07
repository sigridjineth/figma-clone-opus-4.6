/**
 * Central application state management using Zustand + Immer.
 * This is the single source of truth for the entire application.
 */
import { create } from 'zustand';
import { produce } from 'immer';
import type {
  SceneNode,
  Document,
  Page,
  Viewport,
  ToolType,
  HistoryCommand,
  Color,
  HandlePosition,
  SnapGuide,
} from '../core/types';
import { DEFAULT_VIEWPORT } from '../core/constants';
import { createNode, duplicateNode } from '../utils/node';
import { v4 as uuidv4 } from 'uuid';
import { getBoundingRect } from '../utils/math';
import { getNodeRect } from '../utils/node';

// ─── State Interface ────────────────────────────────────────

interface AppState {
  // Document
  document: Document;
  currentPageId: string;

  // Viewport
  viewport: Viewport;

  // Tool
  activeTool: ToolType;
  previousTool: ToolType;

  // Selection
  selectedNodeIds: string[];
  hoveredNodeId: string | null;
  dragHandle: HandlePosition | null;

  // Interaction
  isDragging: boolean;
  isResizing: boolean;
  isRotating: boolean;
  isPanning: boolean;
  isDrawing: boolean;

  // Snap guides (displayed during drag)
  snapGuides: SnapGuide[];

  // History
  history: HistoryCommand[];
  historyIndex: number;
  maxHistory: number;

  // UI state
  showGrid: boolean;
  showRulers: boolean;
  showPixelGrid: boolean;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;

  // CanvasKit ready flag
  canvasKitReady: boolean;
}

// ─── Actions Interface ──────────────────────────────────────

interface AppActions {
  // Document
  setDocumentName: (name: string) => void;

  // Pages
  addPage: (name?: string) => void;
  removePage: (id: string) => void;
  setCurrentPage: (id: string) => void;
  renamePage: (id: string, name: string) => void;

  // Nodes
  addNode: (node: SceneNode) => void;
  updateNode: (id: string, updates: Partial<SceneNode>) => void;
  updateNodes: (updates: Record<string, Partial<SceneNode>>) => void;
  removeNode: (id: string) => void;
  removeNodes: (ids: string[]) => void;
  duplicateNodes: (ids: string[]) => void;

  // Node ordering
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;

  // Grouping
  groupNodes: (ids: string[]) => void;
  ungroupNodes: (groupId: string) => void;

  // Selection
  setSelection: (ids: string[]) => void;
  addToSelection: (id: string) => void;
  removeFromSelection: (id: string) => void;
  toggleSelection: (id: string) => void;
  clearSelection: () => void;
  selectAll: () => void;
  setHoveredNode: (id: string | null) => void;

  // Viewport
  setViewport: (viewport: Partial<Viewport>) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  zoomToFit: () => void;
  zoomTo100: () => void;
  panBy: (dx: number, dy: number) => void;
  zoomAtPoint: (zoom: number, screenX: number, screenY: number) => void;

  // Tools
  setActiveTool: (tool: ToolType) => void;
  revertTool: () => void;

  // Interaction state
  setIsDragging: (v: boolean) => void;
  setIsResizing: (v: boolean) => void;
  setIsRotating: (v: boolean) => void;
  setIsPanning: (v: boolean) => void;
  setIsDrawing: (v: boolean) => void;
  setDragHandle: (h: HandlePosition | null) => void;
  setSnapGuides: (guides: SnapGuide[]) => void;

  // History
  pushHistory: (command: HistoryCommand) => void;
  undo: () => void;
  redo: () => void;

  // UI toggles
  toggleGrid: () => void;
  toggleRulers: () => void;
  togglePixelGrid: () => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;

  // CanvasKit
  setCanvasKitReady: (ready: boolean) => void;

  // Coordinate transform helpers
  screenToCanvas: (sx: number, sy: number) => { x: number; y: number };
  canvasToScreen: (cx: number, cy: number) => { x: number; y: number };

  // Getters
  getNode: (id: string) => SceneNode | undefined;
  getSelectedNodes: () => SceneNode[];
  getCurrentPage: () => Page;
  getPageNodes: () => SceneNode[];
  getChildren: (id: string) => SceneNode[];
}

// ─── Initial State ──────────────────────────────────────────

const initialPageId = uuidv4();

const initialState: AppState = {
  document: {
    id: uuidv4(),
    name: 'Untitled',
    pages: [
      {
        id: initialPageId,
        name: 'Page 1',
        nodeIds: [],
        backgroundColor: { r: 230, g: 230, b: 230, a: 1 },
      },
    ],
    nodes: {},
  },
  currentPageId: initialPageId,
  viewport: { ...DEFAULT_VIEWPORT },
  activeTool: 'select',
  previousTool: 'select',
  selectedNodeIds: [],
  hoveredNodeId: null,
  dragHandle: null,
  isDragging: false,
  isResizing: false,
  isRotating: false,
  isPanning: false,
  isDrawing: false,
  snapGuides: [],
  history: [],
  historyIndex: -1,
  maxHistory: 100,
  showGrid: false,
  showRulers: true,
  showPixelGrid: false,
  leftPanelOpen: true,
  rightPanelOpen: true,
  canvasKitReady: false,
};

// ─── Store ──────────────────────────────────────────────────

export const useStore = create<AppState & AppActions>((set, get) => ({
  ...initialState,

  // ─── Document ───────────────────────────────────────────

  setDocumentName: (name) =>
    set(produce((s: AppState) => { s.document.name = name; })),

  // ─── Pages ──────────────────────────────────────────────

  addPage: (name) =>
    set(produce((s: AppState) => {
      const page: Page = {
        id: uuidv4(),
        name: name || `Page ${s.document.pages.length + 1}`,
        nodeIds: [],
        backgroundColor: { r: 230, g: 230, b: 230, a: 1 },
      };
      s.document.pages.push(page);
      s.currentPageId = page.id;
      s.selectedNodeIds = [];
    })),

  removePage: (id) =>
    set(produce((s: AppState) => {
      if (s.document.pages.length <= 1) return;
      const idx = s.document.pages.findIndex((p) => p.id === id);
      if (idx === -1) return;
      // Remove all nodes from this page
      const page = s.document.pages[idx];
      for (const nodeId of page.nodeIds) {
        deleteNodeRecursive(s, nodeId);
      }
      s.document.pages.splice(idx, 1);
      if (s.currentPageId === id) {
        s.currentPageId = s.document.pages[0].id;
      }
      s.selectedNodeIds = [];
    })),

  setCurrentPage: (id) =>
    set(produce((s: AppState) => {
      s.currentPageId = id;
      s.selectedNodeIds = [];
      s.hoveredNodeId = null;
    })),

  renamePage: (id, name) =>
    set(produce((s: AppState) => {
      const page = s.document.pages.find((p) => p.id === id);
      if (page) page.name = name;
    })),

  // ─── Nodes ──────────────────────────────────────────────

  addNode: (node) =>
    set(produce((s: AppState) => {
      s.document.nodes[node.id] = node;
      if (!node.parentId) {
        const page = s.document.pages.find((p) => p.id === s.currentPageId);
        if (page) page.nodeIds.push(node.id);
      } else {
        const parent = s.document.nodes[node.parentId];
        if (parent) parent.childIds.push(node.id);
      }
    })),

  updateNode: (id, updates) =>
    set(produce((s: AppState) => {
      const node = s.document.nodes[id];
      if (node) Object.assign(node, updates);
    })),

  updateNodes: (updates) =>
    set(produce((s: AppState) => {
      for (const [id, u] of Object.entries(updates)) {
        const node = s.document.nodes[id];
        if (node) Object.assign(node, u);
      }
    })),

  removeNode: (id) =>
    set(produce((s: AppState) => {
      deleteNodeRecursive(s, id);
      s.selectedNodeIds = s.selectedNodeIds.filter((sid) => sid !== id);
    })),

  removeNodes: (ids) =>
    set(produce((s: AppState) => {
      for (const id of ids) deleteNodeRecursive(s, id);
      s.selectedNodeIds = s.selectedNodeIds.filter((sid) => !ids.includes(sid));
    })),

  duplicateNodes: (ids) =>
    set(produce((s: AppState) => {
      const newIds: string[] = [];
      for (const id of ids) {
        const node = s.document.nodes[id];
        if (!node) continue;
        const dup = duplicateNode(node);
        s.document.nodes[dup.id] = dup;
        if (!dup.parentId) {
          const page = s.document.pages.find((p) => p.id === s.currentPageId);
          if (page) page.nodeIds.push(dup.id);
        } else {
          const parent = s.document.nodes[dup.parentId];
          if (parent) parent.childIds.push(dup.id);
        }
        newIds.push(dup.id);
      }
      s.selectedNodeIds = newIds;
    })),

  // ─── Node Ordering ─────────────────────────────────────

  bringForward: (id) =>
    set(produce((s: AppState) => {
      const list = getParentChildList(s, id);
      if (!list) return;
      const idx = list.indexOf(id);
      if (idx < list.length - 1) {
        [list[idx], list[idx + 1]] = [list[idx + 1], list[idx]];
      }
    })),

  sendBackward: (id) =>
    set(produce((s: AppState) => {
      const list = getParentChildList(s, id);
      if (!list) return;
      const idx = list.indexOf(id);
      if (idx > 0) {
        [list[idx], list[idx - 1]] = [list[idx - 1], list[idx]];
      }
    })),

  bringToFront: (id) =>
    set(produce((s: AppState) => {
      const list = getParentChildList(s, id);
      if (!list) return;
      const idx = list.indexOf(id);
      if (idx < list.length - 1) {
        list.splice(idx, 1);
        list.push(id);
      }
    })),

  sendToBack: (id) =>
    set(produce((s: AppState) => {
      const list = getParentChildList(s, id);
      if (!list) return;
      const idx = list.indexOf(id);
      if (idx > 0) {
        list.splice(idx, 1);
        list.unshift(id);
      }
    })),

  // ─── Grouping ───────────────────────────────────────────

  groupNodes: (ids) =>
    set(produce((s: AppState) => {
      if (ids.length < 2) return;
      const nodes = ids.map((id) => s.document.nodes[id]).filter(Boolean);
      if (nodes.length < 2) return;

      const rects = nodes.map((n) => getNodeRect(n));
      const bounds = getBoundingRect(rects);

      const group = createNode('group', {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        parentId: nodes[0].parentId,
        childIds: ids,
      });

      // Remove from current parent
      for (const node of nodes) {
        const parentList = getParentChildList(s, node.id);
        if (parentList) {
          const idx = parentList.indexOf(node.id);
          if (idx !== -1) parentList.splice(idx, 1);
        }
        node.parentId = group.id;
        // Adjust positions relative to group
        node.x -= bounds.x;
        node.y -= bounds.y;
      }

      s.document.nodes[group.id] = group;
      // Add group to page
      const page = s.document.pages.find((p) => p.id === s.currentPageId);
      if (page) page.nodeIds.push(group.id);

      s.selectedNodeIds = [group.id];
    })),

  ungroupNodes: (groupId) =>
    set(produce((s: AppState) => {
      const group = s.document.nodes[groupId];
      if (!group || group.type !== 'group') return;

      const parentList = getParentChildList(s, groupId);
      if (!parentList) return;
      const groupIdx = parentList.indexOf(groupId);

      // Move children out
      for (const childId of group.childIds) {
        const child = s.document.nodes[childId];
        if (!child) continue;
        child.parentId = group.parentId;
        child.x += group.x;
        child.y += group.y;
        parentList.splice(groupIdx, 0, childId);
      }

      // Remove group
      parentList.splice(parentList.indexOf(groupId), 1);
      delete s.document.nodes[groupId];
      s.selectedNodeIds = [...group.childIds];
    })),

  // ─── Selection ──────────────────────────────────────────

  setSelection: (ids) =>
    set({ selectedNodeIds: ids, hoveredNodeId: null }),

  addToSelection: (id) =>
    set((s) => ({
      selectedNodeIds: s.selectedNodeIds.includes(id)
        ? s.selectedNodeIds
        : [...s.selectedNodeIds, id],
    })),

  removeFromSelection: (id) =>
    set((s) => ({
      selectedNodeIds: s.selectedNodeIds.filter((sid) => sid !== id),
    })),

  toggleSelection: (id) =>
    set((s) => ({
      selectedNodeIds: s.selectedNodeIds.includes(id)
        ? s.selectedNodeIds.filter((sid) => sid !== id)
        : [...s.selectedNodeIds, id],
    })),

  clearSelection: () => set({ selectedNodeIds: [] }),

  selectAll: () =>
    set((s) => {
      const page = s.document.pages.find((p) => p.id === s.currentPageId);
      return { selectedNodeIds: page ? [...page.nodeIds] : [] };
    }),

  setHoveredNode: (id) => set({ hoveredNodeId: id }),

  // ─── Viewport ───────────────────────────────────────────

  setViewport: (v) =>
    set((s) => ({ viewport: { ...s.viewport, ...v } })),

  zoomIn: () =>
    set((s) => {
      const zoom = Math.min(s.viewport.zoom * 1.25, s.viewport.maxZoom);
      return { viewport: { ...s.viewport, zoom } };
    }),

  zoomOut: () =>
    set((s) => {
      const zoom = Math.max(s.viewport.zoom / 1.25, s.viewport.minZoom);
      return { viewport: { ...s.viewport, zoom } };
    }),

  zoomTo100: () =>
    set((s) => ({ viewport: { ...s.viewport, zoom: 1 } })),

  zoomToFit: () => {
    const s = get();
    const page = s.document.pages.find((p) => p.id === s.currentPageId);
    if (!page || page.nodeIds.length === 0) {
      set({ viewport: { ...s.viewport, zoom: 1, offsetX: 0, offsetY: 0 } });
      return;
    }
    const nodes = page.nodeIds.map((id) => s.document.nodes[id]).filter(Boolean);
    const rects = nodes.map((n) => getNodeRect(n));
    const bounds = getBoundingRect(rects);

    // Assume canvas is full viewport minus panels
    const canvasWidth = window.innerWidth - 500; // rough
    const canvasHeight = window.innerHeight - 48;
    const padding = 64;

    const scaleX = (canvasWidth - padding * 2) / bounds.width;
    const scaleY = (canvasHeight - padding * 2) / bounds.height;
    const zoom = Math.min(scaleX, scaleY, 1);

    const offsetX = -(bounds.x + bounds.width / 2) * zoom + canvasWidth / 2;
    const offsetY = -(bounds.y + bounds.height / 2) * zoom + canvasHeight / 2;

    set({ viewport: { ...s.viewport, zoom, offsetX, offsetY } });
  },

  panBy: (dx, dy) =>
    set((s) => ({
      viewport: {
        ...s.viewport,
        offsetX: s.viewport.offsetX + dx,
        offsetY: s.viewport.offsetY + dy,
      },
    })),

  zoomAtPoint: (newZoom, screenX, screenY) =>
    set((s) => {
      const { zoom, offsetX, offsetY } = s.viewport;
      const clampedZoom = Math.max(s.viewport.minZoom, Math.min(s.viewport.maxZoom, newZoom));
      const factor = clampedZoom / zoom;
      return {
        viewport: {
          ...s.viewport,
          zoom: clampedZoom,
          offsetX: screenX - (screenX - offsetX) * factor,
          offsetY: screenY - (screenY - offsetY) * factor,
        },
      };
    }),

  // ─── Tools ──────────────────────────────────────────────

  setActiveTool: (tool) =>
    set((s) => ({
      activeTool: tool,
      previousTool: s.activeTool,
    })),

  revertTool: () =>
    set((s) => ({
      activeTool: s.previousTool,
      previousTool: s.activeTool,
    })),

  // ─── Interaction State ──────────────────────────────────

  setIsDragging: (v) => set({ isDragging: v }),
  setIsResizing: (v) => set({ isResizing: v }),
  setIsRotating: (v) => set({ isRotating: v }),
  setIsPanning: (v) => set({ isPanning: v }),
  setIsDrawing: (v) => set({ isDrawing: v }),
  setDragHandle: (h) => set({ dragHandle: h }),
  setSnapGuides: (guides) => set({ snapGuides: guides }),

  // ─── History ────────────────────────────────────────────

  pushHistory: (command) =>
    set(produce((s: AppState) => {
      // Trim future history
      s.history = s.history.slice(0, s.historyIndex + 1);
      s.history.push(command);
      if (s.history.length > s.maxHistory) {
        s.history.shift();
      }
      s.historyIndex = s.history.length - 1;
    })),

  undo: () =>
    set(produce((s: AppState) => {
      if (s.historyIndex < 0) return;
      const cmd = s.history[s.historyIndex];
      // Apply "before" state
      for (const [id, props] of Object.entries(cmd.before)) {
        if (cmd.type === 'create') {
          deleteNodeRecursive(s, id);
        } else if (cmd.type === 'delete') {
          // Re-add the node
          if (props) s.document.nodes[id] = props as SceneNode;
        } else {
          const node = s.document.nodes[id];
          if (node) Object.assign(node, props);
        }
      }
      s.historyIndex--;
    })),

  redo: () =>
    set(produce((s: AppState) => {
      if (s.historyIndex >= s.history.length - 1) return;
      s.historyIndex++;
      const cmd = s.history[s.historyIndex];
      // Apply "after" state
      for (const [id, props] of Object.entries(cmd.after)) {
        if (cmd.type === 'create') {
          if (props) s.document.nodes[id] = props as SceneNode;
        } else if (cmd.type === 'delete') {
          deleteNodeRecursive(s, id);
        } else {
          const node = s.document.nodes[id];
          if (node) Object.assign(node, props);
        }
      }
    })),

  // ─── UI Toggles ─────────────────────────────────────────

  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleRulers: () => set((s) => ({ showRulers: !s.showRulers })),
  togglePixelGrid: () => set((s) => ({ showPixelGrid: !s.showPixelGrid })),
  toggleLeftPanel: () => set((s) => ({ leftPanelOpen: !s.leftPanelOpen })),
  toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),

  // ─── CanvasKit ──────────────────────────────────────────

  setCanvasKitReady: (ready) => set({ canvasKitReady: ready }),

  // ─── Coordinate Transforms ─────────────────────────────

  screenToCanvas: (sx, sy) => {
    const { zoom, offsetX, offsetY } = get().viewport;
    return {
      x: (sx - offsetX) / zoom,
      y: (sy - offsetY) / zoom,
    };
  },

  canvasToScreen: (cx, cy) => {
    const { zoom, offsetX, offsetY } = get().viewport;
    return {
      x: cx * zoom + offsetX,
      y: cy * zoom + offsetY,
    };
  },

  // ─── Getters ────────────────────────────────────────────

  getNode: (id) => get().document.nodes[id],

  getSelectedNodes: () => {
    const s = get();
    return s.selectedNodeIds
      .map((id) => s.document.nodes[id])
      .filter(Boolean);
  },

  getCurrentPage: () => {
    const s = get();
    return s.document.pages.find((p) => p.id === s.currentPageId)!;
  },

  getPageNodes: () => {
    const s = get();
    const page = s.document.pages.find((p) => p.id === s.currentPageId);
    if (!page) return [];
    return page.nodeIds.map((id) => s.document.nodes[id]).filter(Boolean);
  },

  getChildren: (id) => {
    const s = get();
    const node = s.document.nodes[id];
    if (!node) return [];
    return node.childIds.map((cid) => s.document.nodes[cid]).filter(Boolean);
  },
}));

// ─── Helpers ────────────────────────────────────────────────

function deleteNodeRecursive(s: AppState, id: string): void {
  const node = s.document.nodes[id];
  if (!node) return;

  // Recursively delete children
  for (const childId of [...node.childIds]) {
    deleteNodeRecursive(s, childId);
  }

  // Remove from parent
  if (node.parentId) {
    const parent = s.document.nodes[node.parentId];
    if (parent) {
      parent.childIds = parent.childIds.filter((cid) => cid !== id);
    }
  } else {
    // Remove from page
    for (const page of s.document.pages) {
      page.nodeIds = page.nodeIds.filter((nid) => nid !== id);
    }
  }

  delete s.document.nodes[id];
}

function getParentChildList(s: AppState, nodeId: string): string[] | null {
  const node = s.document.nodes[nodeId];
  if (!node) return null;

  if (node.parentId) {
    const parent = s.document.nodes[node.parentId];
    return parent ? parent.childIds : null;
  }

  const page = s.document.pages.find((p) => p.id === s.currentPageId);
  return page ? page.nodeIds : null;
}

// Re-export for convenience
export type { AppState, AppActions };
