// The whole plan, week by week up to the test, and the controls for changing it.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { routes } from '../app/routes';
import { Button, Collapse, Disclosure, EmptyState, IconButton, Skeleton } from '../components/ui/controls';
import { ChevronDown, FileText, MoreHorizontal, Pause, Repeat, SlidersHorizontal, Trash2 } from '../components/ui/icons';
import { Dialog, Menu, MenuItem, MenuSeparator } from '../components/ui/overlays';
import { daysBetween, shiftDay, weekStart } from '../features/analytics/studyPerformance';
import { phaseOn } from '../features/study/engine/planner';
import { DOMAINS } from '../features/study/taxonomy';
import { setPlanStatus } from '../features/study/studyStore';
import useStudy from '../features/study/useStudy';
import { PHASES, hours, longDay, plural, shortDay, toneOf } from '../features/study/ui/bits';
import { PlanFacts, PlanTime, Unfilled } from '../features/study/ui/PlanFacts';
import PlanGuide from '../features/study/ui/PlanGuide';
import PlanMap, { weekFacts } from '../features/study/ui/PlanMap';
import TaskList from '../features/study/ui/TaskList';
import { WatchLink } from '../features/tutorials/Watch';

const show = id => { const place = document.getElementById(id); (id.startsWith('week-') ? place?.parentElement : place)?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

/** Minutes by topic, before and after, so a change can be judged at a glance. */
function Changes({ study, onClose, onError }) {
  const [busy, setBusy] = useState(false), next = useMemo(() => study.preview(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const before = study.plan.summary.domains ?? {}, after = next.summary.domains, top = Math.max(1, ...DOMAINS.flatMap(domain => [before[domain.name] ?? 0, after[domain.name] ?? 0]));
  const accept = async () => { setBusy(true); try { await study.generate(); onClose(); } catch (error) { onError(error.message); onClose(); } };
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }} title="What would change" description="Only sessions you have not started. Finished, started and pinned ones stay." width={560} footer={<><Button onClick={onClose} disabled={busy}>Keep my plan</Button><Button variant="primary" busy={busy} onClick={accept}>Update sessions</Button></>}>
    <table className="plan-changes"><thead><tr><th>Topic</th><th>Now</th><th>Updated</th></tr></thead><tbody>{DOMAINS.map(domain => <tr key={domain.name} data-tone={toneOf(domain.section)}><th scope="row">{domain.name}</th>{[before, after].map((side, index) => <td key={index}><span>{hours(side[domain.name] ?? 0)}</span><i style={{ width: `${100 * (side[domain.name] ?? 0) / top}%` }} data-new={index || undefined} /></td>)}</tr>)}</tbody></table></Dialog>;
}

/** One week. Seven small columns show which days are busy, so no two weeks look the same. Its sessions are only drawn while it is open. */
function Week({ first, number, tasks, today, open, onToggle, study, onError }) {
  const id = `week-${first}`, { shown, minutes, done, exam, topics } = weekFacts(tasks), current = first === weekStart(today), days = [...new Set(tasks.map(task => task.day))];
  return <section className="plan-week" data-open={open || undefined} data-current={current || undefined}><button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle}>
    <span className="plan-week__when"><strong>{current ? 'This week' : `Week ${number}`}</strong><small>{shortDay(first)} to {shortDay(shiftDay(first, 6))}</small></span>
    <span className="plan-week__days-at" aria-hidden="true">{Array.from({ length: 7 }, (_, index) => { const day = shiftDay(first, index); return <span key={day} data-now={day === today || undefined}><i>{shown.filter(task => task.day === day).map(task => <b key={task.id} data-tone={task.kind === 'practice_test' ? 'exam' : toneOf(task.objective?.section)} data-done={task.status === 'done' || undefined} style={{ height: Math.min(44, Math.max(6, task.minutes * .42)) }} />)}</i>{'MTWTFSS'[index]}</span>; })}</span>
    <span className="plan-week__what">{exam && <em>Full practice test</em>}<span>{topics.slice(0, 2).join(', ')}{topics.length > 2 ? ` and ${topics.length - 2} more` : ''}{!topics.length && !exam && 'Review and mixed practice'}</span><small>{plural(shown.length, 'session')}, {hours(minutes)}{done ? `. ${done} done` : ''}</small></span>
    <ChevronDown className="ps-chevron" aria-hidden="true" /></button>
    <Collapse open={open} id={id}>{open && <div className="plan-week__days">{days.map(day => { const list = tasks.filter(task => task.day === day); return <section key={day} className="plan-day"><header><h4>{day === today ? 'Today' : longDay(day)}</h4><span>{hours(list.filter(task => task.status !== 'skipped').reduce((sum, task) => sum + task.minutes, 0))}</span></header><TaskList label={`Sessions on ${longDay(day)}`} tasks={list} study={study} onError={onError} /></section>; })}</div>}</Collapse></section>;
}

