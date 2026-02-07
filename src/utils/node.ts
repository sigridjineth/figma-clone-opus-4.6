/**
 * Node factory and utility functions.
 */
import { v4 as uuidv4 } from 'uuid';
import type { SceneNode, NodeType, Fill, TextStyle, Color } from '../core/types';
import {
  IDENTITY_TRANSFORM,
  DEFAULT_CORNER_RADIUS,
  DEFAULT_CONSTRAINTS,
  DEFAULT_FILL,
} from '../core/constants';

export function createNode(
  type: NodeType,
  overrides: Partial<SceneNode> = {},
): SceneNode {
  const id = uuidv4();
  const base: SceneNode = {
    id,
    type,
    name: getDefaultName(type),
    parentId: null,
    childIds: [],

    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rotation: 0,
    transform: { ...IDENTITY_TRANSFORM },

    opacity: 1,
    blendMode: 'normal',
    visible: true,
    locked: false,
    fills: type === 'line' ? [] : [{ ...DEFAULT_FILL }],
    strokes: [],
    shadows: [],
    blur: null,

    constraints: { ...DEFAULT_CONSTRAINTS },
    cornerRadius: { ...DEFAULT_CORNER_RADIUS },
    clipContent: type === 'frame',
  };

  if (type === 'text') {
    base.text = 'Text';
    base.textStyle = getDefaultTextStyle();
    base.fills = [{ ...DEFAULT_FILL, color: { r: 0, g: 0, b: 0, a: 1 } }];
  }

  if (type === 'line') {
    base.height = 0;
    base.strokes = [{
      color: { r: 0, g: 0, b: 0, a: 1 },
      width: 2,
      opacity: 1,
      visible: true,
      alignment: 'center',
      cap: 'round',
      join: 'miter',
      dashPattern: [],
    }];
  }

  if (type === 'frame') {
    base.fills = [{
      ...DEFAULT_FILL,
      color: { r: 255, g: 255, b: 255, a: 1 },
    }];
  }

  if (type === 'polygon') {
    base.pointCount = 3;
  }

  if (type === 'star') {
    base.pointCount = 5;
    base.innerRadius = 0.38;
  }

  if (type === 'ellipse') {
    base.arcStartAngle = 0;
    base.arcEndAngle = 360;
    base.arcInnerRadius = 0;
  }

  return { ...base, ...overrides, id };
}

function getDefaultName(type: NodeType): string {
  const names: Record<NodeType, string> = {
    frame: 'Frame',
    group: 'Group',
    rectangle: 'Rectangle',
    ellipse: 'Ellipse',
    line: 'Line',
    polygon: 'Polygon',
    star: 'Star',
    path: 'Path',
    text: 'Text',
    image: 'Image',
    boolean: 'Boolean',
  };
  return names[type];
}

function getDefaultTextStyle(): TextStyle {
  return {
    fontFamily: 'Inter',
    fontSize: 16,
    fontWeight: 400,
    fontStyle: 'normal',
    lineHeight: 1.4,
    letterSpacing: 0,
    textAlign: 'left',
    textDecoration: 'none',
    color: { r: 0, g: 0, b: 0, a: 1 },
  };
}

export function duplicateNode(node: SceneNode, offset = 10): SceneNode {
  return createNode(node.type, {
    ...node,
    id: undefined as unknown as string,
    name: `${node.name} copy`,
    x: node.x + offset,
    y: node.y + offset,
    childIds: [],
    parentId: node.parentId,
  });
}

export function getNodeRect(node: SceneNode) {
  return {
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
  };
}

export function getNodeCenter(node: SceneNode) {
  return {
    x: node.x + node.width / 2,
    y: node.y + node.height / 2,
  };
}
