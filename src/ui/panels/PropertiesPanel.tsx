import React, { useState, useCallback } from 'react';
import { useStore } from '../../store/useStore';
import { InputField } from '../components/InputField';
import { ColorPicker } from '../components/ColorPicker';
import type { Color, Fill, Stroke, Shadow, BlendMode, SceneNode, TextAlign } from '../../core/types';
import { colorToHex } from '../../utils/color';
import { DEFAULT_FILL, DEFAULT_STROKE } from '../../core/constants';

// ─── Styles ─────────────────────────────────────────────────

const s = {
  panel: {
    display: 'flex',
    flexDirection: 'column' as const,
    height: '100%',
    background: '#2c2c2c',
    borderLeft: '1px solid #1e1e1e',
    overflow: 'hidden',
  } as React.CSSProperties,
  scrollArea: {
    flex: 1,
    overflowY: 'auto' as const,
    overflowX: 'hidden' as const,
  } as React.CSSProperties,
  header: {
    display: 'flex',
    alignItems: 'center',
    height: '36px',
    padding: '0 12px',
    borderBottom: '1px solid #1e1e1e',
    fontSize: '12px',
    fontWeight: 600,
    color: '#ffffff',
    flexShrink: 0,
  } as React.CSSProperties,
  section: {
    padding: '10px 12px',
    borderBottom: '1px solid #1e1e1e',
  } as React.CSSProperties,
  sectionTitle: {
    fontSize: '10px',
    fontWeight: 600,
    color: '#6e6e6e',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
    marginBottom: '8px',
  } as React.CSSProperties,
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '6px',
  } as React.CSSProperties,
  alignRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
  } as React.CSSProperties,
  alignBtn: {
    width: '28px',
    height: '28px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '4px',
    color: '#adadad',
    cursor: 'pointer',
    transition: 'background 0.1s, color 0.1s',
  } as React.CSSProperties,
  colorSwatch: {
    width: '20px',
    height: '20px',
    borderRadius: '4px',
    border: '1px solid #4a4a4a',
    cursor: 'pointer',
    flexShrink: 0,
  } as React.CSSProperties,
  addBtn: {
    width: '100%',
    height: '24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '4px',
    color: '#6e6e6e',
    cursor: 'pointer',
    fontSize: '14px',
    transition: 'background 0.1s, color 0.1s',
    marginTop: '4px',
  } as React.CSSProperties,
  fillRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '4px',
    height: '24px',
  } as React.CSSProperties,
  hexText: {
    fontSize: '11px',
    color: '#adadad',
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  } as React.CSSProperties,
  opacityText: {
    fontSize: '11px',
    color: '#6e6e6e',
    width: '36px',
    textAlign: 'right' as const,
  } as React.CSSProperties,
  eyeBtn: {
    width: '20px',
    height: '20px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#6e6e6e',
    cursor: 'pointer',
    flexShrink: 0,
  } as React.CSSProperties,
  select: {
    height: '24px',
    background: '#1e1e1e',
    color: '#ffffff',
    borderRadius: '4px',
    padding: '0 6px',
    fontSize: '11px',
    border: '1px solid transparent',
    cursor: 'pointer',
  } as React.CSSProperties,
  sliderContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  } as React.CSSProperties,
  slider: {
    flex: 1,
    height: '4px',
    WebkitAppearance: 'none' as const,
    appearance: 'none' as const,
    background: '#4a4a4a',
    borderRadius: '2px',
    outline: 'none',
    cursor: 'pointer',
  } as React.CSSProperties,
  empty: {
    padding: '24px 16px',
    textAlign: 'center' as const,
    color: '#6e6e6e',
    fontSize: '11px',
  } as React.CSSProperties,
  textAlignBtn: {
    width: '28px',
    height: '28px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '4px',
    color: '#adadad',
    cursor: 'pointer',
    transition: 'background 0.1s',
  } as React.CSSProperties,
};

// ─── Alignment SVG icons ────────────────────────────────────

