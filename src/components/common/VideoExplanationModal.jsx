import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Move, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { toYoutubeEmbedUrl } from '../../lib/youtubeUrl';


const FLOATING_WIDTH = 300;

const NEUTRAL_ICON = '#526078';



const ResetCenterIcon = () => (

  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">

    <rect x="5" y="5" width="14" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5" />

    <path d="M12 9v6M9 12h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />

  </svg>

);



/**

 * Video explanation player: centered modal by default; drag the handle to float

 * (smaller, no dimmed backdrop) so the student can read the question while watching.

 */

const VideoExplanationModal = ({ isOpen, watchUrl, title = 'Video explanation', onClose, trigger }) => {

  const embedUrl = watchUrl ? toYoutubeEmbedUrl(watchUrl) : null;

  const [viewMode, setViewMode] = useState('centered');
  const [loaded, setLoaded] = useState(false);

  const [floatPos, setFloatPos] = useState({ left: 0, top: 0 });

  const dragRef = useRef({ active: false, startX: 0, startY: 0, originLeft: 0, originTop: 0 });

  const panelRef = useRef(null);



  const resetToCentered = useCallback(() => {

    setViewMode('centered');

    setFloatPos({ left: 0, top: 0 });

  }, []);



  useEffect(() => {

    if (isOpen) {
      setLoaded(false);
      resetToCentered();
    }

  }, [isOpen, resetToCentered]);





  useEffect(() => {

    if (!isOpen) return undefined;

    const onKey = (e) => {

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
      if (e.key !== 'Tab' || viewMode !== 'centered') return;
      const controls = [...(panelRef.current?.querySelectorAll('button:not(:disabled), iframe') || [])];
      if (!controls.length) return;
      if (!controls.includes(document.activeElement) || document.activeElement === (e.shiftKey ? controls[0] : controls.at(-1))) {
        e.preventDefault();
        (e.shiftKey ? controls.at(-1) : controls[0]).focus();
      }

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
    if (!isOpen) return;
    const opener = trigger?.current || document.activeElement;
    panelRef.current?.querySelector('[aria-label="Close video"]')?.focus();
    return () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, [isOpen, trigger]);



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



  if (!isOpen) return null;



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

    : { position: 'relative', width: '100%', maxWidth: 'min(48rem, 100%, calc((100dvh - 98px) * 16 / 9))' };



  const neutralIconBtnStyle = {

    color: NEUTRAL_ICON,

    background: 'transparent',

    border: 'none',

    padding: '4px',

    cursor: 'pointer',

    lineHeight: 0,

  };



  return createPortal(
    <div

      className={`study-surface study-video fixed inset-0 z-[210] ${isCentered ? 'flex items-center justify-center p-4 sm:p-6' : ''}`}

      style={{

        background: isCentered ? 'rgba(32, 33, 36, 0.43)' : 'transparent',

        pointerEvents: isCentered ? 'auto' : 'none',

      }}

      onClick={(e) => isCentered && e.target === e.currentTarget && onClose?.()}

      role="dialog"

      aria-modal={isCentered || undefined}

      aria-label={title}

    >

      <div

        ref={panelRef}

        className="video-explanation-panel overflow-hidden"

        style={{

          background: 'var(--paper, #fffdf8)',

          border: '1px solid rgba(52, 42, 31, 0.14)',

          pointerEvents: 'auto',

          ...panelStyle,

        }}

        onClick={(e) => e.stopPropagation()}

      >

        <div

          className="video-explanation-panel__header flex items-center gap-1.5 border-b px-2 py-1.5 sm:px-2.5"

          style={{ borderColor: 'rgba(52, 42, 31, 0.1)' }}

        >

          <button

            type="button"

            className="video-explanation-panel__drag-handle shrink-0"

            style={{

              ...neutralIconBtnStyle,

              cursor: 'grab',

              touchAction: 'none',

            }}

            aria-label="Float video or drag to move"

            title="Drag to move"

            onPointerDown={handleDragStart}
            onClick={(event) => {
              if (event.detail !== 0 || isFloating) return;
              const rect = panelRef.current?.getBoundingClientRect();
              if (!rect) return;
              setFloatPos({ left: Math.max(8, Math.min(rect.left, window.innerWidth - FLOATING_WIDTH - 8)), top: rect.top });
              setViewMode('floating');
            }}

          >

            <Move size={16} className="video-explanation-panel__icon" aria-hidden="true" />

          </button>

          <h2

            className="video-explanation-panel__title m-0 truncate flex-1 min-w-0 text-[11px] font-medium"

            style={{ fontFamily: 'var(--font-ui, system-ui)', color: 'var(--ink, #1c1914)' }}

          >

            {title}

          </h2>

          <div className="flex items-center gap-0.5 shrink-0">

            {isFloating && (

              <button

                type="button"

                onClick={resetToCentered}

                style={neutralIconBtnStyle}

                aria-label="Center video"

                title="Center video"

              >

                <ResetCenterIcon />

              </button>

            )}

            <button

              type="button"

              onClick={onClose}

              style={neutralIconBtnStyle}

              aria-label="Close video"

              title="Close"

            >

              <X size={16} className="video-explanation-panel__icon" aria-hidden="true" />

            </button>

          </div>

        </div>

        <div

          className="study-video-frame"

          style={{ aspectRatio: '16 / 9' }}

        >

          {embedUrl ? <>
          {!loaded && <span role="status">Loading video…</span>}
          <iframe

            title={title}

            src={`${embedUrl}?rel=0`}

            className="h-full w-full border-0"

            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
            onLoad={() => setLoaded(true)}

            allowFullScreen

          />
          </> : <span role="status">This video is unavailable.</span>}

        </div>

      </div>

    </div>,
    trigger?.current?.closest('dialog[open]') || document.body,
  );
};



export default VideoExplanationModal;

