/**
 * Global keyboard shortcut handler.
 * Maps key combinations to store actions based on the SHORTCUTS config.
 */
import { useEffect } from 'react';
import { useStore } from '../store/useStore.ts';
import { useClipboard } from './useClipboard.ts';

export function useKeyboardShortcuts(): void {
  const { copy, cut, paste, duplicate } = useClipboard();

  useEffect(() => {
    // Track whether Space is held for temporary hand tool
    let spaceHeld = false;

    const isInputFocused = (e: KeyboardEvent) =>
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      (e.target instanceof HTMLElement && e.target.isContentEditable);

    const handler = (e: KeyboardEvent) => {
      if (isInputFocused(e)) return;

      const meta = e.metaKey || e.ctrlKey;
      const shift = e.shiftKey;
      const alt = e.altKey;
      const key = e.key.toLowerCase();
      const store = useStore.getState();

      // ── Space hold for temporary hand tool ─────────────────
      if (key === ' ' && !meta && !alt && !spaceHeld) {
        e.preventDefault();
        spaceHeld = true;
        store.setActiveTool('hand');
        return;
      }

      // ── Tool shortcuts (single key, no modifiers) ──────────
      if (!meta && !alt && !shift) {
        switch (key) {
          case 'v': store.setActiveTool('select'); return;
          case 'h': store.setActiveTool('hand'); return;
          case 'f': store.setActiveTool('frame'); return;
          case 'r': store.setActiveTool('rectangle'); return;
          case 'o': store.setActiveTool('ellipse'); return;
          case 'l': store.setActiveTool('line'); return;
          case 'p': store.setActiveTool('pen'); return;
          case 't': store.setActiveTool('text'); return;
        }
      }

      // ── Undo / Redo ────────────────────────────────────────
      if (meta && key === 'z' && !shift) {
        e.preventDefault();
        store.undo();
        return;
      }
      if (meta && key === 'z' && shift) {
        e.preventDefault();
        store.redo();
        return;
      }

      // ── Clipboard ──────────────────────────────────────────
      if (meta && key === 'c' && !shift && !alt) {
        e.preventDefault();
        copy();
        return;
      }
      if (meta && key === 'x' && !shift && !alt) {
        e.preventDefault();
        cut();
        return;
      }
      if (meta && key === 'v' && !shift && !alt) {
        e.preventDefault();
        paste();
        return;
      }
      if (meta && key === 'd' && !shift && !alt) {
        e.preventDefault();
        duplicate();
        return;
      }

      // ── Select All ─────────────────────────────────────────
      if (meta && key === 'a' && !shift && !alt) {
        e.preventDefault();
        store.selectAll();
        return;
      }

      // ── Grouping ───────────────────────────────────────────
      if (meta && key === 'g' && !shift && !alt) {
        e.preventDefault();
        if (store.selectedNodeIds.length >= 2) {
          store.groupNodes(store.selectedNodeIds);
        }
        return;
      }
      if (meta && key === 'g' && shift && !alt) {
        e.preventDefault();
        if (store.selectedNodeIds.length === 1) {
          const node = store.document.nodes[store.selectedNodeIds[0]];
          if (node && node.type === 'group') {
            store.ungroupNodes(node.id);
          }
        }
        return;
      }

      // ── Ordering ───────────────────────────────────────────
      if (meta && key === ']' && !shift && !alt) {
        e.preventDefault();
        for (const id of store.selectedNodeIds) store.bringForward(id);
        return;
      }
      if (meta && key === '[' && !shift && !alt) {
        e.preventDefault();
        for (const id of store.selectedNodeIds) store.sendBackward(id);
        return;
      }
      if (meta && key === ']' && alt) {
        e.preventDefault();
        for (const id of store.selectedNodeIds) store.bringToFront(id);
        return;
      }
      if (meta && key === '[' && alt) {
        e.preventDefault();
        for (const id of store.selectedNodeIds) store.sendToBack(id);
        return;
      }

      // ── Zoom ───────────────────────────────────────────────
      if (meta && (key === '=' || key === '+') && !shift && !alt) {
        e.preventDefault();
        store.zoomIn();
        return;
      }
      if (meta && key === '-' && !shift && !alt) {
        e.preventDefault();
        store.zoomOut();
        return;
      }
      if (meta && key === '1' && !shift && !alt) {
        e.preventDefault();
        store.zoomToFit();
        return;
      }
      if (meta && key === '0' && !shift && !alt) {
        e.preventDefault();
        store.zoomTo100();
        return;
      }

      // ── Toggles ────────────────────────────────────────────
      if (meta && key === "'" && !shift && !alt) {
        e.preventDefault();
        store.toggleGrid();
        return;
      }
      if (meta && key === 'r' && shift && !alt) {
        e.preventDefault();
        store.toggleRulers();
        return;
      }

      // ── Delete ─────────────────────────────────────────────
      if ((key === 'backspace' || key === 'delete') && !meta && !alt) {
        e.preventDefault();
        if (store.selectedNodeIds.length > 0) {
          store.removeNodes(store.selectedNodeIds);
        }
        return;
      }

      // ── Arrow keys - nudge ─────────────────────────────────
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key) && !meta && !alt) {
        e.preventDefault();
        const amount = shift ? 10 : 1;
        const dx = key === 'arrowleft' ? -amount : key === 'arrowright' ? amount : 0;
        const dy = key === 'arrowup' ? -amount : key === 'arrowdown' ? amount : 0;
        const updates: Record<string, Partial<{ x: number; y: number }>> = {};
        for (const id of store.selectedNodeIds) {
          const node = store.document.nodes[id];
          if (node) {
            updates[id] = { x: node.x + dx, y: node.y + dy };
          }
        }
        if (Object.keys(updates).length > 0) {
          store.updateNodes(updates);
        }
        return;
      }

      // ── Escape - deselect / revert tool ────────────────────
      if (key === 'escape') {
        store.clearSelection();
        store.setActiveTool('select');
        return;
      }
    };

    const keyupHandler = (e: KeyboardEvent) => {
      if (isInputFocused(e)) return;
      if (e.key === ' ' && spaceHeld) {
        e.preventDefault();
        spaceHeld = false;
        useStore.getState().revertTool();
      }
    };

    window.addEventListener('keydown', handler);
    window.addEventListener('keyup', keyupHandler);
    return () => {
      window.removeEventListener('keydown', handler);
      window.removeEventListener('keyup', keyupHandler);
    };
  }, [copy, cut, paste, duplicate]);
}
