import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toYoutubeEmbedUrl } from '../../lib/youtubeUrl';

const FLOATING_WIDTH = 300;

const ResetCenterIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
    <rect x="5" y="5" width="14" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
    <path d="M12 9v6M9 12h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/**
 * Video explanation player: centered modal by default; drag the handle to float
 * (smaller, no dimmed backdrop) so the student can read the question while watching.
 */
const VideoExplanationModal = ({ isOpen, watchUrl, title = 'Video explanation', onClose }) => {
  const embedUrl = watchUrl ? toYoutubeEmbedUrl(watchUrl) : null;
  const [viewMode, setViewMode] = useState('centered');
  const [floatPos, setFloatPos] = useState({ left: 0, top: 0 });
  const dragRef = useRef({ active: false, startX: 0, startY: 0, originLeft: 0, originTop: 0 });
  const panelRef = useRef(null);

  const resetToCentered = useCallback(() => {
    setViewMode('centered');
    setFloatPos({ left: 0, top: 0 });
  }, []);

  useEffect(() => {
    if (isOpen) resetToCentered();
  }, [isOpen, resetToCentered]);

  useEffect(() => {
    if (!isOpen) return;
    const id = 'thinklytics-material-icons';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/icon?family=Material+Icons';
    document.head.appendChild(link);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    if (viewMode === 'centered') {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [isOpen, onClose, viewMode]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onMove = (event) => {
      if (!dragRef.current.active) return;
      const dx = event.clientX - dragRef.current.startX;
      const dy = event.clientY - dragRef.current.startY;
      setFloatPos({
        left: Math.max(8, Math.min(window.innerWidth - FLOATING_WIDTH - 8, dragRef.current.originLeft + dx)),
        top: Math.max(8, Math.min(window.innerHeight - 80, dragRef.current.originTop + dy)),
      });
    };
    const onUp = () => {
      dragRef.current.active = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [isOpen]);

  const handleDragStart = (event) => {
    event.preventDefault();
    const panel = panelRef.current;
    if (!panel) return;

    if (viewMode === 'centered') {
      const rect = panel.getBoundingClientRect();
      setViewMode('floating');
      setFloatPos({ left: rect.left, top: rect.top });
      dragRef.current.originLeft = rect.left;
      dragRef.current.originTop = rect.top;
    } else {
      dragRef.current.originLeft = floatPos.left;
      dragRef.current.originTop = floatPos.top;
    }

    dragRef.current.active = true;
    dragRef.current.startX = event.clientX;
    dragRef.current.startY = event.clientY;
  };

  if (!isOpen || !embedUrl) return null;

  const isCentered = viewMode === 'centered';
  const isFloating = viewMode === 'floating';

  const panelStyle = isFloating
    ? {
        position: 'fixed',
        left: floatPos.left,
        top: floatPos.top,
        width: FLOATING_WIDTH,
        maxWidth: `min(${FLOATING_WIDTH}px, calc(100vw - 16px))`,
        zIndex: 101,
      }
    : { position: 'relative', width: '100%', maxWidth: 'min(42rem, 100%)' };

  return (
    <div
      className={`fixed inset-0 z-[100] ${isCentered ? 'flex items-center justify-center p-4 sm:p-6' : ''}`}
      style={{
        background: isCentered ? 'rgba(22, 18, 14, 0.72)' : 'transparent',
        pointerEvents: isCentered ? 'auto' : 'none',
      }}
      onClick={(e) => isCentered && e.target === e.currentTarget && onClose?.()}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={panelRef}
        className={`video-explanation-panel overflow-hidden shadow-2xl ${isFloating ? 'rounded-xl' : 'rounded-2xl'}`}
        style={{
          background: 'var(--paper, #fffdf8)',
          border: '1px solid rgba(52, 42, 31, 0.14)',
          pointerEvents: 'auto',
          ...panelStyle,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-2 border-b px-2 py-2 sm:px-3"
          style={{ borderColor: 'rgba(52, 42, 31, 0.1)' }}
        >
          <button
            type="button"
            className="video-explanation-panel__drag-handle shrink-0 flex items-center justify-center rounded-md transition-colors"
            style={{
              width: 32,
              height: 32,
              color: 'var(--muted, #6b6458)',
              cursor: 'grab',
              touchAction: 'none',
            }}
            aria-label="Drag video to move"
            title="Drag to move"
            onPointerDown={handleDragStart}
          >
            <span className="material-icons" style={{ fontSize: 20 }} aria-hidden="true">
              open_with
            </span>
          </button>
          <h2
            className="text-xs sm:text-sm font-semibold m-0 truncate flex-1 min-w-0"
            style={{ fontFamily: 'var(--font-ui, system-ui)', color: 'var(--ink, #1c1914)' }}
          >
            {title}
          </h2>
          <div className="flex items-center gap-1 shrink-0">
            {isFloating && (
              <button
                type="button"
                onClick={resetToCentered}
                className="flex items-center gap-1 rounded-lg px-2 py-1 transition-colors"
                style={{ color: 'var(--muted, #6b6458)' }}
                aria-label="Center video"
                title="Center video"
              >
                <ResetCenterIcon />
                <span
                  className="hidden sm:inline text-[11px] font-medium"
                  style={{ fontFamily: 'var(--font-ui, system-ui)' }}
                >
                  Center
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2 py-1 transition-colors"
              style={{ color: 'var(--muted, #6b6458)' }}
              aria-label="Close video"
            >
              <span className="material-icons" style={{ fontSize: 18 }} aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>
        <div
          className="w-full bg-black"
          style={{ aspectRatio: isFloating ? '16 / 10' : '16 / 9' }}
        >
          <iframe
            title={title}
            src={`${embedUrl}?rel=0`}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
        {isFloating && (
          <p
            className="m-0 px-3 py-1.5 text-center text-[10px]"
            style={{ color: 'var(--muted)', fontFamily: 'var(--font-ui, system-ui)' }}
          >
            Drag the handle to move · Center returns to the middle
          </p>
        )}
      </div>
    </div>
  );
};

export default VideoExplanationModal;
