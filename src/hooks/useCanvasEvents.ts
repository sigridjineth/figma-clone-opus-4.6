import { useEffect, useCallback, useRef } from 'react';
import type { CanvasPointerEvent } from '../core/types';
import { useStore } from '../store/useStore';
import { toolManager } from '../tools/ToolManager';
import { ZOOM_SENSITIVITY } from '../core/constants';

/**
 * Hook that wires DOM pointer / wheel / keyboard events on a canvas element
 * to the ToolManager and viewport controls.
 */
export function useCanvasEvents(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
) {
  const middleButtonPanning = useRef(false);
  const lastMiddlePos = useRef({ x: 0, y: 0 });

  // ─── Helpers ─────────────────────────────────────────────

  const toCanvasEvent = useCallback(
    (e: PointerEvent | MouseEvent): CanvasPointerEvent => {
      const { x, y } = useStore.getState().screenToCanvas(e.clientX, e.clientY);
      return {
        canvasX: x,
        canvasY: y,
        screenX: e.clientX,
        screenY: e.clientY,
        button: e.button,
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
      };
    },
    [],
  );

  // ─── Pointer Events ─────────────────────────────────────

  const onPointerDown = useCallback(
    (e: PointerEvent) => {
      const el = canvasRef.current;
      if (!el) return;
      el.setPointerCapture(e.pointerId);

      // Middle click => pan
      if (e.button === 1) {
        middleButtonPanning.current = true;
        lastMiddlePos.current = { x: e.clientX, y: e.clientY };
        useStore.getState().setIsPanning(true);
        e.preventDefault();
        return;
      }

      toolManager.handlePointerDown(toCanvasEvent(e));
    },
    [canvasRef, toCanvasEvent],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      // Middle-button panning
      if (middleButtonPanning.current) {
        const dx = e.clientX - lastMiddlePos.current.x;
        const dy = e.clientY - lastMiddlePos.current.y;
        lastMiddlePos.current = { x: e.clientX, y: e.clientY };
        useStore.getState().panBy(dx, dy);
        return;
      }

      toolManager.handlePointerMove(toCanvasEvent(e));

      // Update cursor on the canvas element
      const el = canvasRef.current;
      if (el) {
        el.style.cursor = toolManager.cursor;
      }
    },
    [canvasRef, toCanvasEvent],
  );

  const onPointerUp = useCallback(
    (e: PointerEvent) => {
      const el = canvasRef.current;
      if (el) el.releasePointerCapture(e.pointerId);

      if (e.button === 1) {
        middleButtonPanning.current = false;
        useStore.getState().setIsPanning(false);
        return;
      }

      toolManager.handlePointerUp(toCanvasEvent(e));
    },
    [canvasRef, toCanvasEvent],
  );

  const onDoubleClick = useCallback(
    (e: MouseEvent) => {
      toolManager.handleDoubleClick(toCanvasEvent(e));
    },
    [toCanvasEvent],
  );

  // ─── Wheel (Zoom) ──────────────────────────────────────

  const onWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();

      const store = useStore.getState();

      // Pinch-to-zoom (ctrlKey is set for trackpad pinch)
      if (e.ctrlKey || e.metaKey) {
        const delta = -e.deltaY * ZOOM_SENSITIVITY;
        const newZoom = store.viewport.zoom * (1 + delta);
        store.zoomAtPoint(newZoom, e.clientX, e.clientY);
      } else {
        // Regular scroll => pan
        store.panBy(-e.deltaX, -e.deltaY);
      }
    },
    [],
  );

  // ─── Keyboard ──────────────────────────────────────────

  const onKeyDown = useCallback((e: KeyboardEvent) => {
    toolManager.handleKeyDown(e);
  }, []);

  const onKeyUp = useCallback((e: KeyboardEvent) => {
    toolManager.handleKeyUp(e);
  }, []);

  // ─── Effect: Attach Listeners ──────────────────────────

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('dblclick', onDoubleClick);
    el.addEventListener('wheel', onWheel, { passive: false });

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Prevent context menu on right-click
    const onContextMenu = (e: Event) => e.preventDefault();
    el.addEventListener('contextmenu', onContextMenu);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('dblclick', onDoubleClick);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    canvasRef,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onDoubleClick,
    onWheel,
    onKeyDown,
    onKeyUp,
  ]);
}
