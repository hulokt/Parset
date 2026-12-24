// The signed-in Home: a hello, the one thing to do now, and everything else a student checks in one place.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { routes } from '../app/routes';
import { Button, Skeleton } from '../components/ui/controls';
import { ArrowRight, X } from '../components/ui/icons';
import { useAuth } from '../contexts/AuthContext';
import { shiftDay, weekStart } from '../features/analytics/studyPerformance';
import ChatAvatar from '../features/chat/ChatAvatar';
import { useChat } from '../features/chat/ChatProvider';
import { useRooms } from '../features/rooms/roomsStore';
import { startingCheck } from '../features/study/engine/planner';
import { setPlanStatus } from '../features/study/studyStore';
import useStudy from '../features/study/useStudy';
import { hours, longDay, plural, shortDay } from '../features/study/ui/bits';
import Hero, { TodayList } from '../features/study/ui/Hero';
import { drift, journeyOf, Sky } from '../features/study/ui/Journey';
import { Answers, TAKEN } from '../features/study/ui/PlanGuide';
import QuickStart from '../features/study/ui/QuickStart';
import Reports from '../features/study/ui/Reports';
import ScoreDialog from '../features/study/ui/ScoreDialog';
import ScoreTrend from '../features/study/ui/ScoreTrend';
import Standing from '../features/study/ui/Standing';
import TaskList from '../features/study/ui/TaskList';
import WeekStrip from '../features/study/ui/WeekStrip';
import { suggestedDate } from '../features/study/satDates';
import { describeQuiz } from '../features/quiz/quizDisplay';
import { firstNameOf } from '../lib/displayName';
import { useHandle } from '../lib/identity';
import { WatchInvitation } from '../features/tutorials/Watch';

