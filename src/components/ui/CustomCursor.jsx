import { useEffect, useRef, useState } from 'react';

/**
 * Section-aware custom cursor.
 * - A small filled dot that snaps to the mouse position immediately.
 * - A larger ring that follows with a smooth lag (lerp).
 * - Both change color as the cursor enters different page sections.
 * - Ring expands when hovering over interactive elements (buttons / links).
 * - Automatically hidden on touch/coarse-pointer devices.
 */

const SECTION_COLORS = {
  default:          '#0f172a',   // slate-900
  features:         '#3b82f6',   // blue-500
  'how-it-works':   '#6366f1',   // indigo-500
  testimonials:     '#f59e0b',   // amber-500
  faq:              '#10b981',   // emerald-500
  contact:          '#3b82f6',   // blue-500
};

// Check order matters — last section in DOM gets priority last, so list bottom-up
const SECTION_IDS = ['contact', 'faq', 'testimonials', 'how-it-works', 'features'];

export default function CustomCursor() {
  const dotRef  = useRef(null);
  const ringRef = useRef(null);
  const pos     = useRef({ mx: -300, my: -300, rx: -300, ry: -300 });

  const [color,   setColor]   = useState(SECTION_COLORS.default);
  const [hovered, setHovered] = useState(false);
  const [active,  setActive]  = useState(false);   // mouse-down press feedback
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const raf = { id: null };

    // Animation loop — ring lerps toward the dot
    const tick = () => {
      const { mx, my } = pos.current;
      pos.current.rx += (mx - pos.current.rx) * 0.12;
      pos.current.ry += (my - pos.current.ry) * 0.12;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate(${mx}px, ${my}px)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate(${pos.current.rx}px, ${pos.current.ry}px)`;
      }
      raf.id = requestAnimationFrame(tick);
    };
    raf.id = requestAnimationFrame(tick);

    const onMove = (e) => {
      pos.current.mx = e.clientX;
      pos.current.my = e.clientY;
      if (!visible) setVisible(true);

      // Detect which named section the cursor is inside
      let found = 'default';
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (el) {
          const { top, bottom } = el.getBoundingClientRect();
          if (e.clientY >= top && e.clientY <= bottom) {
            found = id;
            break;
          }
        }
      }
      setColor(SECTION_COLORS[found] ?? SECTION_COLORS.default);
    };

    const onOver = (e) => {
      setHovered(!!e.target.closest('button, a, [role="button"], input, textarea, label'));
    };
    const onOut  = () => setHovered(false);
    const onDown = () => setActive(true);
    const onUp   = () => setActive(false);

    document.addEventListener('mousemove',  onMove);
    document.addEventListener('mouseover',  onOver);
    document.addEventListener('mouseout',   onOut);
    document.addEventListener('mousedown',  onDown);
    document.addEventListener('mouseup',    onUp);
    document.body.style.cursor = 'none';
    document.documentElement.setAttribute('data-custom-cursor', 'true');

    return () => {
      cancelAnimationFrame(raf.id);
      document.removeEventListener('mousemove',  onMove);
      document.removeEventListener('mouseover',  onOver);
      document.removeEventListener('mouseout',   onOut);
      document.removeEventListener('mousedown',  onDown);
      document.removeEventListener('mouseup',    onUp);
      document.body.style.cursor = '';
      document.documentElement.removeAttribute('data-custom-cursor');
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  const dotSize  = active ? 5  : hovered ? 5  : 8;
  const ringSize = active ? 32 : hovered ? 54 : 40;

  return (
    <>
      {/* ── Dot ── */}
      <div
        ref={dotRef}
        style={{
          position:      'fixed',
          top:           0,
          left:          0,
          width:         dotSize,
          height:        dotSize,
          marginLeft:    -dotSize / 2,
          marginTop:     -dotSize / 2,
          borderRadius:  '50%',
          backgroundColor: color,
          pointerEvents: 'none',
          zIndex:        9999,
          willChange:    'transform',
          transform:     'translate(-300px, -300px)',
          transition:    'width 0.15s ease, height 0.15s ease, margin 0.15s ease, background-color 0.35s ease',
        }}
      />

      {/* ── Ring ── */}
      <div
        ref={ringRef}
        style={{
          position:        'fixed',
          top:             0,
          left:            0,
          width:           ringSize,
          height:          ringSize,
          marginLeft:      -ringSize / 2,
          marginTop:       -ringSize / 2,
          borderRadius:    '50%',
          border:          `1.5px solid ${color}`,
          backgroundColor: hovered ? `${color}18` : 'transparent',
          pointerEvents:   'none',
          zIndex:          9998,
          willChange:      'transform',
          transform:       'translate(-300px, -300px)',
          transition: [
            'width 0.22s ease',
            'height 0.22s ease',
            'margin 0.22s ease',
            'border-color 0.35s ease',
            'background-color 0.2s ease',
          ].join(', '),
        }}
      />
    </>
  );
}
