/**
 * Root application component.
 * Wires together the layout shell, CanvasKit renderer, panels, keyboard
 * shortcuts, canvas events, context menu, and auto-save.
 */
import React, { useEffect, useRef, useCallback, useState } from 'react';
import { Toolbar } from './Toolbar';
import { StatusBar } from './StatusBar';
import { ContextMenu } from './ContextMenu';
import { LayersPanel } from '../panels/LayersPanel';
import { PropertiesPanel } from '../panels/PropertiesPanel';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { useAutoSave } from '../../hooks/useAutoSave';
import { useCanvasEvents } from '../../hooks/useCanvasEvents';
import { useStore } from '../../store/useStore';
import { Renderer } from '../../engine/Renderer';

// ─── Styles ──────────────────────────────────────────────────

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  } as React.CSSProperties,
  main: {
    display: 'flex',
    flex: 1,
    overflow: 'hidden',
    position: 'relative' as const,
  } as React.CSSProperties,
  leftPanel: {
    width: '240px',
    flexShrink: 0,
    overflow: 'hidden',
  } as React.CSSProperties,
  canvasArea: {
    flex: 1,
    position: 'relative' as const,
    overflow: 'hidden',
    background: '#e6e6e6',
  } as React.CSSProperties,
  canvas: {
    display: 'block',
    width: '100%',
    height: '100%',
  } as React.CSSProperties,
  rightPanel: {
    width: '260px',
    flexShrink: 0,
    overflow: 'hidden',
  } as React.CSSProperties,
  loading: {
    position: 'absolute' as const,
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#e6e6e6',
    color: '#6e6e6e',
    fontSize: '13px',
    fontFamily: 'Inter, sans-serif',
    zIndex: 10,
    gap: '10px',
  } as React.CSSProperties,
  spinner: {
    width: '20px',
    height: '20px',
    border: '2px solid #d0d0d0',
    borderTopColor: '#0d99ff',
    borderRadius: '50%',
    animation: 'ck-spin 0.8s linear infinite',
  } as React.CSSProperties,
};

// ─── Singleton renderer ──────────────────────────────────────

const renderer = new Renderer();

// ─── App ─────────────────────────────────────────────────────

export function App() {
  useKeyboardShortcuts();
  useAutoSave();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  useCanvasEvents(canvasRef);

  const leftPanelOpen = useStore((s) => s.leftPanelOpen);
  const rightPanelOpen = useStore((s) => s.rightPanelOpen);
  const canvasKitReady = useStore((s) => s.canvasKitReady);

  // Context menu
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY });
  }, []);

  // Mount renderer on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    renderer.mount(canvas);

    return () => {
      renderer.unmount();
    };
  }, []);

  // Handle container resize
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const ro = new ResizeObserver(() => {
      renderer.resize();
    });
    ro.observe(container);

    return () => ro.disconnect();
  }, []);

  return (
    <div style={styles.container}>
      <Toolbar />

      <div style={styles.main}>
        {/* Left panel (layers / pages) */}
        {leftPanelOpen && (
          <div style={styles.leftPanel}>
            <LayersPanel />
          </div>
        )}

        {/* Canvas area */}
        <div
          ref={canvasContainerRef}
          style={styles.canvasArea}
          onContextMenu={handleContextMenu}
        >
          <canvas ref={canvasRef} style={styles.canvas} />
          {!canvasKitReady && (
            <div style={styles.loading}>
              <div style={styles.spinner} />
              Loading CanvasKit...
            </div>
          )}
        </div>

        {/* Right panel (properties) */}
        {rightPanelOpen && (
          <div style={styles.rightPanel}>
            <PropertiesPanel />
          </div>
        )}
      </div>

      <StatusBar />

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
        />
      )}

      {/* Spinner animation */}
      <style>{`
        @keyframes ck-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
