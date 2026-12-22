import { ActivityGrid, OutcomeLegend, ScoreRing, StackedOutcomeBars, TimeDonut, ZoneTrack } from '../components/charts';
import { sample } from '../components/charts/sampleData';

const Choices = ({ items, right }) => <ol className="auth-tile__choices">{items.map((item, index) => <li key={item} data-right={item === right || undefined}><b>{'ABCD'[index]}</b>{item}</li>)}</ol>;

const TILES = {
  algebra: ['white', <><small>Algebra</small><p className="auth-tile__stem">If 3<i>x</i> + 7 = 22, what is the value of 6<i>x</i> + 14?</p><Choices items={['15', '29', '44', '58']} right="44" /></>],
  bars: ['white', <><h3>Ten weeks of practice</h3><StackedOutcomeBars periods={sample.periods.slice(-6)} height={210} formatLabel={() => ''} /><OutcomeLegend /></>],
  circle: ['violet', <><svg viewBox="0 0 220 220" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="110" cy="110" r="92" /><path d="M18 110H202L142 24Z" fill="#ffffff2e" strokeLinejoin="round" /><path d="M134 36l11 8 8-11" /><circle cx="110" cy="110" r="4" fill="currentColor" /></svg><h3>An angle in a semicircle is always 90°</h3></>],
  words: ['yellow', <><small>Words in Context</small><p className="auth-tile__stem">Though the sketch looked careless, every line had been ______ weeks in advance.</p><Choices items={['planned', 'ignored', 'admired', 'erased']} right="planned" /></>],
  timer: ['ink', <><small>Question 12 of 22</small><strong className="auth-tile__huge">0:48</strong><div className="auth-tile__dots">{Array.from({ length: 22 }, (_, index) => <i key={index} data-done={index < 11 || undefined} data-now={index === 11 || undefined} />)}</div><h3>23 seconds inside SAT pace</h3></>],
  topics: ['white', <><h3>Accuracy by topic</h3>{[...sample.math, ...sample.reading.slice(0, 2)].map(item => <ZoneTrack key={item.name} name={item.name} value={item.value} />)}</>],
  day: ['blue', <><small>May</small><strong className="auth-tile__huge">29</strong><ul className="auth-tile__plan"><li>Transitions practice<span>4:00 PM</span></li><li>Review math mistakes<span>5:00 PM</span></li><li>Reading drill<span>6:30 PM</span></li></ul></>],
  mistake: ['white', <><small>Missed twice</small><p className="auth-tile__stem">What is the minimum value of <i>f</i>(<i>x</i>) = (<i>x</i> − 3)² − 4?</p><div className="auth-tile__answers"><span data-kind="wrong">Your answer <b>3</b></span><span data-kind="right">Correct answer <b>−4</b></span></div><p className="auth-tile__note">The minimum is the height of the vertex, not where it sits on the <i>x</i>-axis.</p></>],
  donut: ['white', <><h3>Time per question</h3><TimeDonut {...sample.time} /></>],
  parabola: ['green', <><svg viewBox="0 0 220 220" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10 150H210M60 10V210" opacity=".45" /><path d="M42 12Q120 380 198 12" strokeWidth="4" /><circle cx="120" cy="196" r="6" fill="currentColor" /></svg><h3>Find the vertex, find the minimum</h3></>],
  transition: ['orange', <><p className="auth-tile__words">however<br />therefore<br />similarly<br />instead</p><h3>Which one links the two ideas?</h3></>],
  activity: ['white', <><h3>Daily practice</h3><ActivityGrid days={sample.days} today={sample.today} months={1} /></>],
  score: ['ink', <><ScoreRing value={86} size={188} stroke={15} /><h3>19 of 22 correct</h3><small>Advanced Math</small></>],
  notes: ['paper', <><small>Command of Evidence</small><p className="auth-tile__stem">Researchers timed 40 ants on sand and on glass. The ants on sand reached food <mark>nearly twice as fast</mark>.</p><p className="auth-tile__note">Which finding would weaken the claim that texture alone explains the difference?</p></>],
};
const COLUMNS = [['mistake', 'parabola', 'donut'], ['bars', 'words', 'timer'], ['circle', 'algebra', 'transition'], ['topics', 'day', 'notes'], ['parabola', 'activity', 'score'], ['donut', 'words', 'circle']];

/** Decorative wall of sample study cards. */
export default function AuthVisual() {
  return <aside className="auth-visual" aria-hidden="true" inert=""><div className="auth-wall">{COLUMNS.map((column, index) => <div key={index} className="auth-wall__column">{[...column, ...column].map((name, at) => <div key={at} className="auth-tile" data-tone={TILES[name][0]}>{TILES[name][1]}</div>)}</div>)}</div></aside>;
}
