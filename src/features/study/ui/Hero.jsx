// The top of Home: the one thing to do now, the rest of today, and the path to test day.
import { Button } from '../../../components/ui/controls';
import { ArrowRight, ArrowUpRight, Check } from '../../../components/ui/icons';
import { BLUEBOOK } from '../engine/planner';
import { KINDS, hours, plural } from './bits';
import Journey, { drift, placer, Sky } from './Journey';

export default function Hero({ title, reason, task, study, actions, aside, journey, onError, busy }) {
  const start = () => study.start(task).catch(error => onError(error.message || 'This session could not start. Try again.')), exam = task?.kind === 'practice_test';
  return <section className="hero" aria-label="Next step" aria-busy={busy || undefined} data-path={journey ? true : undefined} {...drift}>
    <Sky front={!journey} progress={journey ? placer(journey.start, journey.end)(journey.today) : .5} />
    <div className="hero__top"><div className="hero__main"><h2>{title ?? task.title}</h2><p>{reason ?? task?.reason}</p>
      {task && <p className="hero__facts">{!task.title.startsWith(KINDS[task.kind]) && <span>{KINDS[task.kind]}</span>}<span>{plural(task.questions, 'question')}</span><span>about {hours(task.minutes)}</span></p>}
      <div className="hero__actions">{exam ? <Button as="a" size="lg" href={BLUEBOOK} target="_blank" rel="noopener noreferrer">Open Bluebook<ArrowUpRight aria-hidden="true" /></Button> : task && <Button size="lg" busy={Boolean(study.starting)} onClick={start}>{task.status === 'in_progress' ? 'Continue' : 'Start now'}<ArrowRight aria-hidden="true" /></Button>}{actions}</div></div>
      {aside}</div>
    {journey && <Journey {...journey} />}
  </section>;
}

/** Today's other sessions, so the whole day is visible at once. */
export function TodayList({ tasks }) {
  if (tasks.length < 2) return null;
  return <ol className="hero__today" aria-label="Today's sessions">{tasks.map(task => <li key={task.id} data-state={task.status}><i aria-hidden="true">{task.status === 'done' && <Check />}</i><span>{task.title}<small>{task.status === 'done' ? 'Done' : hours(task.minutes)}</small></span></li>)}</ol>;
}
