/**
 * Context menu state and event handling.
 * Provides show/hide controls and position tracking for right-click menus.
 */
import { useState, useCallback, useEffect } from 'react';

export interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
}

export interface UseContextMenuReturn {
  visible: boolean;
  x: number;
  y: number;
  show: (x: number, y: number) => void;
  hide: () => void;
  onContextMenu: (e: React.MouseEvent | MouseEvent) => void;
}

export function useContextMenu(): UseContextMenuReturn {
  const [state, setState] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
  });

  const show = useCallback((x: number, y: number) => {
    setState({ visible: true, x, y });
  }, []);

  const hide = useCallback(() => {
    setState((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  const onContextMenu = useCallback(
    (e: React.MouseEvent | MouseEvent) => {
      e.preventDefault();
      show(e.clientX, e.clientY);
    },
    [show],
  );

  // Hide on click outside, Escape, or scroll
  useEffect(() => {
    if (!state.visible) return;

    const handleClick = () => hide();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    const handleScroll = () => hide();

    // Use capture to ensure we hide before other handlers fire
    window.addEventListener('click', handleClick, true);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('wheel', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('click', handleClick, true);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('wheel', handleScroll);
    };
  }, [state.visible, hide]);

  return {
    visible: state.visible,
    x: state.x,
    y: state.y,
    show,
    hide,
    onContextMenu,
  };
}
