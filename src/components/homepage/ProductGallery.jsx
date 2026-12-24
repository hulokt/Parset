import { lazy, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, ArrowRight } from '../ui/publicIcons';
import { Effect, FocusText, supportsGraphics } from './HomeEffects';
import Screen from './Screen';

const FlexCarousel = lazy(() => import('./vendor/FlexCarousel'));
const root = `${import.meta.env.BASE_URL}images/homepage/gallery-`;
const SCENES = [
  ['today', 'Open to today’s session', 'Home shows what to do now, why it was chosen, and how far you are on the way to test day.', 'Home with the next session and the path to test day'],
  ['analytics', 'Know where you stand', 'Accuracy, pace and study time over any period, down to the single topics that need work.', 'Analytics with accuracy by topic, practice by week and pace'],
  ['quiz', 'Practice on a real test screen', 'Highlight, cross out choices, and mark questions to come back to.', 'A reading question with a highlighted line, one choice selected and one crossed out'],
  ['result', 'See what the quiz showed', 'Your accuracy by skill and difficulty, and where the time went.', 'A finished quiz with accuracy by skill and difficulty'],
  ['review', 'Go back to what you missed', 'Every missed question is kept by topic until you are ready to try it again.', 'Review Mistakes with missed questions grouped by topic'],
  ['messages', 'Keep your study group close', 'Message friends and groups, send a picture of your working, and start a session from the same chat.', 'Messages with a list of friends and an open conversation'],
  ['room', 'Work through one with a friend', 'See each other’s picks and highlights as they happen, talk it over, then reveal the answer together.', 'A shared study room with one question, two people’s answers and their chat'],
  ['call', 'Call, and share your screen', 'Call a friend or a group from Messages. Share your screen from a computer when it is easier to show than to explain.', 'A call in Messages with a shared screen showing a question'],
];
const last = SCENES.length - 1, picture = name => `${root}${name}.webp?v=4`;
const ITEMS = SCENES.map(([name, title, , alt]) => ({ src: picture(name), width: 1800, height: 1125, title, alt }));
const PINNED = '(min-width: 900px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)';
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
/** Each scene holds still for most of its share of the scroll and moves in the middle of it. */
const settle = position => { const whole = Math.floor(position), part = clamp((position - whole - .28) / .44, 0, 1); return whole + part * part * (3 - 2 * part); };

const watchPinned = change => { const query = window.matchMedia(PINNED); query.addEventListener('change', change); return () => query.removeEventListener('change', change); };
/** The prerendered page has the plain row. homeStories.css keeps the pinned height free for it, so nothing moves when it changes. */
function usePinned() {
  return useSyncExternalStore(watchPinned, () => window.matchMedia(PINNED).matches, () => false);
}

/** Captions share one spot. All of them stay readable by a screen reader, whichever is showing. */
const Captions = ({ index }) => <ol className="home-gallery__captions">{SCENES.map(([name, title, text], at) => <li key={name} data-on={at === index || undefined} aria-current={at === index ? 'step' : undefined}><h3>{title}</h3><p>{text}</p></li>)}</ol>;
const Controls = ({ index, go }) => <div className="home-arrows"><button type="button" aria-label="Previous scene" disabled={index === 0} onClick={() => go(index - 1)}><ArrowLeft aria-hidden="true" /></button>
  <span className="home-pips">{SCENES.map(([name, title], at) => <button key={name} type="button" aria-label={title} aria-current={at === index ? 'step' : undefined} onClick={() => go(at)} />)}</span>
  <button type="button" aria-label="Next scene" disabled={index === last} onClick={() => go(index + 1)}><ArrowRight aria-hidden="true" /></button></div>;

const Watch = () => <a href="/tutorials/getting-started/">One-minute video</a>;

/**
 * The stage sticks while the section scrolls past. The page's own scroll position decides the scene, and the
 * buttons only scroll the page, so the two can never disagree. Plain pictures are always underneath: the bending
 * carousel replaces them once every picture is on the graphics card, and they return if it is ever lost.
 */
