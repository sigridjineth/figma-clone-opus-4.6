import React from 'react';
import { useStore } from '../../store/useStore';
import type { ToolType } from '../../core/types';

// ─── Tool definitions ───────────────────────────────────────

interface ToolDef {
  type: ToolType;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
}

function SvgIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

const tools: ToolDef[] = [
  {
    type: 'select',
    label: 'Move',
    shortcut: 'V',
    icon: (
      <SvgIcon>
        <path d="M3 2l9 5.5-4 1.5-2 4L3 2z" fill="currentColor" stroke="currentColor" strokeWidth="1" />
      </SvgIcon>
    ),
  },
  {
    type: 'frame',
    label: 'Frame',
    shortcut: 'F',
    icon: (
      <SvgIcon>
        <rect x="3" y="3" width="10" height="10" rx="0.5" />
        <line x1="3" y1="1" x2="3" y2="3" />
        <line x1="13" y1="1" x2="13" y2="3" />
        <line x1="3" y1="13" x2="3" y2="15" />
        <line x1="13" y1="13" x2="13" y2="15" />
        <line x1="1" y1="3" x2="3" y2="3" />
        <line x1="13" y1="3" x2="15" y2="3" />
        <line x1="1" y1="13" x2="3" y2="13" />
        <line x1="13" y1="13" x2="15" y2="13" />
      </SvgIcon>
    ),
  },
  {
    type: 'rectangle',
    label: 'Rectangle',
    shortcut: 'R',
    icon: (
      <SvgIcon>
        <rect x="2" y="3" width="12" height="10" rx="1" />
      </SvgIcon>
    ),
  },
  {
    type: 'ellipse',
    label: 'Ellipse',
    shortcut: 'O',
    icon: (
      <SvgIcon>
        <ellipse cx="8" cy="8" rx="6" ry="5" />
      </SvgIcon>
    ),
  },
  {
    type: 'line',
    label: 'Line',
    shortcut: 'L',
    icon: (
      <SvgIcon>
        <line x1="3" y1="13" x2="13" y2="3" />
      </SvgIcon>
    ),
  },
  {
    type: 'pen',
    label: 'Pen',
    shortcut: 'P',
    icon: (
      <SvgIcon>
        <path d="M11.5 2.5l2 2-8 8-3 1 1-3 8-8z" />
        <path d="M10 4l2 2" />
      </SvgIcon>
    ),
  },
  {
    type: 'text',
    label: 'Text',
    shortcut: 'T',
    icon: (
      <SvgIcon>
        <path d="M4 3h8M8 3v10" strokeWidth="2" />
      </SvgIcon>
    ),
  },
  {
    type: 'hand',
    label: 'Hand',
    shortcut: 'H',
    icon: (
      <SvgIcon>
        <path d="M6.5 8V3.5a1 1 0 012 0V7M8.5 7V2.5a1 1 0 012 0V7M10.5 7V3.5a1 1 0 012 0V10a4 4 0 01-4 4H8a4 4 0 01-4-4V5.5a1 1 0 012 0V8" />
      </SvgIcon>
    ),
  },
];

// ─── Styles ─────────────────────────────────────────────────

const s = {
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '48px',
    background: '#2c2c2c',
    borderBottom: '1px solid #1e1e1e',
    padding: '0 12px',
    userSelect: 'none' as const,
    zIndex: 100,
  } as React.CSSProperties,
  section: {
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
  } as React.CSSProperties,
  logoText: {
    fontSize: '14px',
    fontWeight: 700,
    color: '#ffffff',
    letterSpacing: '-0.5px',
    padding: '0 8px',
  } as React.CSSProperties,
  toolGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '1px',
    background: '#1e1e1e',
    borderRadius: '6px',
    padding: '2px',
  } as React.CSSProperties,
  toolBtn: {
    width: '32px',
    height: '32px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '4px',
    color: '#adadad',
    transition: 'background 0.1s, color 0.1s',
    cursor: 'pointer',
    position: 'relative' as const,
  } as React.CSSProperties,
  toolBtnActive: {
    background: '#0d99ff',
    color: '#ffffff',
  } as React.CSSProperties,
  toolBtnHover: {
    background: '#3c3c3c',
    color: '#ffffff',
  } as React.CSSProperties,
  zoomDisplay: {
    fontSize: '11px',
    color: '#adadad',
    padding: '4px 8px',
    borderRadius: '4px',
    cursor: 'pointer',
    minWidth: '48px',
    textAlign: 'center' as const,
  } as React.CSSProperties,
  tooltip: {
    position: 'absolute' as const,
    bottom: '-28px',
    left: '50%',
    transform: 'translateX(-50%)',
    background: '#1e1e1e',
    color: '#ffffff',
    fontSize: '10px',
    padding: '3px 8px',
    borderRadius: '4px',
    whiteSpace: 'nowrap' as const,
    pointerEvents: 'none' as const,
    zIndex: 1000,
    boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
  } as React.CSSProperties,
};

// ─── ToolButton component ───────────────────────────────────

function ToolButton({ tool }: { tool: ToolDef }) {
  const activeTool = useStore((s) => s.activeTool);
  const setActiveTool = useStore((s) => s.setActiveTool);
  const [hovered, setHovered] = React.useState(false);
  const isActive = activeTool === tool.type;

  return (
    <button
      style={{
        ...s.toolBtn,
        ...(isActive ? s.toolBtnActive : hovered ? s.toolBtnHover : {}),
      }}
      onClick={() => setActiveTool(tool.type)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={`${tool.label} (${tool.shortcut})`}
    >
      {tool.icon}
      {hovered && !isActive && (
        <div style={s.tooltip}>
          {tool.label} <span style={{ color: '#6e6e6e' }}>{tool.shortcut}</span>
        </div>
      )}
    </button>
  );
}

// ─── Toolbar component ──────────────────────────────────────

export function Toolbar() {
  const zoom = useStore((s) => s.viewport.zoom);
  const zoomTo100 = useStore((s) => s.zoomTo100);

  return (
    <div style={s.toolbar}>
      {/* Left: Logo */}
      <div style={s.section}>
        <span style={s.logoText}>Figma</span>
      </div>

      {/* Center: Tool buttons */}
      <div style={s.toolGroup}>
        {tools.map((tool) => (
          <ToolButton key={tool.type} tool={tool} />
        ))}
      </div>

      {/* Right: Zoom */}
      <div style={s.section}>
        <button
          style={s.zoomDisplay}
          onClick={zoomTo100}
          title="Click to reset to 100%"
        >
          {Math.round(zoom * 100)}%
        </button>
      </div>
    </div>
  );
}
