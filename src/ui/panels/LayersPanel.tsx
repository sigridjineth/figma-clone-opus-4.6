import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useStore } from '../../store/useStore';
import type { SceneNode, NodeType } from '../../core/types';

// ─── Node Type Icons ────────────────────────────────────────

function NodeTypeIcon({ type }: { type: NodeType }) {
  const iconProps = {
    width: 12,
    height: 12,
    viewBox: '0 0 12 12',
    fill: 'none',
    stroke: '#adadad',
    strokeWidth: 1.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (type) {
    case 'frame':
      return (
        <svg {...iconProps}>
          <rect x="2" y="2" width="8" height="8" />
          <line x1="2" y1="0.5" x2="2" y2="2" />
          <line x1="10" y1="0.5" x2="10" y2="2" />
          <line x1="2" y1="10" x2="2" y2="11.5" />
          <line x1="10" y1="10" x2="10" y2="11.5" />
        </svg>
      );
    case 'rectangle':
      return (
        <svg {...iconProps}>
          <rect x="1.5" y="2.5" width="9" height="7" rx="0.5" />
        </svg>
      );
    case 'ellipse':
      return (
        <svg {...iconProps}>
          <ellipse cx="6" cy="6" rx="4.5" ry="3.5" />
        </svg>
      );
    case 'line':
      return (
        <svg {...iconProps}>
          <line x1="1.5" y1="10.5" x2="10.5" y2="1.5" />
        </svg>
      );
    case 'text':
      return (
        <svg {...iconProps}>
          <path d="M3 2h6M6 2v8" strokeWidth="1.5" />
        </svg>
      );
    case 'group':
      return (
        <svg {...iconProps}>
          <rect x="1" y="1" width="5" height="5" rx="0.5" opacity="0.5" />
          <rect x="6" y="6" width="5" height="5" rx="0.5" />
        </svg>
      );
    case 'path':
    case 'polygon':
    case 'star':
      return (
        <svg {...iconProps}>
          <polygon points="6,1.5 10.5,10.5 1.5,10.5" />
        </svg>
      );
    default:
      return (
        <svg {...iconProps}>
          <rect x="2" y="2" width="8" height="8" rx="1" />
        </svg>
      );
  }
}

// ─── Eye / Lock Icons ───────────────────────────────────────

function EyeIcon({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        <path d="M1 6s2-3.5 5-3.5S11 6 11 6s-2 3.5-5 3.5S1 6 1 6z" />
        <circle cx="6" cy="6" r="1.5" />
      </svg>
    );
  }
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <path d="M1 6s2-3.5 5-3.5S11 6 11 6s-2 3.5-5 3.5S1 6 1 6z" opacity="0.3" />
      <line x1="2" y1="2" x2="10" y2="10" />
    </svg>
  );
}

function LockIcon({ locked }: { locked: boolean }) {
  if (locked) {
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        <rect x="3" y="5.5" width="6" height="4.5" rx="0.5" />
        <path d="M4.5 5.5V4a1.5 1.5 0 013 0v1.5" />
      </svg>
    );
  }
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.4">
      <rect x="3" y="5.5" width="6" height="4.5" rx="0.5" />
      <path d="M4.5 5.5V4a1.5 1.5 0 013 0" />
    </svg>
  );
}

// ─── Expand Arrow ───────────────────────────────────────────

function ExpandArrow({ expanded, onClick }: { expanded: boolean; onClick: (e: React.MouseEvent) => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '14px',
        height: '14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
        transition: 'transform 0.12s',
        flexShrink: 0,
      }}
    >
      <svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="#adadad" strokeWidth="1.5" strokeLinecap="round">
        <polyline points="2,1 6,4 2,7" />
      </svg>
    </button>
  );
}

// ─── Layer Row ──────────────────────────────────────────────

