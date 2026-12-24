// The minimized call on every other page. It looks for a spot that covers nothing people need, and drops to a smaller size before it
// ever sits on an answer, a message box or a toolbar.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { routes } from '../../app/routes';
import { Maximize2, X } from '../../components/ui/icons';
import { useCalls } from './CallProvider';
import { CallButton, CallStatus, EndButton, MicButton, ScreenView } from './CallParts';
import { KEEP_CLEAR, placeMini } from './callState';
import { Faces } from './CallStrip';
import './calls.css';

const SIZES = { preview: { width: 268, height: 208 }, bar: { width: 268, height: 60 }, dot: { width: 60, height: 60 } };
const small = () => window.innerWidth < 640; // a phone has no room for a picture beside the page
const rects = own => [...document.querySelectorAll(KEEP_CLEAR)].filter(item => !own?.contains(item)).map(item => item.getBoundingClientRect()).filter(box => box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth);

export default function CallPill() {
  const { call, notice, people, voice, stages, expand, dismiss } = useCalls(), navigate = useNavigate(), root = useRef(null), wanted = useRef(null), drag = useRef(null);
  const [spot, setSpot] = useState(null), [held, setHeld] = useState(null), [hidden, setHidden] = useState(small), [open, setOpen] = useState(false), screen = voice.screen && !hidden;
  const settle = useCallback(() => {
    if (drag.current) return;
    const view = { width: window.innerWidth, height: window.innerHeight }, taken = rects(root.current);
    for (const kind of [...(screen ? ['preview'] : []), 'bar', 'dot']) {
      const size = SIZES[kind], place = placeMini({ ...size, view, taken, wanted: wanted.current });
      if (place.clear || kind === 'dot') { setSpot(old => old && old.kind === kind && old.left === place.left && old.top === place.top ? old : { kind, ...place }); return; }
    }
  }, [screen]);
  useLayoutEffect(() => { settle(); const timer = setInterval(settle, 700); window.addEventListener('resize', settle); return () => { clearInterval(timer); window.removeEventListener('resize', settle); }; }, [settle]);
  const [placed, setPlaced] = useState(false); useEffect(() => { const timer = setTimeout(() => setPlaced(true), 60); return () => clearTimeout(timer); }, []); // no slide in from the corner of the page
  useEffect(() => { setHidden(small()); }, [voice.screen?.id]);

  const down = event => { if (event.button > 0 || event.target.closest('button')) return; const box = root.current.getBoundingClientRect(); drag.current = { x: event.clientX - box.left, y: event.clientY - box.top }; root.current.setPointerCapture(event.pointerId); };
  const move = event => { if (drag.current) setHeld({ left: Math.min(window.innerWidth - 60, Math.max(0, event.clientX - drag.current.x)), top: Math.min(window.innerHeight - 60, Math.max(0, event.clientY - drag.current.y)) }); };
  const up = () => { if (!drag.current) return; drag.current = null; if (held) wanted.current = { x: held.left, y: held.top }; setHeld(null); settle(); };
  const full = () => { if (stages) { expand(); return; } expand(); navigate(call.room ? routes.studyRoom(call.id) : routes.messages); };
  const sharer = voice.screen && people.find(person => person.id === voice.screen.id), rest = people.filter(person => !person.me), shown = rest.length ? rest : people;
  if (!call && !notice) return null;
  const kind = spot?.kind === 'dot' && open ? 'bar' : spot?.kind ?? 'bar', { width, height } = SIZES[kind], at = held ?? spot ?? { left: -999, top: 0 };
  const left = Math.min(at.left, window.innerWidth - width - 8), top = Math.min(at.top, window.innerHeight - height - 8);
  return <aside ref={root} className="call-pill" data-kind={kind} data-held={held || !placed ? '' : undefined} aria-label="Call" style={{ width, height, transform: `translate(${left}px, ${top}px)` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    {!call ? <div className="call-pill__row"><CallStatus /><CallButton label="Close" icon={X} onClick={dismiss} /></div>
      : kind === 'dot' ? <button type="button" className="call-pill__dot" aria-label={`Call with ${call.title}. Show controls`} onClick={() => { setOpen(true); setTimeout(() => setOpen(false), 6000); }}><Faces people={shown.slice(0, 1)} size={44} /></button>
        : <>{kind === 'preview' && sharer && <div className="call-pill__screen"><ScreenView small stream={voice.screen.stream} name={sharer.name} /><span>{sharer.name}</span><button type="button" aria-label="Hide the shared screen" title="Hide" onClick={() => setHidden(true)}><X aria-hidden="true" /></button></div>}
          <div className="call-pill__row"><Faces people={shown.slice(0, 1)} size={34} /><div><strong>{call.title}</strong><CallStatus />{hidden && voice.screen && <button type="button" className="call-pill__show" onClick={() => setHidden(false)}>Show screen</button>}</div><MicButton /><CallButton label="Open the call" icon={Maximize2} onClick={full} /><EndButton /></div></>}
  </aside>;
}
