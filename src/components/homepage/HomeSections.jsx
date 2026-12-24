import { lazy, useEffect, useState } from 'react';
import { ArrowUpRight, Pause, Play, Plus } from '../ui/publicIcons';
import { prerendered } from '../../app/prerendered';
import { routes } from '../../app/routes';
import { ActivityGrid, ChartCard, OutcomeLegend, PaceLegend, PaceRange, StackedOutcomeBars, TimeDonut, ZoneTrack } from '../charts';
import { sample } from '../charts/sampleData';
import { admissionsPolicies } from './academicAssets';
import { academicPhotos } from './homepageAssets';
import { Effect, FocusText, Reveal, useVisualStage } from './HomeEffects';
import PracticeExample from './PracticeExample';
import ProductGallery from './ProductGallery';
import Reviews from './Reviews';
import StartTimeline from './StartTimeline';
import ToolShow from './ToolShow';
import '../../styles/pages/homeStories.css';

const CrystalizedBall = lazy(() => import('./vendor/CrystalizedBall'));

const SPARKS = Array.from({ length: 64 }, (_, index) => { const angle = index * Math.PI * (3 - Math.sqrt(5)), radius = 144 * Math.sqrt((index + .5) / 64); return [230 + Math.cos(angle) * radius, 230 + Math.sin(angle) * radius, .9 + index % 7 * .23, .34 + index % 5 * .11]; });
const SKILLS = [['Reading & Writing', sample.reading], ['Math', sample.math]], NEXT = [...sample.reading, ...sample.math].sort((a, b) => a.value - b.value)[0];
/** The particle sphere, with a still drawing underneath for browsers that cannot run it. */
function SkillSphere() {
  const [stage, animate] = useVisualStage();
  return <Reveal className="home-sphere" effect="focus">
    <div className="home-sphere__ball" ref={stage} aria-hidden="true"><svg viewBox="0 0 460 460" data-hidden={animate || undefined}><circle cx="230" cy="230" r="154" fill="none" stroke="#b9b7b2" />{SPARKS.map(([x, y, radius, opacity], index) => <circle key={index} cx={x} cy={y} r={radius} opacity={opacity} fill="#efece4" />)}</svg>
      {animate && <Effect><CrystalizedBall preset="abyss" color="#ece8de" size={.82} particleCount={9000} strands={5} speed={.5} haze={.3} glow={.5} hoverStrength={.45} /></Effect>}</div>
    <div className="home-sphere__copy"><h3>Every skill, one picture</h3><p>Accuracy by domain and question type gathers as you practice, so the skill that needs you next is never hard to find.</p>
      <div className="home-skills">{SKILLS.map(([section, items]) => <div key={section}><h4>{section}</h4><ul>{items.map(item => <li key={item.name} data-next={item === NEXT || undefined}>
        <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" pathLength="100" /><circle cx="24" cy="24" r="20" pathLength="100" style={{ '--value': item.value }} /></svg><b>{item.value}<small className="ps-sr">%</small></b>
        <span>{item.name}{item === NEXT && <small>Practice this next</small>}</span></li>)}</ul></div>)}</div></div></Reveal>;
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

const Photo = ({ photo, className }) => <figure className={className}><Reveal effect="focus"><img src={photo.src} srcSet={photo.srcSet} sizes={photo.sizes} alt={photo.alt} width={photo.width} height={photo.height} loading="lazy" decoding="async" /></Reveal><figcaption><a href={photo.source}>Photo by {photo.author}</a></figcaption></figure>;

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

const FAQ = [
  ['Who is Parset for?', 'Students preparing for the SAT who want to practice specific skills, review missed questions, and keep track of their progress.'],
  ['Can I build my own SAT quiz?', 'Yes. Filter the question bank by section, domain, question type, or difficulty, then select the questions you want to practice.'],
  ['How does mistake review work?', 'Questions you miss are kept for you and come back after a couple of days, then after longer gaps as you get them right. You can also log a mistake from anywhere else and write down what went wrong.'],
  ['How does a study plan choose what I practice?', 'It uses your test date, the days you can study, your recent answers and any scores you add. Each session says why it was chosen. A plan is a suggestion for what to practice and does not predict your score.'],
  ['What happens to my score report?', 'The file is read in your browser and is not uploaded. You check the scores first, and only the numbers you confirm are saved to your account. You can also type them in, or delete them later.'],
  ['Can I study with friends?', 'Yes. Connect with someone by their exact username or email, then open a study room and work on the same questions. They see how far along you are, and your score only if you share it.'],
  ['Can I call friends or share my screen?', 'Yes, in Messages and in study rooms, with up to six people. Anyone can watch a shared screen, but sharing yours takes a computer. Calls go straight between browsers, so a few school or work networks may block them.'],
  ['What can I track over time?', 'Quiz History keeps every session. Analytics break down accuracy and pace by section and topic, and the calendar holds planned quizzes and your notes.'],
  ['Is Parset free?', <>Yes. See the <a href={routes.pricing}>pricing page</a> for details.</>],
];

function Questions() {
  const [open, setOpen] = useState(null);
  return <section className="home-faq" id="faq" aria-labelledby="faq-title"><div className="home-wrap"><FocusText id="faq-title" text="Questions about Parset" />
    <div>{FAQ.map(([question, answer], index) => <div key={question} className="home-faq__row" data-open={open === index || undefined}>
      <h3><button type="button" id={`faq-control-${index}`} aria-expanded={open === index} aria-controls={`faq-answer-${index}`} onClick={() => setOpen(open === index ? null : index)}>{question}<Plus aria-hidden="true" /></button></h3>
      <div className="home-faq__answer" id={`faq-answer-${index}`} role="region" aria-labelledby={`faq-control-${index}`}><div><p>{answer}</p></div></div></div>)}</div></div></section>;
}

const PLACE = 'parset:home-place';
export default function HomeSections({ onGetStarted }) {
  // Drawn in the browser, these sections arrive after the page does, so it cannot return to a place inside them by itself.
  useEffect(() => {
    if (prerendered) return undefined;
    const id = window.location.hash.slice(1), kind = performance.getEntriesByType?.('navigation')[0]?.type;
    let saved = 0;
    try { saved = Number(sessionStorage.getItem(PLACE)) || 0; sessionStorage.removeItem(PLACE); } catch { /* storage may be blocked */ }
    if (saved && ['reload', 'back_forward'].includes(kind)) window.scrollTo({ top: saved, behavior: 'instant' });
    else if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
    const keep = () => { try { sessionStorage.setItem(PLACE, String(Math.round(window.scrollY))); } catch { /* storage may be blocked */ } };
    window.addEventListener('pagehide', keep);
    return () => window.removeEventListener('pagehide', keep);
  }, []);
  return <><ToolShow /><PracticeExample /><Performance /><ProductGallery /><StartTimeline onGetStarted={onGetStarted} /><TestDay /><Reviews /><Questions /></>;
}
