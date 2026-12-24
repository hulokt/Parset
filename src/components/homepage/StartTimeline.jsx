import { useEffect, useRef, useState } from 'react';
import { FocusText, HomeButton } from './HomeEffects';

const STEPS = [
  ['Pick your SAT', 'Tell us if you have taken it before, add your scores if you have them, then choose a real test date and a goal.', 'date'],
  ['Get a plan to test day', 'Every session is laid out from today to your SAT, with full practice tests along the way. You can also skip this and open the Question Bank.', 'plan'],
  ['Finish a session', 'Each session is a short quiz with a clear reason behind it. Stop when you need to and pick up where you left off.', 'quiz'],
  ['Review and adapt', 'Look at what you missed, then let the plan update the sessions you have not started. You see the changes before they happen.', 'adapt'],
];
const Screen = ({ name, phone }) => <img src={`/images/homepage/start-${name}${phone ? '-phone' : ''}.webp?v=4`} alt="" width={phone ? 390 : 860} height={phone ? 440 : 720} loading="lazy" decoding="async" />;

/** The line fills as the page scrolls, and each point it reaches brings up the detail beside it. */
export default function StartTimeline({ onGetStarted }) {
  const list = useRef(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = list.current.getBoundingClientRect(), eye = window.innerHeight * .55;
      const nodes = [...list.current.querySelectorAll('.home-path__node')].map(node => { const at = node.getBoundingClientRect(); return at.top + at.height / 2; });
      list.current.style.setProperty('--fill', `${Math.min(box.height, Math.max(0, eye - box.top))}px`);
      setActive(Math.max(0, nodes.filter(top => top <= eye).length - 1));
    };
    const schedule = () => { frame ||= requestAnimationFrame(update); };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true }); window.addEventListener('resize', schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); };
  }, []);

  return <section className="home-section home-start" id="getting-started" aria-labelledby="start-title"><div className="home-wrap">
    <div className="home-split"><FocusText id="start-title" text="Getting started with Parset" /><p>The screens show an example student.</p></div>
    <div className="home-path">
      <ol ref={list}>{STEPS.map(([title, copy, screen], index) => <li key={title} data-state={index < active ? 'done' : index === active ? 'now' : 'next'}>
        <span className="home-path__node" aria-hidden="true" />
        <div className="home-path__copy"><h3>{title}</h3><p>{copy}</p>{index === STEPS.length - 1 && <HomeButton onGo={onGetStarted}>Start practicing</HomeButton>}</div>
        <div className="home-path__inline" aria-hidden="true"><Screen name={screen} phone /></div></li>)}</ol>
      <div className="home-path__stage" aria-hidden="true"><div>{STEPS.map(([title, , screen], index) => <div key={title} data-shown={index === active || undefined} data-past={index < active || undefined}><Screen name={screen} /></div>)}</div></div>
    </div>
  </div></section>;
}
