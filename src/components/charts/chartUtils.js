import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export const COLORS = {
  correct: { Hard: 'var(--ps-correct)', Medium: 'var(--ps-correct-2)', Easy: 'var(--ps-correct-3)', Unrated: 'var(--ps-correct-2)' },
  incorrect: { Hard: 'var(--ps-incorrect)', Medium: 'var(--ps-incorrect-2)', Easy: 'var(--ps-incorrect-3)', Unrated: 'var(--ps-incorrect-2)' },
  outcome: { correct: 'var(--ps-correct)', incorrect: 'var(--ps-incorrect)', unanswered: 'var(--ps-blank)', ungraded: 'var(--ps-ramp-2)' },
  difficulty: { Easy: 'var(--ps-correct)', Medium: 'var(--ps-medium)', Hard: 'var(--ps-incorrect)' },
};

export const zoneOf = value => value == null ? null : value < 60 ? 'low' : value <= 80 ? 'mid' : 'high';
export const ZONE_COLORS = { low: 'var(--ps-incorrect)', mid: 'var(--ps-medium)', high: 'var(--ps-correct)' };

/** Round axis top plus evenly spaced ticks, always whole numbers. */
export function axisTicks(max, count = 4) {
  if (!(max > 0)) return [0, 5, 10];
  const raw = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map(factor => factor * magnitude).find(value => value >= raw && Number.isInteger(value)) ?? Math.ceil(raw));
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, index) => index * step);
}
/** Clock-friendly ticks: 15s, 30s, 1m, 2m … */
export function timeTicks(max) {
  const step = [15, 30, 60, 120, 300, 600].find(value => max / value <= 5) ?? Math.ceil(max / 300) * 60;
  return Array.from({ length: Math.max(2, Math.ceil(max / step) + 1) }, (_, index) => index * step);
}
export const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

const parse = key => new Date(`${key}T12:00:00Z`);
export const dayLabel = (key, options = { month: 'short', day: 'numeric' }) => parse(key).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
export function periodLabel({ unit, start, end }, long = false) {
  if (unit === 'month') return dayLabel(start, long ? { month: 'long', year: 'numeric' } : { month: 'short' });
  if (!long) return dayLabel(start);
  if (unit === 'day') return dayLabel(start, { weekday: 'long', month: 'short', day: 'numeric' });
  return `${dayLabel(start)} to ${dayLabel(end)}`;
}

export const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True once the element has been seen. The entrance plays a single time, even if a skeleton came first. */
export function useSeen(threshold = .2) {
  const [node, ref] = useState(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !node) return undefined;
    if (typeof IntersectionObserver === 'undefined' || prefersReducedMotion()) { setSeen(true); return undefined; }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setSeen(true); observer.disconnect(); } }, { threshold });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, seen, threshold]);
  return [ref, seen];
}

/** Counts from the previous value to the next one. */
export function useCount(target, active = true, length = 650) {
  // The real number is in the prerendered page. In the browser it goes back to zero before anything is drawn, ready to count.
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useLayoutEffect(() => { if (!prefersReducedMotion()) { from.current = 0; setShown(0); } }, []);
  useEffect(() => {
    if (!active || target == null) return undefined;
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') { from.current = target; setShown(target); return undefined; }
    const start = performance.now(), origin = from.current ?? 0;
    let frame;
    const tick = now => {
      const progress = Math.min(1, (now - start) / length);
      const value = origin + (target - origin) * (1 - (1 - progress) ** 4);
      from.current = value;
      setShown(progress === 1 ? target : value);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active, length]);
  return target == null ? null : shown;
}

/**
 * Shared hover and keyboard behaviour for a set of marks: one tab stop, arrow keys to
 * move, Escape to dismiss, and the rectangle the tooltip should sit beside.
 */
export function useMarks(count, { columns = 1, onSelect } = {}) {
  const [active, setActive] = useState(null);
  const [stop, setStop] = useState(0);
  const refs = useRef([]);
  const show = useCallback((index, element) => setActive({ index, rect: element.getBoundingClientRect() }), []);
  const hide = useCallback(() => setActive(null), []);
  useEffect(() => {
    if (!active) return undefined;
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [active, hide]);
  const markProps = index => ({
    'data-mark': '',
    'data-dim': active && active.index !== index ? '' : undefined,
    ref: element => { refs.current[index] = element; },
    tabIndex: index === Math.min(stop, count - 1) ? 0 : -1,
    onPointerEnter: event => { if (event.pointerType !== 'touch') show(index, event.currentTarget); },
    onPointerLeave: event => { if (event.pointerType !== 'touch') hide(); },
    onFocus: event => { setStop(index); show(index, event.currentTarget); },
    onBlur: hide,
    onClick: event => { show(index, event.currentTarget); onSelect?.(index); },
    onKeyDown: event => {
      if (event.key === 'Escape') { hide(); return; }
      if (onSelect && (event.key === 'Enter' || event.key === ' ') && event.currentTarget.tagName !== 'BUTTON') { event.preventDefault(); onSelect(index); return; }
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[event.key];
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : step ? index + step : null;
      if (next == null || next < 0 || next >= count) return;
      event.preventDefault();
      refs.current[next]?.focus({ preventScroll: false });
    },
  });
  return { active, markProps, hide };
}
