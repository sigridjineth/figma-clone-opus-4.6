/**
 * Clipboard operations: copy, cut, paste, duplicate.
 * Stores serialized node data in a module-level buffer and optionally
 * mirrors to the system clipboard via navigator.clipboard.
 */
import { useCallback } from 'react';
import { useStore } from '../store/useStore.ts';
import { createNode } from '../utils/node.ts';
import type { SceneNode } from '../core/types.ts';
import { v4 as uuidv4 } from 'uuid';

// Module-level clipboard buffer (survives across renders, not across tabs)
let clipboardBuffer: SceneNode[] = [];

const PASTE_OFFSET = 10;

function cloneWithNewIds(nodes: SceneNode[]): SceneNode[] {
  const idMap = new Map<string, string>();

  // First pass: generate new IDs for all nodes
  for (const node of nodes) {
    idMap.set(node.id, uuidv4());
  }

  // Second pass: create clones with remapped IDs
  return nodes.map((node) => {
    const newId = idMap.get(node.id)!;
    const newChildIds = node.childIds
      .map((cid) => idMap.get(cid))
      .filter((id): id is string => id != null);
    const newParentId = node.parentId ? idMap.get(node.parentId) ?? null : null;

    return createNode(node.type, {
      ...node,
      id: undefined as unknown as string, // createNode generates id, but we override
      name: node.name,
      parentId: newParentId,
      childIds: newChildIds,
      x: node.x + PASTE_OFFSET,
      y: node.y + PASTE_OFFSET,
    }) as SceneNode & { id: string };
    // createNode returns a new id, but we want our mapped id
  }).map((node, i) => ({
    ...node,
    id: idMap.get(nodes[i].id)!,
  }));
}

export function useClipboard() {
  const copy = useCallback(() => {
    const store = useStore.getState();
    const selectedNodes = store.selectedNodeIds
      .map((id) => store.document.nodes[id])
      .filter(Boolean);

    if (selectedNodes.length === 0) return;

    clipboardBuffer = selectedNodes.map((n) => ({ ...n }));

    // Optionally write to system clipboard for cross-tab support
    try {
      const json = JSON.stringify(clipboardBuffer);
      void navigator.clipboard.writeText(json).catch(() => {
        // Silently fail - module buffer is the primary storage
      });
    } catch {
      // navigator.clipboard may not be available
    }
  }, []);

  const paste = useCallback(() => {
    if (clipboardBuffer.length === 0) return;

    const store = useStore.getState();
    const clones = cloneWithNewIds(clipboardBuffer);

    // Add only root-level nodes (those without a parent in the clipboard set)
    const clipboardIds = new Set(clipboardBuffer.map((n) => n.id));
    const rootClones = clones.filter((c) => {
      const origNode = clipboardBuffer.find((_, i) => clones[i] === c);
      if (!origNode) return true;
      return !origNode.parentId || !clipboardIds.has(origNode.parentId);
    });

    const newIds: string[] = [];
    for (const clone of rootClones) {
      clone.parentId = null;
      store.addNode(clone);
      newIds.push(clone.id);
    }

    // Add child nodes
    for (const clone of clones) {
      if (!rootClones.includes(clone)) {
        store.addNode(clone);
      }
    }

    if (newIds.length > 0) {
      store.setSelection(newIds);
    }
  }, []);

  const cut = useCallback(() => {
    const store = useStore.getState();
    copy();
    if (store.selectedNodeIds.length > 0) {
      store.removeNodes(store.selectedNodeIds);
    }
  }, [copy]);

  const duplicate = useCallback(() => {
    copy();
    paste();
  }, [copy, paste]);

  return { copy, cut, paste, duplicate };
}

export { clipboardBuffer };
