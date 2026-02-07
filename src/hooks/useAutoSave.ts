/**
 * Auto-save hook: persists document state to localStorage every 5 seconds
 * if changes have been detected. Also restores state on initial mount.
 */
import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore.ts';
import type { Document } from '../core/types.ts';

const STORAGE_KEY = 'figma-clone-document';
const AUTO_SAVE_INTERVAL = 5000;

let lastSavedJSON = '';

export function saveDocument(): void {
  const state = useStore.getState();
  const data: SaveData = {
    document: state.document,
    currentPageId: state.currentPageId,
    version: 1,
  };
  const json = JSON.stringify(data);
  if (json === lastSavedJSON) return; // No changes
  try {
    localStorage.setItem(STORAGE_KEY, json);
    lastSavedJSON = json;
  } catch {
    // localStorage may be full or unavailable
    console.warn('Auto-save failed: localStorage unavailable or full');
  }
}

interface SaveData {
  document: Document;
  currentPageId: string;
  version: number;
}

function loadDocument(): SaveData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    // Basic validation
    if (!data.document || !data.document.id || !data.document.pages || !data.currentPageId) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export function clearSavedDocument(): void {
  localStorage.removeItem(STORAGE_KEY);
  lastSavedJSON = '';
}

export function useAutoSave(): void {
  const hasRestored = useRef(false);

  // Restore on mount (only once)
  useEffect(() => {
    if (hasRestored.current) return;
    hasRestored.current = true;

    const saved = loadDocument();
    if (saved) {
      const store = useStore.getState();
      store.setDocumentName(saved.document.name);
      // Restore full document state via direct set
      useStore.setState({
        document: saved.document,
        currentPageId: saved.currentPageId,
        selectedNodeIds: [],
        hoveredNodeId: null,
      });
      lastSavedJSON = JSON.stringify(saved);
    }
  }, []);

  // Periodic auto-save
  useEffect(() => {
    const interval = setInterval(saveDocument, AUTO_SAVE_INTERVAL);
    return () => clearInterval(interval);
  }, []);

  // Save before unload
  useEffect(() => {
    const onBeforeUnload = () => saveDocument();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);
}
