import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toYoutubeEmbedUrl } from '../../lib/youtubeUrl';
import { ArrowUpRight, Maximize2, Minimize, Minus, Play, X } from '../ui/icons';
import './videoWindow.css';

const BAR = 44, RATIO = 16 / 9, MIN_WIDTH = 260, EDGE = 8, STORAGE = 'parset:video-window';
const HANDLES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'];
const heightOf = width => Math.round(width / RATIO) + BAR;
const clamp = (value, low, high) => Math.min(Math.max(value, low), Math.max(low, high));

function limits() {
  const width = document.documentElement.clientWidth, height = window.innerHeight;
  return { width, height, max: Math.max(MIN_WIDTH, Math.min(width - EDGE * 2, (height - EDGE * 2 - BAR) * RATIO)) };
}

/** Keeps the whole window on screen, whatever size it was left at. */
function fit(frame) {
  const view = limits(), width = clamp(frame.width, Math.min(MIN_WIDTH, view.max), view.max);
  return { width, left: clamp(frame.left, EDGE, view.width - width - EDGE), top: clamp(frame.top, EDGE, view.height - heightOf(width) - EDGE) };
}

function firstFrame() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? localStorage.getItem('pesco:video-window'));
    if ([saved?.width, saved?.left, saved?.top].every(Number.isFinite)) return fit(saved);
  } catch { /* use the default place */ }
  const view = limits(), width = Math.min(460, view.max);
  return fit({ width, left: view.width - width - 24, top: view.height - heightOf(width) - 88 });
}

/**
 * The explanation video in its own small window. It never dims or blocks the page: the student can drag it
 * by the bar, resize it from any edge or corner, shrink it to its bar, or enlarge it, and keep working.
 */
export default function VideoWindow({ watchUrl, title = 'Video explanation', onClose, trigger }) {
  const [frame, setFrame] = useState(firstFrame);
  const [folded, setFolded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(frame), before = useRef(null), gesture = useRef(null), bar = useRef(null);
  const embed = toYoutubeEmbedUrl(watchUrl);
  latest.current = frame;
  const large = frame.width >= limits().max - 4;

  const settle = useCallback(next => {
    const placed = fit(next);
    setFrame(placed);
    try { localStorage.setItem(STORAGE, JSON.stringify(placed)); } catch { /* the place is not remembered */ }
  }, []);

  useLayoutEffect(() => {
    bar.current?.focus({ preventScroll: true });
    const opener = trigger?.current;
    return () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, [trigger]);

  useEffect(() => {
    const onResize = () => setFrame(current => fit(current));
    const onKey = event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('resize', onResize); window.removeEventListener('keydown', onKey, true); };
  }, [onClose]);

  const begin = edge => event => {
    if (event.button !== 0 || (edge === 'move' && event.target.closest('button, a'))) return;
    event.preventDefault();
    if (edge === 'move') bar.current.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { edge, x: event.clientX, y: event.clientY, from: latest.current };
    // The player would otherwise swallow the pointer as soon as it passes over the video.
    setBusy(true);
  };
  const during = event => {
    const active = gesture.current;
    if (!active) return;
    const { edge, from } = active, dx = event.clientX - active.x, dy = event.clientY - active.y;
    if (edge === 'move') {
      const view = limits();
      setFrame({ ...from, left: clamp(from.left + dx, EDGE, view.width - from.width - EDGE), top: clamp(from.top + dy, EDGE, view.height - (folded ? BAR : heightOf(from.width)) - EDGE) });
      return;
    }
    const wide = edge.includes('e') ? dx : edge.includes('w') ? -dx : null, tall = edge.includes('s') ? dy * RATIO : edge.includes('n') ? -dy * RATIO : null;
    const growth = wide == null ? tall : tall == null ? wide : Math.abs(wide) > Math.abs(tall) ? wide : tall;
    // The opposite edge stays where it is, so growth stops at the side of the screen.
    const view = limits(), right = from.left + from.width, bottom = from.top + heightOf(from.width);
    const across = edge.includes('w') ? right - EDGE : view.width - EDGE - from.left, down = edge.includes('n') ? bottom - EDGE : view.height - EDGE - from.top;
    const width = clamp(from.width + growth, Math.min(MIN_WIDTH, view.max), Math.min(across, (down - BAR) * RATIO));
    setFrame({ width, left: edge.includes('w') ? right - width : from.left, top: edge.includes('n') ? bottom - heightOf(width) : from.top });
  };
  const end = () => {
    if (!gesture.current) return;
    gesture.current = null;
    setBusy(false);
    if (!folded) settle(latest.current);
  };

  const toggleSize = () => {
    setFolded(false);
    if (large) { settle(before.current ?? { ...frame, width: 460 }); return; }
    before.current = frame;
    const view = limits(), width = view.max;
    setFrame(fit({ width, left: (view.width - width) / 2, top: (view.height - heightOf(width)) / 2 }));
  };
  const fold = () => { if (folded) setFrame(current => fit(current)); setFolded(value => !value); };
  const onArrow = event => {
    if (event.target !== bar.current) return;
    const step = event.altKey ? 4 : 24, [x, y] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key] ?? [];
    if (x == null) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.shiftKey) settle({ ...frame, width: frame.width + (x || -y) * step * 2 });
    else settle({ ...frame, left: frame.left + x * step, top: frame.top + y * step });
  };

  return createPortal(<section className="video-window" role="dialog" aria-label={title} data-busy={busy || undefined} data-folded={folded || undefined}
    style={{ width: folded ? Math.min(frame.width, 320) : frame.width, transform: `translate3d(${frame.left}px, ${frame.top}px, 0)` }} onPointerDown={event => event.stopPropagation()}>
    <header className="video-window__bar" onPointerDown={begin('move')} onPointerMove={during} onPointerUp={end} onPointerCancel={end} onDoubleClick={event => { if (!event.target.closest('button, a')) toggleSize(); }}>
      <div className="video-window__grip" ref={bar} tabIndex={0} role="group" aria-label={`${title}. Use the arrow keys to move the window, and Shift with the arrow keys to resize it.`} onKeyDown={onArrow}><span>{title}</span></div>
      {embed && <a href={watchUrl} target="_blank" rel="noopener noreferrer" aria-label="Open in YouTube" title="Open in YouTube"><ArrowUpRight aria-hidden="true" /></a>}
      <button type="button" onClick={fold} aria-expanded={!folded} aria-label={folded ? 'Show the video' : 'Fold the video away'} title={folded ? 'Show video' : 'Fold'}>{folded ? <Play aria-hidden="true" /> : <Minus aria-hidden="true" />}</button>
      <button type="button" onClick={toggleSize} aria-label={large && !folded ? 'Make the video smaller' : 'Make the video larger'} title={large && !folded ? 'Smaller' : 'Larger'}>{large && !folded ? <Minimize aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}</button>
      <button type="button" onClick={onClose} aria-label="Close video" title="Close"><X aria-hidden="true" /></button>
    </header>
    <div className="video-window__player" inert={folded ? '' : undefined}>{embed ? <>{!loaded && <span role="status">Loading video</span>}
      <iframe title={title} src={`${embed}?rel=0`} allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen onLoad={() => setLoaded(true)} /></> : <span role="status">This video is unavailable.</span>}</div>
    {!folded && HANDLES.map(edge => <i key={edge} data-edge={edge} aria-hidden="true" onPointerDown={begin(edge)} onPointerMove={during} onPointerUp={end} onPointerCancel={end} />)}
  </section>, trigger?.current?.closest('dialog[open]') || document.body);
}