function PinnedStory() {
  const section = useRef(null), controls = useRef(null), at = useRef(null);
  const [index, setIndex] = useState(0), [near, setNear] = useState(false), [bending, setBending] = useState(false);
  const paint = useCallback(() => { if (at.current != null) controls.current?.seek(at.current); }, []);

  useEffect(() => {
    let frame = 0, before = 0;
    const read = () => { const box = section.current.getBoundingClientRect(), run = box.height - window.innerHeight; return run > 0 ? clamp(-box.top / run, 0, 1) * last : 0; };
    const step = now => {
      frame = 0;
      const position = read(), goal = settle(position), passed = Math.min(64, now - (before || now - 16));
      setIndex(Math.round(position));
      at.current = at.current == null ? goal : at.current + (goal - at.current) * (1 - Math.exp(-passed / 110));
      if (Math.abs(goal - at.current) < .001) { at.current = goal; before = 0; } else { before = now; frame = requestAnimationFrame(step); }
      paint();
    };
    const wake = () => { frame ||= requestAnimationFrame(step); };
    const close = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setNear(true); close.disconnect(); } }, { rootMargin: '100% 0px' });
    close.observe(section.current); wake();
    window.addEventListener('scroll', wake, { passive: true }); window.addEventListener('resize', wake);
    return () => { cancelAnimationFrame(frame); close.disconnect(); window.removeEventListener('scroll', wake); window.removeEventListener('resize', wake); };
  }, [paint]);

  const go = scene => { const box = section.current.getBoundingClientRect(); window.scrollTo({ top: box.top + window.scrollY + (box.height - window.innerHeight) * clamp(scene, 0, last) / last }); };
  // Its pictures fade in for a moment after they load, so the still one stays until that is over.
  const swap = useRef(0);
  const onReady = useCallback(ready => { paint(); clearTimeout(swap.current); if (ready) swap.current = setTimeout(() => setBending(true), 700); else setBending(false); }, [paint]);
  useEffect(() => () => clearTimeout(swap.current), []);

  return <section className="home-gallery" id="product-gallery" aria-labelledby="gallery-title" ref={section} data-pinned data-screen={SCENES[index][0]} style={{ '--scenes': last }}>
    <div className="home-gallery__pin">
      <div className="home-wrap home-gallery__head"><FocusText id="gallery-title" text="Inside Parset" /><p><Watch /><a href="#getting-started">Skip Inside Parset</a></p></div>
      <div className="home-gallery__stage" data-bending={bending || undefined}>
        <div className="home-gallery__stills">{SCENES.map(([name, , , alt], scene) => (near ? Math.abs(scene - index) < 2 : scene === index) && <img key={name} src={picture(name)} width={1800} height={1125} alt={scene === index ? `${alt}. Sample data.` : ''} data-on={scene === index || undefined} loading={near ? undefined : 'lazy'} decoding="async" draggable={false} />)}</div>
        {near && supportsGraphics() && <div className="home-gallery__bend" aria-hidden="true" inert=""><Effect><FlexCarousel items={ITEMS} loop={false} preset="liquid" intro="none" cardHeight={.86} gap={36} radius={20} squeeze={.12} bend={.19} reach={.34} dispersion={.4}
          captions={false} focusOnClick={false} initialIndex={index} controlsRef={controls} onReady={onReady} /></Effect></div>}
      </div>
      <div className="home-wrap home-gallery__foot"><Captions index={index} /><Controls index={index} go={go} /></div>
    </div>
  </section>;
}

/** Phones, short windows and reduced motion: a row to swipe through, with nothing pinned. */
function SwipeStory() {
  const track = useRef(null), [index, setIndex] = useState(0);
  useEffect(() => {
    const row = track.current, update = () => { const width = row.scrollWidth - row.clientWidth; setIndex(width > 0 ? Math.round(row.scrollLeft / width * last) : 0); };
    row.addEventListener('scroll', update, { passive: true });
    return () => row.removeEventListener('scroll', update);
  }, []);
  const go = scene => { const row = track.current; row.scrollTo({ left: clamp(scene, 0, last) / last * (row.scrollWidth - row.clientWidth), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  return <section className="home-gallery" id="product-gallery" aria-labelledby="gallery-title" data-screen={SCENES[index][0]}>
    <div className="home-wrap home-gallery__head"><FocusText id="gallery-title" text="Inside Parset" /><p><Watch /></p></div>
    <div className="home-gallery__track" ref={track} tabIndex={0} role="group" aria-label="Product scenes">{SCENES.map(([name, , , alt]) => <div key={name} className="home-gallery__slide"><Screen name={name} alt={alt} /></div>)}</div>
    <div className="home-wrap home-gallery__foot"><Captions index={index} /><Controls index={index} go={go} /></div>
  </section>;
}

export default function ProductGallery() { return usePinned() ? <PinnedStory /> : <SwipeStory />; }
