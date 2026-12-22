import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from '../ui/icons';
import { FocusText } from './HomeEffects';
import Screen from './Screen';

const SCREENS = [
  ['drills', 'Practice Drills', 'Start on a weak skill, or mix both sections.', 'Practice Drills with three drill cards and recommended skills'],
  ['quiz', 'Test screen', 'Highlight, cross out choices, and mark questions for review.', 'A reading question with one choice selected and one crossed out'],
  ['result', 'Quiz results', 'See your score, the skills behind it, and your pace.', 'A finished quiz with accuracy by skill and difficulty'],
  ['history', 'Quiz History', 'Reopen any session, or pick up where you stopped.', 'A list of finished and unfinished quizzes'],
  ['rank', 'My Rank', 'Earn points as you practice and climb from Rookie to Legend.', 'The rank page with level and milestones'],
];
const last = SCREENS.length - 1, PINNED = '(min-width: 840px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)';

/** On wide screens the section holds still while the page scroll moves the row. Elsewhere the row is swiped. */
export default function ProductGallery() {
  const rail = useRef(null), panel = useRef(null), track = useRef(null), pinned = useRef(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const media = window.matchMedia(PINNED), row = track.current;
    let frame = 0;
    const update = () => {
      frame = 0;
      pinned.current = media.matches;
      const width = row.scrollWidth - row.clientWidth;
      let progress = width > 0 ? row.scrollLeft / width : 0;
      if (media.matches) {
        const travel = rail.current.offsetHeight - panel.current.offsetHeight;
        progress = Math.min(1, Math.max(0, -rail.current.getBoundingClientRect().top / travel));
        row.scrollLeft = progress * width;
      }
      panel.current.style.setProperty('--progress', progress);
      setIndex(Math.round(progress * last));
    };
    const schedule = () => { frame ||= requestAnimationFrame(update); };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true }); row.addEventListener('scroll', schedule, { passive: true }); window.addEventListener('resize', schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); row.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); };
  }, []);

  function goTo(target) {
    const share = Math.min(last, Math.max(0, target)) / last, behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (pinned.current) window.scrollTo({ top: rail.current.getBoundingClientRect().top + window.scrollY + share * (rail.current.offsetHeight - panel.current.offsetHeight), behavior });
    else track.current.scrollTo({ left: share * (track.current.scrollWidth - track.current.clientWidth), behavior });
  }

  const [, title, text] = SCREENS[index];
  return <section className="home-gallery" id="product-gallery" ref={rail} aria-labelledby="gallery-title" style={{ '--screens': SCREENS.length }}><div className="home-gallery__panel" ref={panel}>
    <div className="home-wrap home-gallery__head"><FocusText id="gallery-title" text="Inside Parset" /><a href="#getting-started">Skip gallery</a></div>
    <div className="home-gallery__track" ref={track}>{SCREENS.map(([name, , , alt]) => <div key={name} className="home-gallery__slide" data-screen={name}><Screen name={name} alt={alt} /></div>)}</div>
    <div className="home-wrap home-gallery__foot"><div key={index}><h3>{title}</h3><p>{text}</p></div>
      <div className="home-arrows"><button type="button" aria-label="Previous screen" disabled={index === 0} onClick={() => goTo(index - 1)}><ArrowLeft aria-hidden="true" /></button><span aria-live="polite">{index + 1} of {last + 1}</span><button type="button" aria-label="Next screen" disabled={index === last} onClick={() => goTo(index + 1)}><ArrowRight aria-hidden="true" /></button></div></div>
    <div className="home-gallery__bar" aria-hidden="true"><i /></div>
  </div></section>;
}
