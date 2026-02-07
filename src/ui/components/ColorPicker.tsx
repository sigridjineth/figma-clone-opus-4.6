import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { Color } from '../../core/types';

// ─── HSV <-> RGB conversion ─────────────────────────────────

interface HSV {
  h: number; // 0-360
  s: number; // 0-1
  v: number; // 0-1
}

function rgbToHsv(r: number, g: number, b: number): HSV {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }

  return { h: h * 360, s, v };
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  h = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;

  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }

  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

function colorToHex(color: Color): string {
  const r = Math.round(color.r).toString(16).padStart(2, '0');
  const g = Math.round(color.g).toString(16).padStart(2, '0');
  const b = Math.round(color.b).toString(16).padStart(2, '0');
  return `${r}${g}${b}`.toUpperCase();
}

// ─── Styles ─────────────────────────────────────────────────

const s = {
  overlay: {
    position: 'fixed' as const,
    inset: 0,
    zIndex: 9998,
  } as React.CSSProperties,
  popover: {
    position: 'absolute' as const,
    zIndex: 9999,
    background: '#2c2c2c',
    borderRadius: '8px',
    padding: '12px',
    boxShadow: '0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.05)',
    width: '224px',
  } as React.CSSProperties,
  svArea: {
    width: '200px',
    height: '200px',
    borderRadius: '4px',
    position: 'relative' as const,
    cursor: 'crosshair',
    marginBottom: '10px',
  } as React.CSSProperties,
  svPointer: {
    width: '12px',
    height: '12px',
    borderRadius: '50%',
    border: '2px solid #fff',
    position: 'absolute' as const,
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none' as const,
    boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
  } as React.CSSProperties,
  sliderTrack: {
    width: '200px',
    height: '12px',
    borderRadius: '6px',
    position: 'relative' as const,
    cursor: 'pointer',
    marginBottom: '8px',
  } as React.CSSProperties,
  sliderThumb: {
    width: '14px',
    height: '14px',
    borderRadius: '50%',
    border: '2px solid #fff',
    position: 'absolute' as const,
    top: '-1px',
    transform: 'translateX(-50%)',
    pointerEvents: 'none' as const,
    boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
  } as React.CSSProperties,
  row: {
    display: 'flex',
    gap: '6px',
    marginTop: '8px',
  } as React.CSSProperties,
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    gap: '2px',
    flex: 1,
  } as React.CSSProperties,
  fieldLabel: {
    fontSize: '9px',
    color: '#6e6e6e',
    textTransform: 'uppercase' as const,
  } as React.CSSProperties,
  input: {
    width: '100%',
    height: '22px',
    background: '#1e1e1e',
    color: '#fff',
    borderRadius: '4px',
    textAlign: 'center' as const,
    fontSize: '11px',
    border: '1px solid transparent',
  } as React.CSSProperties,
  hexInput: {
    width: '100%',
    height: '22px',
    background: '#1e1e1e',
    color: '#fff',
    borderRadius: '4px',
    textAlign: 'center' as const,
    fontSize: '11px',
    border: '1px solid transparent',
    flex: 2,
  } as React.CSSProperties,
};

// ─── ColorPicker component ──────────────────────────────────

interface ColorPickerProps {
  color: Color;
  onChange: (color: Color) => void;
  onClose: () => void;
  anchorRect?: { top: number; left: number };
}

