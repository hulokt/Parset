import { lazy, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Pause, Play, Plus, Star } from '../ui/icons';
import { routes } from '../../app/routes';
import { ActivityGrid, ChartCard, OutcomeLegend, PaceLegend, PaceRange, StackedOutcomeBars, TimeDonut, ZoneTrack } from '../charts';
import { sample } from '../charts/sampleData';
import { testimonials } from '../../publicSite/testimonials';
import { admissionsPolicies } from './academicAssets';
import { academicPhotos } from './homepageAssets';
import { Effect, FocusText, Reveal, useVisualStage } from './HomeEffects';
import PracticeExample from './PracticeExample';
import ProductGallery from './ProductGallery';
import Screen from './Screen';

const CrystalizedBall = lazy(() => import('./vendor/CrystalizedBall'));

const TOOLS = [
  ['bank', 'Practice', 'Build custom quizzes from questions filtered by section, skill, and difficulty.', 'Question Bank with two questions selected for a quiz'],
  ['review', 'Review', 'Revisit missed questions or turn a set of mistakes into a new quiz.', 'Review Mistakes with totals by topic and a list of missed questions'],
  ['explain', 'Understand', 'Compare your answer with the explanation after a quiz.', 'A missed question with the correct choice and its explanation'],
  ['analytics', 'Analyze', 'Compare accuracy by SAT section, domain, and question type.', 'Analytics with answers over time, pacing and topics'],
  ['calendar', 'Plan', 'Schedule practice and keep notes on what you want to revisit.', 'A month of finished and planned practice'],
];
const TURN = 6000;

/** Turns by itself until the visitor points at it, focuses it or picks a tool. */
function StudyTools() {
  const [selected, setSelected] = useState(0), [chosen, setChosen] = useState(false), [held, setHeld] = useState(false), [visible, setVisible] = useState(false), [motion, setMotion] = useState(false);
  const tabs = useRef(null), stage = useRef(null), [view, , detail] = TOOLS[selected];
  const running = motion && visible && !chosen && !held;

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const query = window.matchMedia('(prefers-reduced-motion: no-preference)'), update = () => setMotion(query.matches);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .45 });
    observer.observe(stage.current); update(); query.addEventListener('change', update);
    return () => { observer.disconnect(); query.removeEventListener('change', update); };
  }, []);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setTimeout(() => setSelected(value => (value + 1) % TOOLS.length), TURN);
    return () => clearTimeout(timer);
  }, [running, selected]);

  const choose = index => { setSelected(index); setChosen(true); };
  const onKeyDown = event => {
    const next = { ArrowRight: selected + 1, ArrowLeft: selected - 1, Home: 0, End: TOOLS.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = (next + TOOLS.length) % TOOLS.length;
    choose(index);
    tabs.current.children[index].focus();
  };
  return <section className="home-section" id="study-loop" aria-labelledby="tools-title"><div className="home-wrap">
    <FocusText id="tools-title" text="Explore your SAT study tools" />
    <div className="home-tools" onPointerEnter={event => setHeld(event.pointerType === 'mouse')} onPointerLeave={() => setHeld(false)} onFocusCapture={() => setHeld(true)} onBlurCapture={() => setHeld(false)}>
      <div className="home-tabs" role="tablist" aria-label="Study tools" ref={tabs} onKeyDown={onKeyDown} style={{ '--turn': `${TURN}ms` }}>{TOOLS.map(([key, name, text], index) => <button key={key} type="button" role="tab" id={`tool-${key}`} aria-label={name} aria-selected={index === selected} aria-controls="tool-panel" tabIndex={index === selected ? 0 : -1} data-running={(index === selected && running) || undefined} onClick={() => choose(index)}><b>{name}</b><span>{text}</span></button>)}</div>
      <p className="home-tools__detail" aria-live={running ? 'off' : 'polite'}>{detail}</p>
      <Reveal className="home-tools__stage"><div role="tabpanel" id="tool-panel" aria-labelledby={`tool-${view}`} tabIndex={0} ref={stage}>{TOOLS.map(([key, , , alt], index) => <Screen key={key} name={key} alt={alt} aria-hidden={index !== selected} data-shown={index === selected || undefined} />)}</div>
        {motion && <button type="button" className="home-round" aria-label={chosen ? 'Turn through the tools automatically' : 'Stop turning automatically'} onClick={() => setChosen(!chosen)}>{chosen ? <Play weight="fill" aria-hidden="true" /> : <Pause weight="fill" aria-hidden="true" />}</button>}</Reveal>
    </div>
  </div></section>;
}