function AlignIcon({ type }: { type: string }) {
  const p = { width: 14, height: 14, viewBox: '0 0 14 14', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const };
  switch (type) {
    case 'left':
      return <svg {...p}><line x1="2" y1="2" x2="2" y2="12" /><rect x="4" y="3" width="8" height="3" rx="0.5" fill="currentColor" stroke="none" /><rect x="4" y="8" width="5" height="3" rx="0.5" fill="currentColor" stroke="none" /></svg>;
    case 'h-center':
      return <svg {...p}><line x1="7" y1="2" x2="7" y2="12" /><rect x="3" y="3" width="8" height="3" rx="0.5" fill="currentColor" stroke="none" /><rect x="4" y="8" width="6" height="3" rx="0.5" fill="currentColor" stroke="none" /></svg>;
    case 'right':
      return <svg {...p}><line x1="12" y1="2" x2="12" y2="12" /><rect x="2" y="3" width="8" height="3" rx="0.5" fill="currentColor" stroke="none" /><rect x="5" y="8" width="5" height="3" rx="0.5" fill="currentColor" stroke="none" /></svg>;
    case 'top':
      return <svg {...p}><line x1="2" y1="2" x2="12" y2="2" /><rect x="3" y="4" width="3" height="8" rx="0.5" fill="currentColor" stroke="none" /><rect x="8" y="4" width="3" height="5" rx="0.5" fill="currentColor" stroke="none" /></svg>;
    case 'v-center':
      return <svg {...p}><line x1="2" y1="7" x2="12" y2="7" /><rect x="3" y="3" width="3" height="8" rx="0.5" fill="currentColor" stroke="none" /><rect x="8" y="4" width="3" height="6" rx="0.5" fill="currentColor" stroke="none" /></svg>;
    case 'bottom':
      return <svg {...p}><line x1="2" y1="12" x2="12" y2="12" /><rect x="3" y="2" width="3" height="8" rx="0.5" fill="currentColor" stroke="none" /><rect x="8" y="5" width="3" height="5" rx="0.5" fill="currentColor" stroke="none" /></svg>;
    case 'h-distribute':
      return <svg {...p}><line x1="1" y1="2" x2="1" y2="12" strokeWidth="1" /><line x1="13" y1="2" x2="13" y2="12" strokeWidth="1" /><rect x="5" y="3" width="4" height="8" rx="0.5" fill="currentColor" stroke="none" /></svg>;
    case 'v-distribute':
      return <svg {...p}><line x1="2" y1="1" x2="12" y2="1" strokeWidth="1" /><line x1="2" y1="13" x2="12" y2="13" strokeWidth="1" /><rect x="3" y="5" width="8" height="4" rx="0.5" fill="currentColor" stroke="none" /></svg>;
    default:
      return null;
  }
}

// ─── Hover button helper ────────────────────────────────────

function HoverButton({
  children,
  style,
  activeStyle,
  onClick,
  title,
  isActive,
}: {
  children: React.ReactNode;
  style: React.CSSProperties;
  activeStyle?: React.CSSProperties;
  onClick?: () => void;
  title?: string;
  isActive?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      style={{
        ...style,
        ...(isActive ? { background: '#0d99ff', color: '#fff' } : hovered ? { background: '#3c3c3c', color: '#fff' } : {}),
        ...activeStyle,
      }}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={title}
    >
      {children}
    </button>
  );
}

// ─── Fill Row ───────────────────────────────────────────────