const mixed = { kind: 'breadth', title: 'Quick mix', questions: 5, minutes: 10, reason: 'Five questions from across the test.', objective: { type: 'mixed', section: null, domains: ['Information and Ideas', 'Craft and Structure', 'Standard English Conventions', 'Algebra', 'Advanced Math'], levels: ['Medium', 'Easy'], basis: 'mixed' } };
const hello = () => { const hour = new Date().getHours(); return hour < 5 ? 'Hello' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'; };
const count = value => ['no', 'one', 'two', 'three', 'four'][value] ?? value;

/** What waits today and over the next week, one column a day. */
function ReviewPanel({ study, onError }) {
  const { due, review, starting, today } = study, chosen = due.slice(0, 8), skills = [...new Set(chosen.map(item => item.skill).filter(Boolean))];
  const start = () => study.start({ kind: 'review', title: 'Review mistakes', questions: chosen.length, minutes: chosen.length * 2, objective: { type: 'review', keys: chosen.map(item => item.key), skills } }).catch(error => onError(error.message));
  const days = Array.from({ length: 7 }, (_, index) => { const day = shiftDay(today, index); return { day, total: index ? review.filter(item => item.due === day).length : due.length }; }), top = Math.max(4, ...days.map(item => item.total));
  return <section className="home-panel"><div className="home-panel__head"><h2 className="ps-h3">Mistakes to try again</h2>{due.length > 0 && <Button size="sm" variant="primary" busy={starting === 'review'} onClick={start}>Review {chosen.length}</Button>}</div>
    {days.some(item => item.total) ? <><p className="ps-body"><strong className="home-panel__big">{due.length}</strong> ready today</p>
      <ol className="due" aria-label="Mistakes coming back this week">{days.map(({ day, total }) => <li key={day} aria-label={`${longDay(day)}, ${total}`}><i aria-hidden="true" data-now={day === today || undefined} data-none={!total || undefined} style={{ height: `${total ? Math.max(12, 100 * total / top) : 4}%` }}>{total > 0 && day !== today && <b>{total}</b>}</i><span aria-hidden="true">{day === today ? 'Today' : shortDay(day, { weekday: 'short' })}</span></li>)}</ol></>
      : <p className="ps-body">{review.length ? 'Nothing is due this week. Older mistakes come back after a longer gap.' : 'Questions you miss come back here after a couple of days.'}</p>}
    {review.length > 0 && <Link className="ps-link home-panel__more" to={routes.reviewMistakes}>See all mistakes</Link>}
  </section>;
}

function TogetherPanel() {
  const { rooms, status } = useRooms(), { connections } = useChat(), live = rooms.filter(room => room.status !== 'ended').sort((a, b) => (b.my_status === 'invited') - (a.my_status === 'invited')).slice(0, 2);
  if (status === 'unavailable') return null;
  return <section className="home-panel"><div className="home-panel__head"><h2 className="ps-h3">Study Together</h2><Button as={Link} size="sm" to={routes.studyTogether}>{live.length ? 'All rooms' : 'Open a room'}</Button></div>
    {live.length ? <ul className="home-rooms">{live.map(room => <li key={room.id}><Link to={routes.studyRoom(room.id)}><span><strong>{room.name}</strong><small>{room.my_status === 'invited' ? `${room.host ? `@${room.host}` : 'A friend'} invited you` : room.status === 'active' ? 'In progress' : 'Waiting to start'}</small></span><ArrowRight aria-hidden="true" /></Link></li>)}</ul>
      : <><p className="ps-body">{connections.length ? 'Bring a friend and answer the same questions at the same time.' : 'Add friends by username, then answer the same questions together.'}</p>{connections.length > 0 && <span className="home-faces" aria-hidden="true">{connections.slice(0, 5).map(person => <ChatAvatar key={person.user_id} size={36} profile={person} />)}</span>}</>}
  </section>;
}

export default function TodayPage({ onStartQuiz, onResumeQuiz, inProgressQuizzes }) {
  const study = useStudy({ onStartQuiz, onResumeQuiz }), { status, preferences, plan, tasks, today, profile, suggestion, daysLeft } = study, { user, profile: account } = useAuth(), { handle } = useHandle(), navigate = useNavigate();
  const [scores, setScores] = useState(null), [picked, setPicked] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const available = status === 'ready', active = available && plan?.status === 'active', day = picked ?? today;
  const todays = tasks.filter(task => task.day === today && task.status !== 'skipped'), open = tasks.find(task => task.status === 'in_progress') ?? todays.find(task => task.status === 'planned');
  const upcoming = tasks.find(task => task.status === 'planned' && task.day > today), isNew = !profile.totals.graded && !study.report, left = todays.filter(task => ['planned', 'in_progress'].includes(task.status));
  const loose = (inProgressQuizzes ?? []).filter(quiz => !tasks.some(task => String(task.session_key) === String(quiz.id))).sort((a, b) => new Date(b.lastUpdated || b.date) - new Date(a.lastUpdated || a.date))[0];
  const fresh = loose && Date.now() - new Date(loose.lastUpdated || loose.date) < 14 * 86400000 ? loose : null;
  const run = async work => { setBusy(true); setError(''); try { await work(); } catch (cause) { setError(cause.message || 'That did not work. Try again.'); } finally { setBusy(false); } };
  const start = task => study.start(task).catch(cause => setError(cause.message));
  const name = firstNameOf(user, account) ?? (handle ? `@${handle}` : null), weekFirst = weekStart(day), taskDays = tasks.map(task => task.day);

  const journey = active && daysLeft !== 0 && !(daysLeft < 0) ? journeyOf({ summary: plan.summary, tasks, today, satDate: preferences.sat_date }) : null;
  let line = '', hero;
  if (active && daysLeft > 0) line = `${left.length ? `You have ${count(left.length)} ${left.length === 1 ? 'session' : 'sessions'} today, about ${hours(left.reduce((sum, task) => sum + task.minutes, 0))}. ` : todays.some(task => task.status === 'done') ? 'Today’s work is done. ' : ''}Your SAT is in ${plural(daysLeft, 'day')}.`;
  else if (active && daysLeft == null) line = left.length ? `You have ${count(left.length)} ${left.length === 1 ? 'session' : 'sessions'} today, about ${hours(left.reduce((sum, task) => sum + task.minutes, 0))}.` : 'Nothing left for today.';
  else if (available && !plan) line = 'How are you doing today? Let’s build a study plan that takes you all the way to test day.';

  const aside = <TodayList tasks={todays} />;
  if (study.loading) hero = <section className="hero" aria-busy="true"><Sky front progress={.15} /><div className="hero__top"><div className="hero__main"><span className="ps-sr" role="status">Loading your next step</span><Skeleton width="60%" height={36} /><Skeleton width="85%" height={18} /><Skeleton width={150} height={48} radius={12} /></div></div></section>;
  else if (study.historyError) hero = <Hero title="Your practice did not load" reason="Nothing is lost. Check your connection and try again." actions={<><Button size="lg" onClick={study.refreshHistory}>Try again</Button><Button as={Link} size="lg" to={routes.selector}>Open Question Bank</Button></>} />;
  else if (active && daysLeft != null && daysLeft < 0) hero = <Hero title="How did it go?" reason={`Your SAT was on ${shortDay(preferences.sat_date)}. Add your scores when they arrive, or choose your next test date.`} actions={<><Button size="lg" onClick={() => setScores('choose')}>Add my scores</Button><Button as={Link} size="lg" to={`${routes.plan}?edit=date`}>Choose the next date</Button></>} />;
  else if (active && daysLeft === 0) hero = <Hero title="Your SAT is today" reason="There is nothing to study. Bring your device, charger, admission ticket and photo ID. Good luck." />;
  else if (active && open) hero = <Hero task={open} study={study} onError={setError} aside={aside} journey={journey} />;
  else if (active) { const done = todays.some(task => task.status === 'done'); hero = <Hero title={done ? 'You are done for today' : 'Today is a rest day'} reason={upcoming ? `Next is ${upcoming.title} on ${longDay(upcoming.day)}.` : 'Your next sessions will appear here.'} aside={aside} journey={journey} actions={suggestion && <Button size="lg" busy={Boolean(study.starting)} onClick={() => start(mixed)}>Do five extra questions</Button>} />; }
  else if (plan?.status === 'paused') hero = <Hero title="Your plan is paused" reason="Resume when you are ready. We build new sessions from today, and nothing you missed is added on top." actions={<Button size="lg" busy={busy} onClick={() => run(async () => { await setPlanStatus(study.userId, 'active'); await study.generate(); })}>Resume my plan</Button>} />;
  else if (available && preferences.setup_state === 'started') hero = <Hero title="Let’s finish your plan" reason="Your answers are saved. A couple of questions are left." actions={<Button as={Link} size="lg" to={routes.plan}>Continue my plan<ArrowRight aria-hidden="true" /></Button>} />;
  else if (available) { const date = suggestedDate(today); hero = <section className="hero" aria-label="Create your study plan" {...drift}><Sky front progress={.15} /><div className="hero__top"><div className="hero__main"><h2>Have you taken the SAT before?</h2><p>Your answer starts your plan. It takes about two minutes.</p></div><div><Answers label="Have you taken the SAT before?" options={TAKEN} onPick={value => navigate(`${routes.plan}?begin=${value}`)} /></div></div>{date && <p className="hero__note">The next SAT with time to prepare is {shortDay(date, { month: 'long', day: 'numeric', year: 'numeric' })}. You can choose another date.</p>}</section>; }
  else if (suggestion) hero = <Hero task={suggestion} study={study} onError={setError} />;
  else hero = <Hero title="Choose something to work on" reason="The Question Bank has every topic on the test." actions={<Button as={Link} size="lg" to={routes.selector}>Open Question Bank</Button>} />;

  return <div className="ps-page home-app">
    <header className="home-app__head"><h1>{hello()}{name ? `, ${name}` : ''}</h1>{line && <p>{line}</p>}</header>
    {status === 'unavailable' && <p className="ps-notice">Study plans and saved scores are not switched on yet. Everything else works, and the suggestion below comes from your own practice.</p>}
    {status === 'error' && <p className="ps-notice ps-notice--error" role="alert"><span>Your plan did not load.</span><button type="button" className="ps-link" onClick={() => window.location.reload()}>Reload</button></p>}
    {error && <p className="ps-notice ps-notice--error" role="alert"><span>{error}</span><button type="button" className="notice-close" aria-label="Dismiss" onClick={() => setError('')}><X aria-hidden="true" /></button></p>}
    {study.notice && <p className="ps-notice" role="status"><span>{study.notice}</span><button type="button" className="notice-close" aria-label="Dismiss" onClick={study.clearNotice}><X aria-hidden="true" /></button></p>}
    {study.offer && <div className="ps-notice home-offer" role="status"><span>Your recent results point to a different mix of topics. We can update the sessions you have not started.</span><Button size="sm" variant="primary" busy={busy} onClick={() => run(() => study.generate())}>Update sessions</Button><Link className="ps-link" to={`${routes.plan}?preview=1`}>See what changes</Link></div>}
    {hero}
    {!study.loading && fresh && <p className="home-loose"><span>Unfinished quiz: <strong>{describeQuiz(fresh).title}</strong>, {fresh.answeredCount ?? 0} of {fresh.totalQuestions ?? 'your'} answered</span><button type="button" className="ps-link" disabled={busy} onClick={() => run(() => onResumeQuiz(fresh))}>Continue it</button></p>}
    {!study.loading && isNew && <WatchInvitation />}
    {available && !plan && !study.loading && !study.historyError && <QuickStart disabled={Boolean(study.starting)} onCheck={() => start(startingCheck({ pace: profile.pace }))} onFive={() => start(mixed)} />}
    {active && <section className="ps-section"><div className="ps-section__head"><h2 className="ps-h2">This week</h2><Link className="ps-link" to={routes.plan}>Open the full plan</Link></div>
      <WeekStrip tasks={tasks} today={today} day={day} onDay={setPicked} satDate={preferences.sat_date} canBack={taskDays.some(item => item < weekFirst)} canNext={taskDays.some(item => item > shiftDay(weekFirst, 6))} onMove={amount => setPicked(shiftDay(weekFirst, amount) === weekStart(today) ? today : shiftDay(weekFirst, amount))} />
      <div className="home-day"><h3 className="ps-h3">{day === today ? 'Today' : longDay(day)}</h3>{tasks.some(task => task.day === day) ? <TaskList label={`Sessions on ${longDay(day)}`} tasks={tasks.filter(task => task.day === day)} study={study} onError={setError} /> : <p className="ps-body">{day === preferences.sat_date ? 'This is your test day.' : day < today ? 'Nothing was planned.' : 'Rest day.'}</p>}</div></section>}
    {!study.loading && (plan || !isNew) && (available || study.review.length > 0) && <div className="home-panels">{!study.historyError && <ReviewPanel study={study} onError={setError} />}{available && <Reports study={study} onError={setError} />}<TogetherPanel /></div>}
    {available && !study.loading && <ScoreTrend reports={study.reports} />}
    {!study.loading && !study.historyError && profile.totals.graded > 0 && <Standing study={study} />}
    {scores && available && <ScoreDialog userId={study.userId} today={today} startWith={scores} onClose={() => setScores(null)} onSaved={() => setScores(null)} />}
  </div>;
}
