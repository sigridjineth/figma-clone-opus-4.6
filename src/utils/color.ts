/**
 * Color conversion utilities.
 */
import type { Color } from '../core/types';

export function colorToCSS(color: Color, opacity = 1): string {
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a * opacity})`;
}

export function colorToFloat4(color: Color): Float32Array {
  return new Float32Array([color.r / 255, color.g / 255, color.b / 255, color.a]);
}

export function cssToColor(css: string): Color {
  const match = css.match(/^#([0-9a-f]{6,8})$/i);
  if (match) {
    const hex = match[1];
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
    };
  }
  return { r: 0, g: 0, b: 0, a: 1 };
}

export function colorToHex(color: Color): string {
  const r = Math.round(color.r).toString(16).padStart(2, '0');
  const g = Math.round(color.g).toString(16).padStart(2, '0');
  const b = Math.round(color.b).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`.toUpperCase();
}

export function randomColor(): Color {
  return {
    r: Math.floor(Math.random() * 256),
    g: Math.floor(Math.random() * 256),
    b: Math.floor(Math.random() * 256),
    a: 1,
  };
}

export function blendColors(bg: Color, fg: Color): Color {
  const a = fg.a;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1,
  };
}