const rowStyles = {
  row: {
    display: 'flex',
    alignItems: 'center',
    height: '28px',
    cursor: 'pointer',
    transition: 'background 0.08s',
    paddingRight: '8px',
    fontSize: '11px',
    color: '#ffffff',
  } as React.CSSProperties,
  nameText: {
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
    padding: '0 4px',
  } as React.CSSProperties,
  renameInput: {
    flex: 1,
    background: '#1e1e1e',
    color: '#ffffff',
    border: '1px solid #0d99ff',
    borderRadius: '2px',
    padding: '1px 4px',
    fontSize: '11px',
    marginLeft: '4px',
  } as React.CSSProperties,
  iconBtn: {
    width: '20px',
    height: '20px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '3px',
    color: '#6e6e6e',
    flexShrink: 0,
    transition: 'color 0.1s',
  } as React.CSSProperties,
};

interface LayerRowProps {
  node: SceneNode;
  depth: number;
}

function LayerRow({ node, depth }: LayerRowProps) {
  const selectedNodeIds = useStore((s) => s.selectedNodeIds);
  const setSelection = useStore((s) => s.setSelection);
  const toggleSelection = useStore((s) => s.toggleSelection);
  const updateNode = useStore((s) => s.updateNode);
  const document = useStore((s) => s.document);

  const [expanded, setExpanded] = useState(true);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameName, setRenameName] = useState(node.name);
  const [hovered, setHovered] = useState(false);
  const renameRef = useRef<HTMLInputElement>(null);

  const isSelected = selectedNodeIds.includes(node.id);
  const hasChildren = node.childIds.length > 0;

  useEffect(() => {
    if (isRenaming && renameRef.current) {
      renameRef.current.focus();
      renameRef.current.select();
    }
  }, [isRenaming]);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.shiftKey || e.metaKey) {
        toggleSelection(node.id);
      } else {
        setSelection([node.id]);
      }
    },
    [node.id, setSelection, toggleSelection]
  );

  const handleDoubleClick = useCallback(() => {
    setRenameName(node.name);
    setIsRenaming(true);
  }, [node.name]);

  const commitRename = useCallback(() => {
    const trimmed = renameName.trim();
    if (trimmed && trimmed !== node.name) {
      updateNode(node.id, { name: trimmed });
    }
    setIsRenaming(false);
  }, [renameName, node.id, node.name, updateNode]);

  const bg = isSelected
    ? 'rgba(13, 153, 255, 0.2)'
    : hovered
    ? '#3c3c3c'
    : 'transparent';

  // Gather children (reversed for visual stack order)
  const childNodes = expanded
    ? [...node.childIds]
        .reverse()
        .map((id) => document.nodes[id])
        .filter(Boolean)
    : [];

  return (
    <>
      <div
        style={{
          ...rowStyles.row,
          paddingLeft: `${8 + depth * 16}px`,
          background: bg,
        }}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {hasChildren ? (
          <ExpandArrow
            expanded={expanded}
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
          />
        ) : (
          <span style={{ width: '14px', flexShrink: 0 }} />
        )}
        <span style={{ flexShrink: 0, display: 'flex', marginRight: '4px' }}>
          <NodeTypeIcon type={node.type} />
        </span>
        {isRenaming ? (
          <input
            ref={renameRef}
            style={rowStyles.renameInput}
            value={renameName}
            onChange={(e) => setRenameName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') setIsRenaming(false);
            }}
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span
            style={{
              ...rowStyles.nameText,
              color: node.visible ? '#ffffff' : '#6e6e6e',
            }}
          >
            {node.name}
          </span>
        )}
        {hovered && (
          <>
            <button
              style={{
                ...rowStyles.iconBtn,
                color: node.visible ? '#adadad' : '#6e6e6e',
              }}
              onClick={(e) => {
                e.stopPropagation();
                updateNode(node.id, { visible: !node.visible });
              }}
              title={node.visible ? 'Hide' : 'Show'}
            >
              <EyeIcon visible={node.visible} />
            </button>
            <button
              style={{
                ...rowStyles.iconBtn,
                color: node.locked ? '#adadad' : '#6e6e6e',
              }}
              onClick={(e) => {
                e.stopPropagation();
                updateNode(node.id, { locked: !node.locked });
              }}
              title={node.locked ? 'Unlock' : 'Lock'}
            >
              <LockIcon locked={node.locked} />
            </button>
          </>
        )}
      </div>
      {childNodes.map((child) => (
        <LayerRow key={child.id} node={child} depth={depth + 1} />
      ))}
    </>
  );
}