const SPARKS = Array.from({ length: 64 }, (_, index) => { const angle = index * Math.PI * (3 - Math.sqrt(5)), radius = 144 * Math.sqrt((index + .5) / 64); return [230 + Math.cos(angle) * radius, 230 + Math.sin(angle) * radius, .9 + index % 7 * .23, .34 + index % 5 * .11]; });
const SKILLS = [['Reading & Writing', sample.reading], ['Math', sample.math]], NEXT = [...sample.reading, ...sample.math].sort((a, b) => a.value - b.value)[0];
/** The particle sphere, with a still drawing underneath for browsers that cannot run it. */
function SkillSphere() {
  const [stage, animate] = useVisualStage();
  return <Reveal className="home-sphere" effect="focus">
    <div className="home-sphere__ball" ref={stage} aria-hidden="true"><svg viewBox="0 0 460 460" data-hidden={animate || undefined}><circle cx="230" cy="230" r="154" fill="none" stroke="#cdbd98" />{SPARKS.map(([x, y, radius, opacity], index) => <circle key={index} cx={x} cy={y} r={radius} opacity={opacity} fill="#f3e7cb" />)}</svg>
      {animate && <Effect><CrystalizedBall preset="abyss" color="#f1dfb6" size={.82} particleCount={9000} strands={5} speed={.5} haze={.3} glow={.5} hoverStrength={.45} /></Effect>}</div>
    <div className="home-sphere__copy"><h3>Every skill, one picture</h3><p>Accuracy by domain and question type gathers as you practice, so the skill that needs you next is never hard to find.</p>
      <div className="home-skills">{SKILLS.map(([section, items]) => <div key={section}><h4>{section}</h4><ul>{items.map(item => <li key={item.name} data-next={item === NEXT || undefined}><span>{item.name}{item === NEXT && <small>Practice this next</small>}</span><b>{item.value}<small>%</small></b><i aria-hidden="true" style={{ '--value': item.value / 100 }} /></li>)}</ul></div>)}</div></div></Reveal>;
}

function Performance() {
  const time = sample.time;
  return <section className="home-section" id="performance" aria-labelledby="performance-title"><div className="home-wrap">
    <div className="home-split"><FocusText id="performance-title" text="Track your SAT performance" /><p>Every quiz adds to one picture of your accuracy, pace and habits. Shown here with sample data.</p></div>
    <div className="home-charts">
      <ChartCard heading="h3" className="home-charts__main" title="Know exactly where you stand" caption="See weekly activity, accuracy by topic, and time by difficulty, so you know what to practice."><StackedOutcomeBars periods={sample.periods} height={190} /><div className="home-charts__legend"><OutcomeLegend /></div>
        <div className="home-charts__pair">{[sample.reading, sample.math].map((items, index) => <div key={index}>{items.map(item => <ZoneTrack key={item.name} {...item} />)}<TimeDonut mean={time.mean + (index ? 14 : -9)} levels={time.levels.map(level => ({ ...level, mean: level.mean + (index ? 14 : -9) }))} /></div>)}</div></ChartCard>
      <ChartCard heading="h3" title="See how you pace" caption="Compare your time per question with the time the SAT allows."><PaceRange periods={sample.periods.slice(-8)} target={71} height={160} /><div className="home-charts__legend"><PaceLegend target={71} /></div></ChartCard>
      <ChartCard heading="h3" title="Track your daily activity" caption="See how daily practice adds up over time."><ActivityGrid days={sample.days} today={sample.today} /></ChartCard>
    </div>
    <SkillSphere />
  </div></section>;
}

const STEPS = [
  ['step-choose', 'bank', 'Choose your questions', 'Search or filter by section, domain, question type, and difficulty, then select the questions you want in a quiz.', 'The Question Bank with filters and two questions selected'],
  ['step-timed', 'quiz', 'Take a timed quiz', 'Eliminate answers and flag questions as you go. Pause and resume as needed, then review explanations and results.', 'The test screen with one choice selected and one crossed out'],
  ['step-coach', 'coach', 'See what to practice next', 'Read a coaching report on the quiz you just finished, then start a drill on the skill that cost you points.', 'A coaching report beside accuracy before and after the quiz'],
  ['step-plan', 'calendar', 'Plan the next session', 'Schedule practice on your calendar and add notes on what to revisit.', 'The study calendar with planned sessions and notes'],
];

const GettingStarted = () => <section className="home-section home-start" id="getting-started" aria-labelledby="start-title"><div className="home-wrap">
  <FocusText id="start-title" text="Getting started with Parset" />
  <ol>{STEPS.map(([view, phone, title, copy, alt]) => <Reveal as="li" key={view}><div><h3>{title}</h3><p>{copy}</p></div><Screen name={view} phone={phone} alt={alt} plain /></Reveal>)}</ol>
