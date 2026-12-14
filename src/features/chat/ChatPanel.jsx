// Draggable, resizable shell for the chat UI (hidden on quiz routes).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, X } from 'lucide-react';
import ChatToast from './ChatToast';
import './chat.css';

const DEFAULT_W = 420;
const DEFAULT_H = 600;
const PANEL_MARGIN = 24;
/** Space above FAB (fab bottom + height + gap) */
const PANEL_BOTTOM_OFFSET = 88;

export default function ChatPanel({
  open,
  minimized,
  onMinimize,
  onClose,
  title,
  nav,
  children,
  toast,
}) {
  const panelRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, startLeft: 0, startTop: 0 });
  const [pos, setPos] = useState({ x: null, y: null });
  const [size, setSize] = useState({ w: DEFAULT_W, h: DEFAULT_H });
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640,
  );

  const anchorBottomRight = useCallback(() => {
    setPos({ x: null, y: null });
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem('satlog-chat-panel');
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const onResize = () => {
      setIsMobile(window.innerWidth < 640);
      if (window.innerWidth < 640) return;
      const w = panelRef.current?.offsetWidth ?? size.w;
      const h = panelRef.current?.offsetHeight ?? size.h;
      setPos((prev) => {
        if (prev.x == null || prev.y == null) return { x: null, y: null };
        const maxX = window.innerWidth - w - PANEL_MARGIN;
        const maxY = window.innerHeight - h - PANEL_MARGIN;
        return {
          x: Math.max(PANEL_MARGIN, Math.min(maxX, prev.x)),
          y: Math.max(PANEL_MARGIN, Math.min(maxY, prev.y)),
        };
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [size.w, size.h]);

  useEffect(() => {
    if (open && !minimized && !isMobile) {
      anchorBottomRight();
    }
  }, [open, minimized, isMobile, anchorBottomRight]);

  const onPointerMove = useCallback((e) => {
    if (!dragRef.current.active || isMobile) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const w = panelRef.current?.offsetWidth ?? DEFAULT_W;
    const h = panelRef.current?.offsetHeight ?? DEFAULT_H;
    const maxX = window.innerWidth - w - PANEL_MARGIN;
    const maxY = window.innerHeight - h - PANEL_MARGIN;
    setPos({
      x: Math.max(PANEL_MARGIN, Math.min(maxX, dragRef.current.startLeft + dx)),
      y: Math.max(PANEL_MARGIN, Math.min(maxY, dragRef.current.startTop + dy)),
    });
  }, [isMobile]);

  const onPointerUp = useCallback(() => {
    dragRef.current.active = false;
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);
  }, [onPointerMove]);

  const onPointerDown = useCallback((e) => {
    if (isMobile || minimized) return;
    if (e.button !== 0) return;
    if (e.target.closest?.('.chat-panel-actions, .chat-icon-btn, button, a, input, textarea, select')) {
      return;
    }
    const el = panelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startLeft: pos.x ?? rect.left,
      startTop: pos.y ?? rect.top,
    };
    if (pos.x == null || pos.y == null) {
      setPos({ x: rect.left, y: rect.top });
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerUp);
    e.preventDefault();
  }, [isMobile, minimized, pos, onPointerMove, onPointerUp]);

  useEffect(() => () => {
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);
  }, [onPointerMove, onPointerUp]);

  const handleMinimize = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onMinimize();
  };

  const handleClose = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClose();
  };

  if (!open || minimized) return null;

  const style = isMobile
    ? {}
    : {
        width: size.w,
        height: size.h,
        maxWidth: `calc(100vw - ${PANEL_MARGIN * 2}px)`,
        maxHeight: `calc(100vh - ${PANEL_MARGIN * 2}px)`,
        ...(pos.x != null && pos.y != null
          ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' }
          : {
              right: PANEL_MARGIN,
              bottom: PANEL_BOTTOM_OFFSET,
              left: 'auto',
              top: 'auto',
            }),
      };

  return (
    <>
      {isMobile && (
        <div
          className="fixed inset-0 z-[58] bg-black/35"
          onClick={onClose}
          aria-hidden
          role="presentation"
        />
      )}
      <section
        ref={panelRef}
        className="chat-root chat-panel"
        style={style}
        role="dialog"
        aria-label="Chat"
      >
        <header
          className="chat-panel-header chat-panel-drag-handle"
          onPointerDown={onPointerDown}
        >
          <h2 className="chat-panel-title">{title}</h2>
          <div className="chat-panel-actions">
            <button
              type="button"
              className="chat-icon-btn"
              onClick={handleMinimize}
              aria-label="Minimize"
            >
              <Minus size={14} />
            </button>
            <button
              type="button"
              className="chat-icon-btn"
              onClick={handleClose}
              aria-label="Close"
            >
              <X size={14} />
            </button>
          </div>
        </header>
        {nav}
        <div className="chat-panel-body">{children}</div>
        <ChatToast toast={toast} />
      </section>
    </>
  );
}