export default function PlanPage({ onStartQuiz, onResumeQuiz }) {
  const study = useStudy({ onStartQuiz, onResumeQuiz }), { status, plan, tasks, today, preferences, daysLeft, userId } = study, navigate = useNavigate();
  const [query, setQuery] = useSearchParams(), [message, setMessage] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false), [ending, setEnding] = useState(false), [open, setOpen] = useState(() => new Set([weekStart(today)]));
  const run = async (work, done) => { setBusy(true); setError(''); setMessage(''); try { await work(); if (done) setMessage(done); } catch (cause) { setError(cause.message || 'That did not work. Try again.'); } finally { setBusy(false); } };
  const upcoming = useMemo(() => tasks.filter(task => task.day >= today), [tasks, today]), earlier = useMemo(() => tasks.filter(task => task.day < today), [tasks, today]), summary = plan?.summary ?? {};
  // Weeks, grouped under the part of the plan they belong to.
  const parts = useMemo(() => {
    const weeks = new Map(), result = [];
    for (const task of upcoming) { const first = weekStart(task.day); if (!weeks.has(first)) weeks.set(first, []); weeks.get(first).push(task); }
    for (const [first, list] of weeks) { const name = summary.phases?.length ? phaseOn(summary.phases, list.at(-1).day) : null; if (result.at(-1)?.name !== name || !result.length) result.push({ name, weeks: [] }); result.at(-1).weeks.push([first, list]); }
    return result;
  }, [upcoming, summary.phases]);
  const weekKeys = parts.flatMap(part => part.weeks.map(([first]) => first)), wanted = query.get('day');
  useEffect(() => { if (!wanted || !weekKeys.length) return; const first = weekStart(wanted); setOpen(new Set([first])); setTimeout(() => show(`week-${first}`), 60); }, [wanted, weekKeys.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const openWeek = first => { setOpen(new Set([first])); setTimeout(() => show(`week-${first}`), 60); }, numberOf = first => 1 + Math.round(daysBetween(weekStart(summary.started_on && summary.started_on <= today ? summary.started_on : today), first) / 7);
  const toggle = first => setOpen(old => { const next = new Set(old); if (!next.delete(first)) next.add(first); return next; });
  const print = () => { setOpen(new Set(weekKeys)); setTimeout(() => window.print(), 400); };

  if (study.loading) return <div className="ps-page" role="status"><span className="ps-sr">Loading your plan</span><Skeleton width={220} height={40} /><div style={{ display: 'grid', gap: 16, marginTop: 40 }}>{[88, 88, 88].map((height, index) => <Skeleton key={index} height={height} radius={16} />)}</div></div>;
  if (status !== 'ready' || study.historyError) return <div className="ps-page"><header className="ps-header"><h1 className="ps-title">Study plan</h1></header>
    {status === 'unavailable' ? <EmptyState title="Study plans are not switched on yet" actions={<Button as={Link} variant="primary" to={routes.today}>Go to Home</Button>}>Home still suggests what to practice next from your own answers.</EmptyState>
      : <EmptyState title="Your plan did not load" actions={<Button variant="primary" onClick={() => window.location.reload()}>Reload</Button>}>Check your connection and try again.</EmptyState>}</div>;
  const editing = query.get('edit');
  if (!plan || editing) return <div className="ps-page"><PlanGuide key={plan ? 'edit' : 'new'} study={study} begin={plan ? editing : query.get('begin')} onClose={() => plan ? setQuery({}, { replace: true }) : navigate(routes.today)} onDone={() => { if (editing) { setQuery({}, { replace: true }); setMessage('Your plan is up to date.'); } else navigate(routes.today); }} /></div>;

  const mapped = plan.status === 'active' && upcoming.length > 0 && !(daysLeft <= 0 && daysLeft != null);
  return <div className="ps-page plan">
    <header className="ps-header"><div><div className="watch-title"><h1 className="ps-title">Study plan</h1><WatchLink id="adjust-schedule" /></div><p className="ps-body">{plan.status === 'paused' ? 'Paused' : daysLeft > 0 ? `Your SAT is on ${shortDay(preferences.sat_date, { month: 'long', day: 'numeric' })}${preferences.goal_total ? `. Your goal is ${preferences.goal_total}.` : ''}` : daysLeft == null ? 'No test date yet. We keep eight weeks planned.' : ''}</p></div>
      <div className="ps-header__actions"><Button icon={SlidersHorizontal} onClick={() => setQuery({ edit: 'date' })}>Change plan</Button>
        <Menu trigger={<IconButton bordered icon={MoreHorizontal} label="More plan options" />}>
          {plan.status === 'active' && <MenuItem icon={Repeat} onSelect={() => setQuery({ preview: '1' })}>Choose sessions again</MenuItem>}
          <MenuItem icon={FileText} onSelect={print}>Print</MenuItem><MenuSeparator />
          {plan.status === 'active' ? <MenuItem icon={Pause} onSelect={() => run(() => setPlanStatus(userId, 'paused'), 'Your plan is paused. Nothing will pile up.')}>Pause plan</MenuItem> : null}
          <MenuItem danger icon={Trash2} onSelect={() => setEnding(true)}>End plan</MenuItem></Menu></div></header>
    {error && <p className="ps-notice ps-notice--error" role="alert">{error}</p>}{message && <p className="ps-notice" role="status">{message}</p>}{study.notice && <p className="ps-notice" role="status">{study.notice}</p>}
    {plan.status === 'paused' && <div className="ps-notice home-offer"><span>Your plan is paused. Resuming builds new sessions from today.</span><Button size="sm" variant="primary" busy={busy} onClick={() => run(async () => { await setPlanStatus(userId, 'active'); await study.generate(); })}>Resume plan</Button></div>}
    {mapped && <PlanMap plan={plan} tasks={tasks} today={today} satDate={preferences.sat_date} daysLeft={daysLeft} onOpen={openWeek} onPhase={name => show(`part-${name}`)} />}
    {mapped && <PlanFacts study={study} onTests={() => setQuery({ edit: 'time' })} />}
    {mapped && <Unfilled minutes={summary.unfilled} />}
    {mapped && <PlanTime domains={summary.domains} tasks={tasks} today={today} onOpen={openWeek} />}
    {parts.length > 0 && <div className="plan-key"><h2 className="ps-h2">Week by week</h2><p aria-hidden="true"><span data-tone="reading">Reading &amp; Writing</span><span data-tone="math">Math</span><span data-tone="both">Mixed</span><span data-tone="exam">Full test</span></p><Link className="ps-link" to={routes.calendar}>See it in your calendar</Link></div>}
    {parts.length ? parts.map((part, index) => <section key={part.name ?? index} className="plan-group" id={part.name ? `part-${part.name}` : undefined} data-phase={part.name}>{part.name && <header className="plan-part"><h3>{PHASES[part.name].title}</h3><p>{PHASES[part.name].about}</p></header>}
      <div className="plan-group__weeks">{part.weeks.map(([first, list]) => <Week key={first} first={first} number={numberOf(first)} tasks={list} today={today} open={open.has(first)} onToggle={() => toggle(first)} study={study} onError={setError} />)}
        {index === parts.length - 1 && daysLeft > 0 && <p className="plan-end"><strong>Test day</strong><span>{longDay(preferences.sat_date)}</span></p>}</div></section>)
      : <EmptyState title="No sessions ahead" actions={<Button variant="primary" onClick={() => setQuery({ edit: 'date' })}>Change plan</Button>}>{daysLeft != null && daysLeft <= 0 ? 'Your test date has arrived. Choose a new date to keep going.' : 'Add study time to see sessions here.'}</EmptyState>}
    {earlier.length > 0 && <Disclosure title={`Earlier sessions (${earlier.length})`}><TaskList label="Earlier sessions" tasks={[...earlier].reverse().slice(0, 60)} study={study} onError={setError} /></Disclosure>}
    {query.get('preview') && plan.status === 'active' && <Changes study={study} onError={setError} onClose={() => setQuery({}, { replace: true })} />}
    {ending && <Dialog open onOpenChange={value => { if (!value) setEnding(false); }} title="End this plan?" width={420} footer={<><Button onClick={() => setEnding(false)}>Keep it</Button><Button variant="danger" busy={busy} onClick={() => run(() => setPlanStatus(userId, 'archived')).then(() => setEnding(false))}>End plan</Button></>}><p className="ps-body">Sessions you have not started are removed. Everything you finished stays in Quiz History, and you can make a new plan at any time.</p></Dialog>}
  </div>;
}
