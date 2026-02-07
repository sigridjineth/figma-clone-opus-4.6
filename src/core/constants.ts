/**
 * Application-wide constants.
 */
import type { Color, Viewport, CornerRadius, Constraints, Transform, Fill, Stroke } from './types';

// ─── Canvas ─────────────────────────────────────────────────

export const CANVAS_BG_COLOR: Color = { r: 230, g: 230, b: 230, a: 1 };
export const SELECTION_COLOR: Color = { r: 0, g: 102, b: 255, a: 1 };
export const SELECTION_FILL_COLOR: Color = { r: 0, g: 102, b: 255, a: 0.08 };
export const GUIDE_COLOR: Color = { r: 255, g: 0, b: 85, a: 1 };
export const SPACING_GUIDE_COLOR: Color = { r: 255, g: 0, b: 85, a: 0.6 };
export const HANDLE_SIZE = 8;
export const HANDLE_BORDER = 1.5;
export const ROTATION_HANDLE_OFFSET = 20;
export const SNAP_THRESHOLD = 5;
export const GRID_SIZE = 8;
export const MIN_NODE_SIZE = 1;

// ─── Viewport ───────────────────────────────────────────────

export const DEFAULT_VIEWPORT: Viewport = {
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
  minZoom: 0.02,
  maxZoom: 256,
};

export const ZOOM_STEPS = [
  0.02, 0.04, 0.06, 0.08, 0.1, 0.15, 0.2, 0.25, 0.33, 0.5,
  0.67, 0.75, 0.8, 0.9, 1, 1.25, 1.5, 2, 3, 4, 6, 8, 12, 16,
  24, 32, 48, 64, 128, 256,
];

export const ZOOM_SENSITIVITY = 0.002;

// ─── Default Values ─────────────────────────────────────────

export const DEFAULT_FILL: Fill = {
  type: 'solid',
  color: { r: 196, g: 196, b: 196, a: 1 },
  opacity: 1,
  visible: true,
};

export const DEFAULT_STROKE: Stroke = {
  color: { r: 0, g: 0, b: 0, a: 1 },
  width: 1,
  opacity: 1,
  visible: true,
  alignment: 'center',
  cap: 'round',
  join: 'miter',
  dashPattern: [],
};

export const DEFAULT_CORNER_RADIUS: CornerRadius = {
  topLeft: 0,
  topRight: 0,
  bottomRight: 0,
  bottomLeft: 0,
  independent: false,
};

export const DEFAULT_CONSTRAINTS: Constraints = {
  horizontal: 'min',
  vertical: 'min',
};

export const IDENTITY_TRANSFORM: Transform = {
  a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0,
};

// ─── UI ─────────────────────────────────────────────────────

export const TOOLBAR_HEIGHT = 48;
export const LEFT_PANEL_WIDTH = 240;
export const RIGHT_PANEL_WIDTH = 260;
export const PANEL_BG = '#2c2c2c';
export const PANEL_BG_LIGHT = '#383838';
export const PANEL_BORDER = '#1e1e1e';
export const TEXT_PRIMARY = '#ffffff';
export const TEXT_SECONDARY = '#adadad';
export const TEXT_TERTIARY = '#6e6e6e';
export const ACCENT_COLOR = '#0d99ff';
export const ACCENT_HOVER = '#0b85e0';
export const HOVER_BG = '#3c3c3c';
export const INPUT_BG = '#1e1e1e';
export const INPUT_BORDER = '#4a4a4a';
export const SCROLLBAR_BG = '#3c3c3c';
export const SCROLLBAR_THUMB = '#5c5c5c';

// ─── Keyboard Shortcuts ─────────────────────────────────────

export const SHORTCUTS = {
  // Tools
  selectTool: 'v',
  handTool: 'h',
  frameTool: 'f',
  rectangleTool: 'r',
  ellipseTool: 'o',
  lineTool: 'l',
  penTool: 'p',
  textTool: 't',

  // Actions
  undo: 'meta+z',
  redo: 'meta+shift+z',
  copy: 'meta+c',
  paste: 'meta+v',
  cut: 'meta+x',
  duplicate: 'meta+d',
  delete: 'Backspace',
  selectAll: 'meta+a',
  deselect: 'Escape',
  group: 'meta+g',
  ungroup: 'meta+shift+g',
  bringForward: 'meta+]',
  sendBackward: 'meta+[',
  bringToFront: 'meta+alt+]',
  sendToBack: 'meta+alt+[',

  // Zoom
  zoomIn: 'meta+=',
  zoomOut: 'meta+-',
  zoomToFit: 'meta+1',
  zoomTo100: 'meta+0',

  // Toggles
  toggleGrid: "meta+'",
  toggleRulers: 'meta+shift+r',
} as const;

// ─── Default Node Sizes ─────────────────────────────────────

export const DEFAULT_FRAME_SIZE = { width: 360, height: 640 };
export const DEFAULT_SHAPE_SIZE = { width: 100, height: 100 };
export const DEFAULT_TEXT_SIZE = { width: 200, height: 24 };
