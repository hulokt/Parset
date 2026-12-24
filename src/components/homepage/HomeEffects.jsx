import { Component, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight } from '../ui/publicIcons';
import { routes } from '../../app/routes';

let canRender;
export function supportsGraphics() {
  if (canRender === undefined) {
    const context = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    canRender = Boolean(context);
    context?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return canRender;
}

/** True while the element is near the screen and the visitor has not asked for less motion. */
export function useVisualStage({ desktop = false } = {}) {
  const ref = useRef(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === 'undefined') return undefined;
    const query = window.matchMedia(`${desktop ? '(min-width: 760px) and ' : ''}(prefers-reduced-motion: no-preference)`);
    let near = false;
    const update = () => setActive(near && query.matches && supportsGraphics());
    const observer = new IntersectionObserver(([entry]) => { near = entry.isIntersecting; update(); }, { rootMargin: '120px 0px' });
    observer.observe(ref.current);
    query.addEventListener('change', update);
    return () => { observer.disconnect(); query.removeEventListener('change', update); };
  }, [desktop]);
  return [ref, active];
}

/** A picture that is allowed to fail: the page keeps its still version. */
export class Effect extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : <Suspense fallback={null}>{this.props.children}</Suspense>; }
}

/** Plays once when the element scrolls in. Content stays visible if the observer never runs. */
export function useEntered(threshold = .15) {
  const ref = useRef(null);
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (entered || !ref.current) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setEntered(true); return undefined; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting || entry.boundingClientRect.top < 0) { observer.disconnect(); setEntered(true); } }, { threshold });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [entered, threshold]);
  return [ref, entered];
}

export function Reveal({ as: Tag = 'div', effect = 'rise', delay = 0, className = '', style, children, ...props }) {
  const [ref, entered] = useEntered();
  return <Tag ref={ref} className={`reveal ${className}`} data-effect={effect} data-entered={entered} style={{ '--delay': `${delay}ms`, ...style }} {...props}>{children}</Tag>;
}

/** Each word comes into focus in turn. Screen readers get the plain sentence. With `atOnce` it starts with the page and needs no script. */
export function FocusText({ as: Tag = 'h2', text, delay = 0, step = 70, atOnce = false, ...props }) {
  const [ref, entered] = useEntered(.4);
  return <Tag ref={ref} className="focus-text" {...(atOnce ? { 'data-at-once': '' } : { 'data-entered': entered })} {...props}><span className="ps-sr">{text}</span><span aria-hidden="true">{text.split(' ').map((word, index) => <span key={index} className="focus-text__word" style={{ '--delay': `${delay + index * step}ms` }}>{word}{' '}</span>)}</span></Tag>;
}

/** A real link, so it works before any script does. Inside the app `onGo` takes over a plain click. */
export function GoLink({ to = routes.signup, onGo, ...props }) {
  return <a href={to} onClick={onGo && (event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); onGo(); })} {...props} />;
}

/** The arrow leaves on the right as a second one arrives from the left. */
export function HomeButton({ children, className = '', ...props }) {
  return <GoLink className={`home-btn home-btn--arrow ${className}`} {...props}><span>{children}</span><span className="home-btn__arrow" aria-hidden="true"><ArrowRight weight="bold" /><ArrowRight weight="bold" /></span></GoLink>;
}
