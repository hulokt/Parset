// Draggable, resizable shell for the chat UI (hidden on quiz routes).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, PictureInPicture2, X } from '../../components/ui/icons';
import { Button, IconButton } from '../../components/ui/controls';
import { motion, useReducedMotion } from 'motion/react';
import ChatToast from './ChatToast';
import './chat.css';

const DEFAULT_W = 420;
const DEFAULT_H = 600;
const PANEL_MARGIN = 24;

export default function ChatPanel({
  open,
  expanded,
  onExpand,
  onMinimise,
  onClose,
  title,
  nav,
  inboxView,
  conversationList,
  children,
  toast,
}) {
  const panelRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, startLeft: 0, startTop: 0 });
  const [pos, setPos] = useState({ x: null, y: null });
  const reduceMotion = useReducedMotion();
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
      if (expanded) return;
      const w = panelRef.current?.offsetWidth ?? DEFAULT_W;
      const h = panelRef.current?.offsetHeight ?? DEFAULT_H;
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
  }, [expanded]);

  useEffect(() => {
    if (open && !isMobile) {
      anchorBottomRight();
    }
  }, [open, isMobile, anchorBottomRight]);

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
    if (isMobile || expanded) return;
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
  }, [isMobile, expanded, pos, onPointerMove, onPointerUp]);

  useEffect(() => () => {
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);
  }, [onPointerMove, onPointerUp]);

  const handleClose = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClose();
  };

  useEffect(() => {
    if (!open || expanded) return undefined;
    const opener = document.activeElement;
    panelRef.current?.querySelector('[data-chat-close]')?.focus({ preventScroll: true });
    return () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, [open, expanded]);

  // Small screens only get the full page.
  if (!open || (isMobile && !expanded)) return null;

  const handleKeyDown = event => {
    if (!event.defaultPrevented && event.key === 'Escape' && !expanded) handleClose(event);
  };

  const style = expanded
    ? {}
    : {
        width: DEFAULT_W,
        height: DEFAULT_H,
        maxWidth: `calc(100vw - ${PANEL_MARGIN * 2}px)`,
        maxHeight: `calc(100dvh - ${PANEL_MARGIN * 2}px)`,
        ...(pos.x != null && pos.y != null
          ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' }
          : {
              right: PANEL_MARGIN,
              bottom: PANEL_MARGIN,
              left: 'auto',
              top: 'auto',
            }),
      };

  return (
    <>
      <motion.section
        ref={panelRef}
        layout={!reduceMotion && !dragRef.current.active && !isMobile}
        transition={{ layout: { duration: 0.26, ease: [0.22, 1, 0.36, 1] } }}
        className={`chat-root chat-panel${expanded ? ' chat-panel-expanded' : ''}`}
        style={style}
        role={expanded ? 'region' : 'dialog'}
        aria-label="Messages"
        onKeyDown={handleKeyDown}
      >
        <header
          className="chat-panel-header chat-panel-drag-handle"
          onPointerDown={onPointerDown}
        >
          {expanded ? <h1 className="ps-title chat-page-title">Messages</h1> : <h2 className="chat-panel-title">{title}</h2>}
          <div className="chat-panel-actions">
            {expanded
              ? !isMobile && <Button variant="ghost" size="sm" icon={PictureInPicture2} onClick={onMinimise}>Minimise</Button>
              : <><IconButton label="Open full page" icon={Maximize2} onClick={onExpand} /><IconButton label="Close" icon={X} onClick={handleClose} data-chat-close /></>}
          </div>
        </header>
        {nav}
        <div className={`chat-panel-workspace${expanded && inboxView ? ' chat-panel-workspace--inbox' : ''}`}>
          {expanded && conversationList && <aside className="chat-conversation-rail" aria-label="Conversations">{conversationList}</aside>}
          <div className="chat-panel-body">{children}</div>
          {expanded && inboxView && <div className="chat-workspace-empty">
            <h3>Select a conversation</h3><p>Choose someone on the left, or start a new chat.</p>
          </div>}
        </div>
        <ChatToast toast={toast} />
      </motion.section>
    </>
  );
}
