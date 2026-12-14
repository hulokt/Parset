// Draggable floating button that opens the chat panel.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import './chat.css';

const FAB_SIZE = 52;
const MARGIN = 20;
const DRAG_THRESHOLD = 6;
const STORAGE_KEY = 'satlog-chat-fab-pos';

function clampFabPosition(x, y) {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(MARGIN, window.innerWidth - FAB_SIZE - MARGIN);
  const maxY = Math.max(MARGIN, window.innerHeight - FAB_SIZE - MARGIN);
  return {
    x: Math.max(MARGIN, Math.min(maxX, x)),
    y: Math.max(MARGIN, Math.min(maxY, y)),
  };
}

function defaultFabPosition() {
  if (typeof window === 'undefined') return { x: MARGIN, y: MARGIN };
  return clampFabPosition(
    window.innerWidth - FAB_SIZE - MARGIN,
    window.innerHeight - FAB_SIZE - MARGIN,
  );
}

function readStoredFabPosition() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.x !== 'number' || typeof parsed?.y !== 'number') return null;
    return clampFabPosition(parsed.x, parsed.y);
  } catch {
    return null;
  }
}

export default function ChatFloatingButton({ onClick, unreadTotal, hidden }) {
  const [pos, setPos] = useState(() => readStoredFabPosition() ?? defaultFabPosition());
  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampFabPosition(prev.x, prev.y));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const onPointerMove = useCallback((event) => {
    if (!dragRef.current.active) return;
    const dx = event.clientX - dragRef.current.startX;
    const dy = event.clientY - dragRef.current.startY;
    if (!dragRef.current.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    dragRef.current.moved = true;
    setPos(clampFabPosition(dragRef.current.originX + dx, dragRef.current.originY + dy));
  }, []);

  const onPointerUp = useCallback(() => {
    if (!dragRef.current.active) return;
    const wasDrag = dragRef.current.moved;
    dragRef.current.active = false;
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);
    if (wasDrag) {
      setPos((current) => {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
        } catch {
          /* ignore */
        }
        return current;
      });
    } else {
      onClick?.();
    }
  }, [onClick, onPointerMove]);

  const onPointerDown = useCallback((event) => {
    if (event.button !== 0) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      originX: pos.x,
      originY: pos.y,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerUp);
    event.preventDefault();
  }, [onPointerUp, onPointerMove, pos.x, pos.y]);

  useEffect(() => () => {
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);
  }, [onPointerMove, onPointerUp]);

  if (hidden) return null;

  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      className="chat-root chat-fab"
      style={{ left: pos.x, top: pos.y, right: 'auto', bottom: 'auto', touchAction: 'none' }}
      aria-label="Open chat"
    >
      <MessageCircle className="w-5 h-5" strokeWidth={1.5} />
      {unreadTotal > 0 && (
        <span className="chat-fab-badge">{unreadTotal > 99 ? '99+' : unreadTotal}</span>
      )}
    </button>
  );
}