// ─── Layers Panel ───────────────────────────────────────────

const panelStyles = {
  panel: {
    display: 'flex',
    flexDirection: 'column' as const,
    height: '100%',
    background: '#2c2c2c',
    borderRight: '1px solid #1e1e1e',
    overflow: 'hidden',
  } as React.CSSProperties,
  header: {
    display: 'flex',
    alignItems: 'center',
    height: '36px',
    padding: '0 8px',
    borderBottom: '1px solid #1e1e1e',
    gap: '2px',
    flexShrink: 0,
  } as React.CSSProperties,
  pageTab: {
    padding: '4px 10px',
    borderRadius: '4px',
    fontSize: '11px',
    cursor: 'pointer',
    transition: 'background 0.1s, color 0.1s',
    color: '#adadad',
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    maxWidth: '100px',
  } as React.CSSProperties,
  pageTabActive: {
    background: '#3c3c3c',
    color: '#ffffff',
  } as React.CSSProperties,
  addBtn: {
    width: '24px',
    height: '24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '4px',
    color: '#6e6e6e',
    cursor: 'pointer',
    flexShrink: 0,
    transition: 'background 0.1s, color 0.1s',
    fontSize: '16px',
  } as React.CSSProperties,
  layerList: {
    flex: 1,
    overflowY: 'auto' as const,
    overflowX: 'hidden' as const,
  } as React.CSSProperties,
  empty: {
    padding: '16px',
    textAlign: 'center' as const,
    color: '#6e6e6e',
    fontSize: '11px',
  } as React.CSSProperties,
};

export function LayersPanel() {
  const document = useStore((s) => s.document);
  const currentPageId = useStore((s) => s.currentPageId);
  const setCurrentPage = useStore((s) => s.setCurrentPage);
  const addPage = useStore((s) => s.addPage);
  const [addHovered, setAddHovered] = useState(false);

  const currentPage = document.pages.find((p) => p.id === currentPageId);
  // Reversed: top of visual stack first
  const rootNodes = currentPage
    ? [...currentPage.nodeIds]
        .reverse()
        .map((id) => document.nodes[id])
        .filter(Boolean)
    : [];

  return (
    <div style={panelStyles.panel}>
      {/* Page tabs */}
      <div style={panelStyles.header}>
        {document.pages.map((page) => (
          <button
            key={page.id}
            style={{
              ...panelStyles.pageTab,
              ...(page.id === currentPageId ? panelStyles.pageTabActive : {}),
            }}
            onClick={() => setCurrentPage(page.id)}
            title={page.name}
          >
            {page.name}
          </button>
        ))}
        <button
          style={{
            ...panelStyles.addBtn,
            ...(addHovered ? { background: '#3c3c3c', color: '#adadad' } : {}),
          }}
          onClick={() => addPage()}
          onMouseEnter={() => setAddHovered(true)}
          onMouseLeave={() => setAddHovered(false)}
          title="Add page"
        >
          +
        </button>
      </div>

      {/* Layer tree */}
      <div style={panelStyles.layerList}>
        {rootNodes.length === 0 ? (
          <div style={panelStyles.empty}>No layers</div>
        ) : (
          rootNodes.map((node) => (
            <LayerRow key={node.id} node={node} depth={0} />
          ))
        )}
      </div>
    </div>
  );
}
