import React from 'react';
import { useStore } from '../../store/useStore';

const s = {
  bar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '32px',
    background: '#2c2c2c',
    borderTop: '1px solid #1e1e1e',
    padding: '0 12px',
    fontSize: '11px',
    color: '#adadad',
    userSelect: 'none' as const,
    zIndex: 100,
  } as React.CSSProperties,
  left: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  } as React.CSSProperties,
  right: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  } as React.CSSProperties,
  zoomBtn: {
    width: '24px',
    height: '24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '4px',
    color: '#adadad',
    cursor: 'pointer',
    fontSize: '14px',
    transition: 'background 0.1s, color 0.1s',
  } as React.CSSProperties,
  zoomText: {
    fontSize: '11px',
    color: '#adadad',
    minWidth: '40px',
    textAlign: 'center' as const,
  } as React.CSSProperties,
  fitBtn: {
    padding: '2px 8px',
    borderRadius: '4px',
    color: '#adadad',
    cursor: 'pointer',
    fontSize: '10px',
    transition: 'background 0.1s, color 0.1s',
  } as React.CSSProperties,
};

function ZoomButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  const [hovered, setHovered] = React.useState(false);
  return (
    <button
      style={{
        ...s.zoomBtn,
        ...(hovered ? { background: '#3c3c3c', color: '#fff' } : {}),
      }}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {children}
    </button>
  );
}

export function StatusBar() {
  const selectedNodeIds = useStore((s) => s.selectedNodeIds);
  const document = useStore((s) => s.document);
  const zoom = useStore((s) => s.viewport.zoom);
  const zoomIn = useStore((s) => s.zoomIn);
  const zoomOut = useStore((s) => s.zoomOut);
  const zoomToFit = useStore((s) => s.zoomToFit);
  const [fitHovered, setFitHovered] = React.useState(false);

  const selectionInfo = React.useMemo(() => {
    const count = selectedNodeIds.length;
    if (count === 0) return 'No selection';
    if (count === 1) {
      const node = document.nodes[selectedNodeIds[0]];
      return node ? `${node.type} - "${node.name}"` : '1 element selected';
    }
    return `${count} elements selected`;
  }, [selectedNodeIds, document.nodes]);

  return (
    <div style={s.bar}>
      <div style={s.left}>
        <span>{selectionInfo}</span>
      </div>
      <div style={s.right}>
        <ZoomButton onClick={zoomOut}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
            <line x1="2" y1="6" x2="10" y2="6" />
          </svg>
        </ZoomButton>
        <span style={s.zoomText}>{Math.round(zoom * 100)}%</span>
        <ZoomButton onClick={zoomIn}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
            <line x1="2" y1="6" x2="10" y2="6" />
            <line x1="6" y1="2" x2="6" y2="10" />
          </svg>
        </ZoomButton>
        <button
          style={{
            ...s.fitBtn,
            ...(fitHovered ? { background: '#3c3c3c', color: '#fff' } : {}),
          }}
          onClick={zoomToFit}
          onMouseEnter={() => setFitHovered(true)}
          onMouseLeave={() => setFitHovered(false)}
        >
          Fit
        </button>
      </div>
    </div>
  );
}
