import React, { useState, useRef, useCallback, useEffect } from 'react';

interface InputFieldProps {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  width?: number;
}

const styles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  } as React.CSSProperties,
  label: {
    fontSize: '11px',
    color: '#adadad',
    cursor: 'ew-resize',
    userSelect: 'none' as const,
    minWidth: '12px',
    flexShrink: 0,
  } as React.CSSProperties,
  inputWrapper: {
    display: 'flex',
    alignItems: 'center',
    background: '#1e1e1e',
    borderRadius: '4px',
    height: '24px',
    flex: 1,
    minWidth: 0,
    border: '1px solid transparent',
    transition: 'border-color 0.15s',
  } as React.CSSProperties,
  inputWrapperFocused: {
    borderColor: '#0d99ff',
  } as React.CSSProperties,
  input: {
    width: '100%',
    height: '100%',
    background: 'transparent',
    color: '#ffffff',
    fontSize: '11px',
    padding: '0 6px',
    textAlign: 'right' as const,
  } as React.CSSProperties,
  suffix: {
    fontSize: '10px',
    color: '#6e6e6e',
    paddingRight: '6px',
    flexShrink: 0,
  } as React.CSSProperties,
};

export function InputField({
  value,
  onChange,
  label,
  suffix,
  min = -Infinity,
  max = Infinity,
  step = 1,
  width,
}: InputFieldProps) {
  const [localValue, setLocalValue] = useState(String(value));
  const [isFocused, setIsFocused] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrubStartRef = useRef({ x: 0, value: 0 });

  useEffect(() => {
    if (!isFocused && !isScrubbing) {
      setLocalValue(String(Math.round(value * 100) / 100));
    }
  }, [value, isFocused, isScrubbing]);

  const clamp = useCallback(
    (v: number) => Math.min(max, Math.max(min, v)),
    [min, max]
  );

  const commit = useCallback(
    (str: string) => {
      const parsed = parseFloat(str);
      if (!isNaN(parsed)) {
        const clamped = clamp(Math.round(parsed * 100) / 100);
        onChange(clamped);
        setLocalValue(String(clamped));
      } else {
        setLocalValue(String(Math.round(value * 100) / 100));
      }
    },
    [onChange, clamp, value]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        commit(localValue);
        inputRef.current?.blur();
      } else if (e.key === 'Escape') {
        setLocalValue(String(Math.round(value * 100) / 100));
        inputRef.current?.blur();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const inc = e.shiftKey ? step * 10 : step;
        const newVal = clamp(value + inc);
        onChange(newVal);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const inc = e.shiftKey ? step * 10 : step;
        const newVal = clamp(value - inc);
        onChange(newVal);
      }
    },
    [localValue, commit, value, step, clamp, onChange]
  );

  const handleLabelPointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      scrubStartRef.current = { x: e.clientX, value };
      setIsScrubbing(true);

      const handleMove = (me: PointerEvent) => {
        const dx = me.clientX - scrubStartRef.current.x;
        const multiplier = me.shiftKey ? 10 : 1;
        const newVal = clamp(
          scrubStartRef.current.value + Math.round(dx * 0.5) * step * multiplier
        );
        onChange(newVal);
        setLocalValue(String(newVal));
      };

      const handleUp = () => {
        setIsScrubbing(false);
        document.removeEventListener('pointermove', handleMove);
        document.removeEventListener('pointerup', handleUp);
      };

      document.addEventListener('pointermove', handleMove);
      document.addEventListener('pointerup', handleUp);
    },
    [value, step, clamp, onChange]
  );

  return (
    <div style={{ ...styles.container, width }}>
      {label && (
        <span
          style={styles.label}
          onPointerDown={handleLabelPointerDown}
        >
          {label}
        </span>
      )}
      <div
        style={{
          ...styles.inputWrapper,
          ...(isFocused ? styles.inputWrapperFocused : {}),
        }}
      >
        <input
          ref={inputRef}
          type="text"
          value={localValue}
          onChange={(e) => setLocalValue(e.target.value)}
          onFocus={() => {
            setIsFocused(true);
            inputRef.current?.select();
          }}
          onBlur={() => {
            setIsFocused(false);
            commit(localValue);
          }}
          onKeyDown={handleKeyDown}
          style={styles.input}
        />
        {suffix && <span style={styles.suffix}>{suffix}</span>}
      </div>
    </div>
  );
}