</div></section>;

const Photo = ({ photo, className }) => <figure className={className}><Reveal effect="focus"><img src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} loading="lazy" decoding="async" /></Reveal><figcaption><a href={photo.source}>Photo by {photo.author}</a></figcaption></figure>;

const TestDay = () => <section className="home-section home-day" id="college-prep" aria-labelledby="day-title"><div className="home-wrap">
  <div className="home-day__grid"><div className="home-day__copy"><FocusText id="day-title" text="From practice to test day." /><p>Review missed questions after each quiz and return to the topics that need more practice.</p><Photo photo={academicPhotos.library} /></div><Photo photo={academicPhotos.study} className="home-day__main" /></div>
  <Schools />
</div></section>;

const SchoolList = ({ copy }) => <ul aria-hidden={copy || undefined}>{admissionsPolicies.map(({ name, url }) => <li key={name}><a href={url} target="_blank" rel="noopener noreferrer" tabIndex={copy ? -1 : undefined}>{name}<ArrowUpRight aria-hidden="true" /></a></li>)}</ul>;
function Schools() {
  const [stopped, setStopped] = useState(false);
  return <div className="home-schools"><div className="home-schools__head"><h3>SAT scores in college admissions</h3><button type="button" className="home-round" aria-label={stopped ? 'Resume the list' : 'Pause the list'} onClick={() => setStopped(!stopped)}>{stopped ? <Play weight="fill" aria-hidden="true" /> : <Pause weight="fill" aria-hidden="true" />}</button></div>
    <div className="home-marquee" data-stopped={stopped || undefined}><div><SchoolList /><SchoolList copy /></div></div>
    <p>These universities consider SAT scores under their own admissions policies. Parset is not affiliated with the listed universities.</p></div>;
}

const Stars = ({ count }) => <span className="home-stars" role="img" aria-label={`${count} out of 5 stars`}>{Array.from({ length: 5 }, (_, index) => <Star key={index} weight="fill" data-off={index >= count || undefined} aria-hidden="true" />)}</span>;
const LEAD = 'Jessica P.', REVIEWS = [...testimonials].sort((a, b) => (b.name === LEAD) - (a.name === LEAD));
function Reviews() {
  if (!REVIEWS.length) return null;
  return <section className="home-section" id="testimonials" aria-labelledby="reviews-title"><div className="home-wrap">
    <FocusText id="reviews-title" text="From students and educators" />
    <Reveal as="ul" className="home-reviews">{REVIEWS.map(review => <li key={review.name}><figure><Stars count={review.stars} /><blockquote>{review.quote}</blockquote><figcaption><b>{review.name}</b><span>{review.title}</span></figcaption></figure></li>)}</Reveal>
  </div></section>;
}

const FAQ = [
  ['Who is Parset for?', 'Students preparing for the SAT who want to practice specific skills, review missed questions, and keep track of their progress.'],
  ['Can I build my own SAT quiz?', 'Yes. Filter the question bank by section, domain, question type, or difficulty, then select the questions you want to practice.'],
  ['How does mistake review work?', 'Use the mistake log to record missed questions and your reasoning. Reopen them in review, then make a quiz from the questions you want to revisit.'],
  ['What can I track over time?', 'Quiz history records completed sessions. Analytics break down accuracy by section and domain, and the study calendar brings planned quizzes and daily notes together.'],
  ['Is Parset free?', <>Yes. See the <a href={routes.pricing}>pricing page</a> for details.</>],
];

function Questions() {
  const [open, setOpen] = useState(null);
  return <section className="home-faq" id="faq" aria-labelledby="faq-title"><div className="home-wrap"><FocusText id="faq-title" text="Questions about Parset" />
    <div>{FAQ.map(([question, answer], index) => <div key={question} className="home-faq__row" data-open={open === index || undefined}>
      <h3><button type="button" id={`faq-control-${index}`} aria-expanded={open === index} aria-controls={`faq-answer-${index}`} onClick={() => setOpen(open === index ? null : index)}>{question}<Plus aria-hidden="true" /></button></h3>
      <div className="home-faq__answer" id={`faq-answer-${index}`} role="region" aria-labelledby={`faq-control-${index}`} inert={open === index ? undefined : ''}><div><p>{answer}</p></div></div></div>)}</div></div></section>;
}

export default function HomeSections() {
  useEffect(() => { const id = window.location.hash.slice(1); if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' }); }, []);
  return <><StudyTools /><PracticeExample /><Performance /><ProductGallery /><GettingStarted /><TestDay /><Reviews /><Questions /></>;
}