export function ColorPicker({ color, onChange, onClose, anchorRect }: ColorPickerProps) {
  const [hsv, setHsv] = useState<HSV>(() => rgbToHsv(color.r, color.g, color.b));
  const [alpha, setAlpha] = useState(color.a);
  const [hexInput, setHexInput] = useState(colorToHex(color));
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const alphaRef = useRef<HTMLDivElement>(null);

  const emitColor = useCallback(
    (h: HSV, a: number) => {
      const rgb = hsvToRgb(h.h, h.s, h.v);
      onChange({ ...rgb, a });
    },
    [onChange]
  );

  // SV area dragging
  const handleSVPointer = useCallback(
    (e: React.PointerEvent | PointerEvent) => {
      const rect = svRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const newHsv = { ...hsv, s: x, v: 1 - y };
      setHsv(newHsv);
      const rgb = hsvToRgb(newHsv.h, newHsv.s, newHsv.v);
      setHexInput(colorToHex({ ...rgb, a: alpha }));
      emitColor(newHsv, alpha);
    },
    [hsv, alpha, emitColor]
  );

  const handleSVDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      handleSVPointer(e);
      const handleMove = (me: PointerEvent) => handleSVPointer(me);
      const handleUp = () => {
        document.removeEventListener('pointermove', handleMove);
        document.removeEventListener('pointerup', handleUp);
      };
      document.addEventListener('pointermove', handleMove);
      document.addEventListener('pointerup', handleUp);
    },
    [handleSVPointer]
  );

  // Hue slider
  const handleHuePointer = useCallback(
    (e: React.PointerEvent | PointerEvent) => {
      const rect = hueRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const newHsv = { ...hsv, h: x * 360 };
      setHsv(newHsv);
      const rgb = hsvToRgb(newHsv.h, newHsv.s, newHsv.v);
      setHexInput(colorToHex({ ...rgb, a: alpha }));
      emitColor(newHsv, alpha);
    },
    [hsv, alpha, emitColor]
  );

  const handleHueDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      handleHuePointer(e);
      const handleMove = (me: PointerEvent) => handleHuePointer(me);
      const handleUp = () => {
        document.removeEventListener('pointermove', handleMove);
        document.removeEventListener('pointerup', handleUp);
      };
      document.addEventListener('pointermove', handleMove);
      document.addEventListener('pointerup', handleUp);
    },
    [handleHuePointer]
  );

  // Alpha slider
  const handleAlphaPointer = useCallback(
    (e: React.PointerEvent | PointerEvent) => {
      const rect = alphaRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      setAlpha(Math.round(x * 100) / 100);
      emitColor(hsv, Math.round(x * 100) / 100);
    },
    [hsv, emitColor]
  );

  const handleAlphaDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      handleAlphaPointer(e);
      const handleMove = (me: PointerEvent) => handleAlphaPointer(me);
      const handleUp = () => {
        document.removeEventListener('pointermove', handleMove);
        document.removeEventListener('pointerup', handleUp);
      };
      document.addEventListener('pointermove', handleMove);
      document.addEventListener('pointerup', handleUp);
    },
    [handleAlphaPointer]
  );

  // Hex input
  const handleHexCommit = useCallback(() => {
    const hex = hexInput.replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(hex)) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      setHsv(rgbToHsv(r, g, b));
      onChange({ r, g, b, a: alpha });
    }
  }, [hexInput, alpha, onChange]);

  const hueColor = hsvToRgb(hsv.h, 1, 1);
  const currentRgb = hsvToRgb(hsv.h, hsv.s, hsv.v);

  const popoverStyle: React.CSSProperties = {
    ...s.popover,
    top: anchorRect ? anchorRect.top : '50%',
    left: anchorRect ? anchorRect.left : '50%',
  };

  return (
    <>
      <div style={s.overlay} onClick={onClose} />
      <div style={popoverStyle}>
        {/* SV Area */}
        <div
          ref={svRef}
          style={{
            ...s.svArea,
            background: `
              linear-gradient(to top, #000, transparent),
              linear-gradient(to right, #fff, rgb(${hueColor.r},${hueColor.g},${hueColor.b}))
            `,
          }}
          onPointerDown={handleSVDown}
        >
          <div
            style={{
              ...s.svPointer,
              left: `${hsv.s * 100}%`,
              top: `${(1 - hsv.v) * 100}%`,
              background: `rgb(${currentRgb.r},${currentRgb.g},${currentRgb.b})`,
            }}
          />
        </div>

        {/* Hue Slider */}
        <div
          ref={hueRef}
          style={{
            ...s.sliderTrack,
            background: 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)',
          }}
          onPointerDown={handleHueDown}
        >
          <div
            style={{
              ...s.sliderThumb,
              left: `${(hsv.h / 360) * 100}%`,
              background: `rgb(${hueColor.r},${hueColor.g},${hueColor.b})`,
            }}
          />
        </div>

        {/* Alpha Slider */}
        <div
          ref={alphaRef}
          style={{
            ...s.sliderTrack,
            background: `linear-gradient(to right, transparent, rgb(${currentRgb.r},${currentRgb.g},${currentRgb.b}))`,
          }}
          onPointerDown={handleAlphaDown}
        >
          <div
            style={{
              ...s.sliderThumb,
              left: `${alpha * 100}%`,
              background: `rgba(${currentRgb.r},${currentRgb.g},${currentRgb.b},${alpha})`,
            }}
          />
        </div>

        {/* Inputs */}
        <div style={s.row}>
          <div style={{ ...s.fieldGroup, flex: 2 }}>
            <input
              style={s.hexInput}
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              onBlur={handleHexCommit}
              onKeyDown={(e) => e.key === 'Enter' && handleHexCommit()}
            />
            <span style={s.fieldLabel}>HEX</span>
          </div>
          <div style={s.fieldGroup}>
            <input
              style={s.input}
              type="text"
              value={currentRgb.r}
              onChange={(e) => {
                const v = Math.max(0, Math.min(255, parseInt(e.target.value) || 0));
                const newHsv = rgbToHsv(v, currentRgb.g, currentRgb.b);
                setHsv(newHsv);
                setHexInput(colorToHex({ r: v, g: currentRgb.g, b: currentRgb.b, a: alpha }));
                emitColor(newHsv, alpha);
              }}
            />
            <span style={s.fieldLabel}>R</span>
          </div>
          <div style={s.fieldGroup}>
            <input
              style={s.input}
              type="text"
              value={currentRgb.g}
              onChange={(e) => {
                const v = Math.max(0, Math.min(255, parseInt(e.target.value) || 0));
                const newHsv = rgbToHsv(currentRgb.r, v, currentRgb.b);
                setHsv(newHsv);
                setHexInput(colorToHex({ r: currentRgb.r, g: v, b: currentRgb.b, a: alpha }));
                emitColor(newHsv, alpha);
              }}
            />
            <span style={s.fieldLabel}>G</span>
          </div>
          <div style={s.fieldGroup}>
            <input
              style={s.input}
              type="text"
              value={currentRgb.b}
              onChange={(e) => {
                const v = Math.max(0, Math.min(255, parseInt(e.target.value) || 0));
                const newHsv = rgbToHsv(currentRgb.r, currentRgb.g, v);
                setHsv(newHsv);
                setHexInput(colorToHex({ r: currentRgb.r, g: currentRgb.g, b: v, a: alpha }));
                emitColor(newHsv, alpha);
              }}
            />
            <span style={s.fieldLabel}>B</span>
          </div>
        </div>
      </div>
    </>
  );
}
