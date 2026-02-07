/**
 * Core type definitions for the Figma clone.
 * All document model, rendering, and tool types live here.
 */

// ─── Geometry ───────────────────────────────────────────────

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Transform {
  a: number; // scaleX
  b: number; // skewY
  c: number; // skewX
  d: number; // scaleY
  tx: number;
  ty: number;
}

// ─── Color & Paint ──────────────────────────────────────────

export interface Color {
  r: number; // 0-255
  g: number;
  b: number;
  a: number; // 0-1
}

export interface GradientStop {
  color: Color;
  position: number; // 0-1
}

export type FillType = 'solid' | 'linearGradient' | 'radialGradient' | 'image';

export interface Fill {
  type: FillType;
  color: Color;
  opacity: number;
  visible: boolean;
  gradient?: {
    stops: GradientStop[];
    angle: number; // degrees, for linear
  };
  imageUrl?: string;
}

export interface Stroke {
  color: Color;
  width: number;
  opacity: number;
  visible: boolean;
  alignment: 'center' | 'inside' | 'outside';
  cap: 'butt' | 'round' | 'square';
  join: 'miter' | 'round' | 'bevel';
  dashPattern: number[];
}

export interface Shadow {
  color: Color;
  offsetX: number;
  offsetY: number;
  blur: number;
  spread: number;
  visible: boolean;
  type: 'drop' | 'inner';
}

export interface BlurEffect {
  radius: number;
  visible: boolean;
  type: 'layer' | 'background';
}

// ─── Typography ─────────────────────────────────────────────

export type TextAlign = 'left' | 'center' | 'right' | 'justify';
export type TextDecoration = 'none' | 'underline' | 'strikethrough';
export type FontWeight = 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: FontWeight;
  fontStyle: 'normal' | 'italic';
  lineHeight: number; // multiplier
  letterSpacing: number;
  textAlign: TextAlign;
  textDecoration: TextDecoration;
  color: Color;
}

// ─── Path Data ──────────────────────────────────────────────

export type PathCommandType = 'M' | 'L' | 'C' | 'Q' | 'Z';

export interface PathCommand {
  type: PathCommandType;
  points: Point[];
}

// ─── Node Types ─────────────────────────────────────────────

export type NodeType =
  | 'frame'
  | 'group'
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'polygon'
  | 'star'
  | 'path'
  | 'text'
  | 'image'
  | 'boolean';

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'colorDodge'
  | 'colorBurn'
  | 'hardLight'
  | 'softLight'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export type ConstraintType = 'min' | 'max' | 'center' | 'stretch' | 'scale';

export interface Constraints {
  horizontal: ConstraintType;
  vertical: ConstraintType;
}

export interface CornerRadius {
  topLeft: number;
  topRight: number;
  bottomRight: number;
  bottomLeft: number;
  independent: boolean;
}

// ─── Scene Node ─────────────────────────────────────────────

export interface SceneNode {
  id: string;
  type: NodeType;
  name: string;
  parentId: string | null;
  childIds: string[];

  // Transform
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  transform: Transform;

  // Appearance
  opacity: number;
  blendMode: BlendMode;
  visible: boolean;
  locked: boolean;
  fills: Fill[];
  strokes: Stroke[];
  shadows: Shadow[];
  blur: BlurEffect | null;

  // Layout
  constraints: Constraints;
  cornerRadius: CornerRadius;

  // Clipping
  clipContent: boolean;

  // Type-specific
  // Text
  text?: string;
  textStyle?: TextStyle;

  // Path
  pathData?: PathCommand[];
  closed?: boolean;

  // Ellipse
  arcStartAngle?: number;
  arcEndAngle?: number;
  arcInnerRadius?: number;

  // Polygon/Star
  pointCount?: number;
  innerRadius?: number;

  // Image
  imageUrl?: string;
  imageFit?: 'fill' | 'fit' | 'crop' | 'tile';

  // Boolean
  booleanOperation?: 'union' | 'subtract' | 'intersect' | 'exclude';
}

// ─── Document ───────────────────────────────────────────────

export interface Page {
  id: string;
  name: string;
  nodeIds: string[]; // root-level node IDs on this page
  backgroundColor: Color;
}

export interface Document {
  id: string;
  name: string;
  pages: Page[];
  nodes: Record<string, SceneNode>;
}

// ─── Viewport ───────────────────────────────────────────────

export interface Viewport {
  offsetX: number;
  offsetY: number;
  zoom: number;
  minZoom: number;
  maxZoom: number;
}

// ─── Tool Types ─────────────────────────────────────────────

export type ToolType =
  | 'select'
  | 'hand'
  | 'frame'
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'polygon'
  | 'star'
  | 'pen'
  | 'text'
  | 'zoom';

export type CursorType =
  | 'default'
  | 'pointer'
  | 'crosshair'
  | 'grab'
  | 'grabbing'
  | 'move'
  | 'text'
  | 'nwse-resize'
  | 'nesw-resize'
  | 'ns-resize'
  | 'ew-resize'
  | 'zoom-in'
  | 'zoom-out';

// ─── Selection ──────────────────────────────────────────────

export type HandlePosition =
  | 'topLeft'
  | 'topCenter'
  | 'topRight'
  | 'middleLeft'
  | 'middleRight'
  | 'bottomLeft'
  | 'bottomCenter'
  | 'bottomRight'
  | 'rotation';

export interface SelectionBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

// ─── History ────────────────────────────────────────────────

export type CommandType =
  | 'create'
  | 'delete'
  | 'modify'
  | 'reorder'
  | 'group'
  | 'ungroup';

export interface HistoryCommand {
  type: CommandType;
  description: string;
  timestamp: number;
  nodeIds: string[];
  before: Record<string, Partial<SceneNode>>;
  after: Record<string, Partial<SceneNode>>;
}

// ─── Snapping / Guides ──────────────────────────────────────

export interface SnapGuide {
  axis: 'x' | 'y';
  position: number;
  type: 'edge' | 'center' | 'spacing';
  sourceNodeId: string;
  targetNodeId: string;
}

// ─── Events ─────────────────────────────────────────────────

export interface CanvasPointerEvent {
  canvasX: number;
  canvasY: number;
  screenX: number;
  screenY: number;
  button: number;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

// ─── Export ─────────────────────────────────────────────────

export type ExportFormat = 'png' | 'jpg' | 'svg' | 'pdf';

export interface ExportSettings {
  format: ExportFormat;
  scale: number;
  quality: number; // 0-1, for jpg
  backgroundColor: Color | null;
}