function FillRowComponent({
  fill,
  index,
  onUpdate,
  onRemove,
}: {
  fill: Fill;
  index: number;
  onUpdate: (index: number, updates: Partial<Fill>) => void;
  onRemove: (index: number) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [swatchRect, setSwatchRect] = useState<{ top: number; left: number } | null>(null);
  const swatchRef = React.useRef<HTMLDivElement>(null);

  const handleSwatchClick = () => {
    if (swatchRef.current) {
      const rect = swatchRef.current.getBoundingClientRect();
      setSwatchRect({ top: rect.bottom + 4, left: rect.left - 200 });
    }
    setPickerOpen(true);
  };

  return (
    <div style={s.fillRow}>
      <button
        style={s.eyeBtn}
        onClick={() => onUpdate(index, { visible: !fill.visible })}
        title={fill.visible ? 'Hide fill' : 'Show fill'}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2">
          {fill.visible ? (
            <>
              <path d="M1 5s1.5-3 4-3 4 3 4 3-1.5 3-4 3-4-3-4-3z" />
              <circle cx="5" cy="5" r="1.2" />
            </>
          ) : (
            <>
              <path d="M1 5s1.5-3 4-3 4 3 4 3-1.5 3-4 3-4-3-4-3z" opacity="0.3" />
              <line x1="2" y1="2" x2="8" y2="8" />
            </>
          )}
        </svg>
      </button>
      <div
        ref={swatchRef}
        style={{
          ...s.colorSwatch,
          background: `rgba(${fill.color.r},${fill.color.g},${fill.color.b},${fill.color.a})`,
        }}
        onClick={handleSwatchClick}
      />
      <span style={s.hexText}>{colorToHex(fill.color)}</span>
      <span style={s.opacityText}>{Math.round(fill.opacity * 100)}%</span>
      <button
        style={{ ...s.eyeBtn, fontSize: '12px', color: '#6e6e6e' }}
        onClick={() => onRemove(index)}
        title="Remove fill"
      >
        x
      </button>
      {pickerOpen && swatchRect && (
        <ColorPicker
          color={fill.color}
          onChange={(color) => onUpdate(index, { color })}
          onClose={() => setPickerOpen(false)}
          anchorRect={swatchRect}
        />
      )}
    </div>
  );
}

// ─── Stroke Row ─────────────────────────────────────────────

function StrokeRowComponent({
  stroke,
  index,
  onUpdate,
  onRemove,
}: {
  stroke: Stroke;
  index: number;
  onUpdate: (index: number, updates: Partial<Stroke>) => void;
  onRemove: (index: number) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [swatchRect, setSwatchRect] = useState<{ top: number; left: number } | null>(null);
  const swatchRef = React.useRef<HTMLDivElement>(null);

  return (
    <div style={{ marginBottom: '6px' }}>
      <div style={s.fillRow}>
        <button
          style={s.eyeBtn}
          onClick={() => onUpdate(index, { visible: !stroke.visible })}
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2">
            {stroke.visible ? (
              <>
                <path d="M1 5s1.5-3 4-3 4 3 4 3-1.5 3-4 3-4-3-4-3z" />
                <circle cx="5" cy="5" r="1.2" />
              </>
            ) : (
              <line x1="2" y1="2" x2="8" y2="8" />
            )}
          </svg>
        </button>
        <div
          ref={swatchRef}
          style={{
            ...s.colorSwatch,
            background: `rgba(${stroke.color.r},${stroke.color.g},${stroke.color.b},${stroke.color.a})`,
          }}
          onClick={() => {
            if (swatchRef.current) {
              const rect = swatchRef.current.getBoundingClientRect();
              setSwatchRect({ top: rect.bottom + 4, left: rect.left - 200 });
            }
            setPickerOpen(true);
          }}
        />
        <span style={s.hexText}>{colorToHex(stroke.color)}</span>
        <span style={s.opacityText}>{stroke.width}px</span>
        <button
          style={{ ...s.eyeBtn, fontSize: '12px', color: '#6e6e6e' }}
          onClick={() => onRemove(index)}
          title="Remove stroke"
        >
          x
        </button>
        {pickerOpen && swatchRect && (
          <ColorPicker
            color={stroke.color}
            onChange={(color) => onUpdate(index, { color })}
            onClose={() => setPickerOpen(false)}
            anchorRect={swatchRect}
          />
        )}
      </div>
      <div style={{ ...s.row, paddingLeft: '26px' }}>
        <InputField
          value={stroke.width}
          onChange={(w) => onUpdate(index, { width: w })}
          label="W"
          min={0}
          max={100}
          step={1}
        />
        <select
          style={s.select}
          value={stroke.alignment}
          onChange={(e) => onUpdate(index, { alignment: e.target.value as Stroke['alignment'] })}
        >
          <option value="center">Center</option>
          <option value="inside">Inside</option>
          <option value="outside">Outside</option>
        </select>
      </div>
    </div>
  );
}

// ─── Properties Panel ───────────────────────────────────────

export function PropertiesPanel() {
  const selectedNodeIds = useStore((s) => s.selectedNodeIds);
  const document = useStore((s) => s.document);
  const updateNode = useStore((s) => s.updateNode);

  const selectedNodes = selectedNodeIds
    .map((id) => document.nodes[id])
    .filter(Boolean);

  const node = selectedNodes.length === 1 ? selectedNodes[0] : null;
  const hasSelection = selectedNodes.length > 0;

  const handleUpdate = useCallback(
    (updates: Partial<SceneNode>) => {
      if (node) updateNode(node.id, updates);
    },
    [node, updateNode]
  );

  const handleFillUpdate = useCallback(
    (index: number, updates: Partial<Fill>) => {
      if (!node) return;
      const fills = [...node.fills];
      fills[index] = { ...fills[index], ...updates };
      updateNode(node.id, { fills });
    },
    [node, updateNode]
  );

  const handleFillRemove = useCallback(
    (index: number) => {
      if (!node) return;
      const fills = node.fills.filter((_, i) => i !== index);
      updateNode(node.id, { fills });
    },
    [node, updateNode]
  );

  const handleAddFill = useCallback(() => {
    if (!node) return;
    const fills = [...node.fills, { ...DEFAULT_FILL }];
    updateNode(node.id, { fills });
  }, [node, updateNode]);

  const handleStrokeUpdate = useCallback(
    (index: number, updates: Partial<Stroke>) => {
      if (!node) return;
      const strokes = [...node.strokes];
      strokes[index] = { ...strokes[index], ...updates };
      updateNode(node.id, { strokes });
    },
    [node, updateNode]
  );

  const handleStrokeRemove = useCallback(
    (index: number) => {
      if (!node) return;
      const strokes = node.strokes.filter((_, i) => i !== index);
      updateNode(node.id, { strokes });
    },
    [node, updateNode]
  );

  const handleAddStroke = useCallback(() => {
    if (!node) return;
    const strokes = [...node.strokes, { ...DEFAULT_STROKE }];
    updateNode(node.id, { strokes });
  }, [node, updateNode]);

  const handleShadowUpdate = useCallback(
    (index: number, updates: Partial<Shadow>) => {
      if (!node) return;
      const shadows = [...node.shadows];
      shadows[index] = { ...shadows[index], ...updates };
      updateNode(node.id, { shadows });
    },
    [node, updateNode]
  );

  if (!hasSelection) {
    return (
      <div style={s.panel}>
        <div style={s.header}>Design</div>
        <div style={s.empty}>Select an element to view its properties</div>
      </div>
    );
  }

  if (!node) {
    return (
      <div style={s.panel}>
        <div style={s.header}>Design</div>
        <div style={s.empty}>{selectedNodes.length} elements selected</div>
      </div>
    );
  }

  const isRect = node.type === 'rectangle' || node.type === 'frame';
  const isText = node.type === 'text';

  return (
    <div style={s.panel}>
      <div style={s.header}>Design</div>
      <div style={s.scrollArea}>
        {/* Alignment */}
        <div style={s.section}>
          <div style={s.alignRow}>
            {(['left', 'h-center', 'right', 'top', 'v-center', 'bottom'] as const).map((type) => (
              <HoverButton key={type} style={s.alignBtn} title={`Align ${type}`}>
                <AlignIcon type={type} />
              </HoverButton>
            ))}
            <span style={{ width: '8px' }} />
            <HoverButton style={s.alignBtn} title="Distribute horizontally">
              <AlignIcon type="h-distribute" />
            </HoverButton>
            <HoverButton style={s.alignBtn} title="Distribute vertically">
              <AlignIcon type="v-distribute" />
            </HoverButton>
          </div>
        </div>

        {/* Transform */}
        <div style={s.section}>
          <div style={s.sectionTitle}>Position</div>
          <div style={s.row}>
            <InputField
              value={Math.round(node.x)}
              onChange={(v) => handleUpdate({ x: v })}
              label="X"
            />
            <InputField
              value={Math.round(node.y)}
              onChange={(v) => handleUpdate({ y: v })}
              label="Y"
            />
          </div>
          <div style={s.row}>
            <InputField
              value={Math.round(node.width)}
              onChange={(v) => handleUpdate({ width: Math.max(1, v) })}
              label="W"
              min={1}
            />
            <InputField
              value={Math.round(node.height)}
              onChange={(v) => handleUpdate({ height: Math.max(1, v) })}
              label="H"
              min={1}
            />
          </div>
          <div style={s.row}>
            <InputField
              value={Math.round(node.rotation * 10) / 10}
              onChange={(v) => handleUpdate({ rotation: v })}
              label="R"
              suffix="\u00B0"
              min={-360}
              max={360}
            />
          </div>
        </div>

        {/* Corner Radius (rectangles/frames) */}
        {isRect && (
          <div style={s.section}>
            <div style={s.sectionTitle}>Corner Radius</div>
            {node.cornerRadius.independent ? (
              <>
                <div style={s.row}>
                  <InputField
                    value={node.cornerRadius.topLeft}
                    onChange={(v) =>
                      handleUpdate({
                        cornerRadius: { ...node.cornerRadius, topLeft: v },
                      })
                    }
                    label="TL"
                    min={0}
                  />
                  <InputField
                    value={node.cornerRadius.topRight}
                    onChange={(v) =>
                      handleUpdate({
                        cornerRadius: { ...node.cornerRadius, topRight: v },
                      })
                    }
                    label="TR"
                    min={0}
                  />
                </div>
                <div style={s.row}>
                  <InputField
                    value={node.cornerRadius.bottomLeft}
                    onChange={(v) =>
                      handleUpdate({
                        cornerRadius: { ...node.cornerRadius, bottomLeft: v },
                      })
                    }
                    label="BL"
                    min={0}
                  />
                  <InputField
                    value={node.cornerRadius.bottomRight}
                    onChange={(v) =>
                      handleUpdate({
                        cornerRadius: { ...node.cornerRadius, bottomRight: v },
                      })
                    }
                    label="BR"
                    min={0}
                  />
                </div>
              </>
            ) : (
              <div style={s.row}>
                <InputField
                  value={node.cornerRadius.topLeft}
                  onChange={(v) =>
                    handleUpdate({
                      cornerRadius: {
                        topLeft: v,
                        topRight: v,
                        bottomRight: v,
                        bottomLeft: v,
                        independent: false,
                      },
                    })
                  }
                  label=""
                  min={0}
                />
              </div>
            )}
            <HoverButton
              style={{
                ...s.alignBtn,
                fontSize: '10px',
                color: '#6e6e6e',
                width: 'auto',
                padding: '0 8px',
              }}
              onClick={() =>
                handleUpdate({
                  cornerRadius: {
                    ...node.cornerRadius,
                    independent: !node.cornerRadius.independent,
                  },
                })
              }
              title="Toggle independent corners"
              isActive={node.cornerRadius.independent}
            >
              {node.cornerRadius.independent ? 'Uniform' : 'Independent'}
            </HoverButton>
          </div>
        )}

        {/* Fill */}
        <div style={s.section}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <div style={s.sectionTitle}>Fill</div>
          </div>
          {node.fills.map((fill, i) => (
            <FillRowComponent
              key={i}
              fill={fill}
              index={i}
              onUpdate={handleFillUpdate}
              onRemove={handleFillRemove}
            />
          ))}
          <HoverButton
            style={s.addBtn}
            onClick={handleAddFill}
            title="Add fill"
          >
            +
          </HoverButton>
        </div>

        {/* Stroke */}
        <div style={s.section}>
          <div style={s.sectionTitle}>Stroke</div>
          {node.strokes.map((stroke, i) => (
            <StrokeRowComponent
              key={i}
              stroke={stroke}
              index={i}
              onUpdate={handleStrokeUpdate}
              onRemove={handleStrokeRemove}
            />
          ))}
          <HoverButton
            style={s.addBtn}
            onClick={handleAddStroke}
            title="Add stroke"
          >
            +
          </HoverButton>
        </div>

        {/* Effects (Shadows) */}
        <div style={s.section}>
          <div style={s.sectionTitle}>Effects</div>
          {node.shadows.map((shadow, i) => (
            <div key={i} style={{ marginBottom: '8px' }}>
              <div style={s.row}>
                <InputField value={shadow.offsetX} onChange={(v) => handleShadowUpdate(i, { offsetX: v })} label="X" />
                <InputField value={shadow.offsetY} onChange={(v) => handleShadowUpdate(i, { offsetY: v })} label="Y" />
              </div>
              <div style={s.row}>
                <InputField value={shadow.blur} onChange={(v) => handleShadowUpdate(i, { blur: v })} label="B" min={0} />
                <InputField value={shadow.spread} onChange={(v) => handleShadowUpdate(i, { spread: v })} label="S" />
              </div>
            </div>
          ))}
          {node.shadows.length === 0 && (
            <div style={{ fontSize: '11px', color: '#6e6e6e' }}>No effects</div>
          )}
        </div>

        {/* Opacity */}
        <div style={s.section}>
          <div style={s.sectionTitle}>Opacity</div>
          <div style={s.sliderContainer}>
            <input
              type="range"
              min="0"
              max="100"
              value={Math.round(node.opacity * 100)}
              onChange={(e) => handleUpdate({ opacity: parseInt(e.target.value) / 100 })}
              style={s.slider}
            />
            <span style={{ fontSize: '11px', color: '#adadad', minWidth: '32px', textAlign: 'right' as const }}>
              {Math.round(node.opacity * 100)}%
            </span>
          </div>
        </div>

        {/* Blend Mode */}
        <div style={s.section}>
          <div style={s.sectionTitle}>Blend Mode</div>
          <select
            style={{ ...s.select, width: '100%' }}
            value={node.blendMode}
            onChange={(e) => handleUpdate({ blendMode: e.target.value as BlendMode })}
          >
            {([
              'normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
              'colorDodge', 'colorBurn', 'hardLight', 'softLight', 'difference',
              'exclusion', 'hue', 'saturation', 'color', 'luminosity',
            ] as BlendMode[]).map((mode) => (
              <option key={mode} value={mode}>
                {mode.charAt(0).toUpperCase() + mode.slice(1).replace(/([A-Z])/g, ' $1')}
              </option>
            ))}
          </select>
        </div>

        {/* Text Properties */}
        {isText && node.textStyle && (
          <div style={s.section}>
            <div style={s.sectionTitle}>Text</div>
            <div style={{ ...s.row, marginBottom: '8px' }}>
              <input
                style={{ ...s.select, flex: 1 }}
                value={node.textStyle.fontFamily}
                onChange={(e) =>
                  handleUpdate({
                    textStyle: { ...node.textStyle!, fontFamily: e.target.value },
                  })
                }
                placeholder="Font family"
              />
            </div>
            <div style={s.row}>
              <InputField
                value={node.textStyle.fontSize}
                onChange={(v) =>
                  handleUpdate({
                    textStyle: { ...node.textStyle!, fontSize: v },
                  })
                }
                label="Size"
                min={1}
                max={1000}
              />
              <select
                style={s.select}
                value={node.textStyle.fontWeight}
                onChange={(e) =>
                  handleUpdate({
                    textStyle: {
                      ...node.textStyle!,
                      fontWeight: parseInt(e.target.value) as any,
                    },
                  })
                }
              >
                <option value={100}>Thin</option>
                <option value={200}>Extra Light</option>
                <option value={300}>Light</option>
                <option value={400}>Regular</option>
                <option value={500}>Medium</option>
                <option value={600}>Semi Bold</option>
                <option value={700}>Bold</option>
                <option value={800}>Extra Bold</option>
                <option value={900}>Black</option>
              </select>
            </div>
            <div style={s.row}>
              <InputField
                value={node.textStyle.lineHeight}
                onChange={(v) =>
                  handleUpdate({
                    textStyle: { ...node.textStyle!, lineHeight: v },
                  })
                }
                label="LH"
                min={0.1}
                step={0.1}
              />
              <InputField
                value={node.textStyle.letterSpacing}
                onChange={(v) =>
                  handleUpdate({
                    textStyle: { ...node.textStyle!, letterSpacing: v },
                  })
                }
                label="LS"
                step={0.1}
              />
            </div>
            <div style={{ ...s.alignRow, marginTop: '6px' }}>
              {(['left', 'center', 'right', 'justify'] as TextAlign[]).map((align) => (
                <HoverButton
                  key={align}
                  style={s.textAlignBtn}
                  isActive={node.textStyle!.textAlign === align}
                  onClick={() =>
                    handleUpdate({
                      textStyle: { ...node.textStyle!, textAlign: align },
                    })
                  }
                  title={`Align ${align}`}
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
                    {align === 'left' && (
                      <>
                        <line x1="2" y1="3" x2="12" y2="3" />
                        <line x1="2" y1="6" x2="9" y2="6" />
                        <line x1="2" y1="9" x2="11" y2="9" />
                        <line x1="2" y1="12" x2="7" y2="12" />
                      </>
                    )}
                    {align === 'center' && (
                      <>
                        <line x1="2" y1="3" x2="12" y2="3" />
                        <line x1="3.5" y1="6" x2="10.5" y2="6" />
                        <line x1="2.5" y1="9" x2="11.5" y2="9" />
                        <line x1="4" y1="12" x2="10" y2="12" />
                      </>
                    )}
                    {align === 'right' && (
                      <>
                        <line x1="2" y1="3" x2="12" y2="3" />
                        <line x1="5" y1="6" x2="12" y2="6" />
                        <line x1="3" y1="9" x2="12" y2="9" />
                        <line x1="7" y1="12" x2="12" y2="12" />
                      </>
                    )}
                    {align === 'justify' && (
                      <>
                        <line x1="2" y1="3" x2="12" y2="3" />
                        <line x1="2" y1="6" x2="12" y2="6" />
                        <line x1="2" y1="9" x2="12" y2="9" />
                        <line x1="2" y1="12" x2="12" y2="12" />
                      </>
                    )}
                  </svg>
                </HoverButton>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
