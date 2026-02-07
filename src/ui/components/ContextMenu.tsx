import React, { useEffect, useState } from 'react';
import { useStore } from '../../store/useStore';

interface MenuItem {
  label: string;
  shortcut?: string;
  action?: () => void;
  divider?: boolean;
}

interface ContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
}

const s = {
  overlay: {
    position: 'fixed' as const,
    inset: 0,
    zIndex: 9990,
  } as React.CSSProperties,
  menu: {
    position: 'fixed' as const,
    zIndex: 9991,
    background: '#2c2c2c',
    borderRadius: '6px',
    padding: '4px 0',
    minWidth: '220px',
    boxShadow: '0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.06)',
  } as React.CSSProperties,
  item: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '6px 16px',
    cursor: 'pointer',
    fontSize: '12px',
    color: '#ffffff',
    transition: 'background 0.08s',
  } as React.CSSProperties,
  itemHover: {
    background: '#0d99ff',
  } as React.CSSProperties,
  shortcut: {
    color: '#6e6e6e',
    fontSize: '11px',
    marginLeft: '24px',
  } as React.CSSProperties,
  shortcutHover: {
    color: 'rgba(255,255,255,0.6)',
  } as React.CSSProperties,
  divider: {
    height: '1px',
    background: '#3c3c3c',
    margin: '4px 0',
  } as React.CSSProperties,
  disabled: {
    color: '#6e6e6e',
    cursor: 'default',
  } as React.CSSProperties,
};

function MenuItemRow({
  item,
  onClose,
}: {
  item: MenuItem;
  onClose: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  if (item.divider) {
    return <div style={s.divider} />;
  }

  const isDisabled = !item.action;

  return (
    <div
      style={{
        ...s.item,
        ...(hovered && !isDisabled ? s.itemHover : {}),
        ...(isDisabled ? s.disabled : {}),
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => {
        if (item.action) {
          item.action();
          onClose();
        }
      }}
    >
      <span>{item.label}</span>
      {item.shortcut && (
        <span style={{ ...s.shortcut, ...(hovered ? s.shortcutHover : {}) }}>
          {item.shortcut}
        </span>
      )}
    </div>
  );
}

export function ContextMenu({ x, y, onClose }: ContextMenuProps) {
  const selectedNodeIds = useStore((s) => s.selectedNodeIds);
  const removeNodes = useStore((s) => s.removeNodes);
  const duplicateNodes = useStore((s) => s.duplicateNodes);
  const groupNodes = useStore((s) => s.groupNodes);
  const ungroupNodes = useStore((s) => s.ungroupNodes);
  const bringToFront = useStore((s) => s.bringToFront);
  const bringForward = useStore((s) => s.bringForward);
  const sendBackward = useStore((s) => s.sendBackward);
  const sendToBack = useStore((s) => s.sendToBack);
  const getNode = useStore((s) => s.getNode);

  const hasSelection = selectedNodeIds.length > 0;
  const singleNode = selectedNodeIds.length === 1 ? getNode(selectedNodeIds[0]) : null;
  const isGroup = singleNode?.type === 'group';
  const canGroup = selectedNodeIds.length >= 2;

  // Adjust position so the menu doesn't overflow the viewport
  const [pos, setPos] = useState({ x, y });
  useEffect(() => {
    const menuW = 220;
    const menuH = 340;
    const adjustedX = x + menuW > window.innerWidth ? window.innerWidth - menuW - 4 : x;
    const adjustedY = y + menuH > window.innerHeight ? window.innerHeight - menuH - 4 : y;
    setPos({ x: Math.max(4, adjustedX), y: Math.max(4, adjustedY) });
  }, [x, y]);

  const items: MenuItem[] = [
    {
      label: 'Copy',
      shortcut: '\u2318C',
      action: hasSelection ? () => {} : undefined,
    },
    {
      label: 'Paste',
      shortcut: '\u2318V',
      action: () => {},
    },
    {
      label: 'Cut',
      shortcut: '\u2318X',
      action: hasSelection ? () => {} : undefined,
    },
    {
      label: 'Duplicate',
      shortcut: '\u2318D',
      action: hasSelection ? () => duplicateNodes(selectedNodeIds) : undefined,
    },
    { label: '', divider: true },
    {
      label: 'Group Selection',
      shortcut: '\u2318G',
      action: canGroup ? () => groupNodes(selectedNodeIds) : undefined,
    },
    {
      label: 'Ungroup',
      shortcut: '\u2318\u21E7G',
      action: isGroup ? () => ungroupNodes(selectedNodeIds[0]) : undefined,
    },
    { label: '', divider: true },
    {
      label: 'Bring to Front',
      shortcut: '\u2318\u2325]',
      action: hasSelection ? () => selectedNodeIds.forEach((id) => bringToFront(id)) : undefined,
    },
    {
      label: 'Bring Forward',
      shortcut: '\u2318]',
      action: hasSelection ? () => selectedNodeIds.forEach((id) => bringForward(id)) : undefined,
    },
    {
      label: 'Send Backward',
      shortcut: '\u2318[',
      action: hasSelection ? () => selectedNodeIds.forEach((id) => sendBackward(id)) : undefined,
    },
    {
      label: 'Send to Back',
      shortcut: '\u2318\u2325[',
      action: hasSelection ? () => selectedNodeIds.forEach((id) => sendToBack(id)) : undefined,
    },
    { label: '', divider: true },
    {
      label: 'Delete',
      shortcut: '\u232B',
      action: hasSelection ? () => removeNodes(selectedNodeIds) : undefined,
    },
  ];

  return (
    <>
      <div style={s.overlay} onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div style={{ ...s.menu, left: pos.x, top: pos.y }}>
        {items.map((item, i) => (
          <MenuItemRow key={i} item={item} onClose={onClose} />
        ))}
      </div>
    </>
  );
}
