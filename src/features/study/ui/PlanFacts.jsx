// What is worth knowing beside the sessions: how far along, the next test, the last day to register, and where the time goes.
import { Link } from 'react-router-dom';
import { routes } from '../../../app/routes';
import { daysBetween, weekStart } from '../../analytics/studyPerformance';
import { BLUEBOOK } from '../engine/planner';
import { DATES_URL, SAT_DATES } from '../satDates';
import { DOMAINS, MATH, READING } from '../taxonomy';
import { hours, plural, shortDay, toneOf } from './bits';

const Out = ({ href, children }) => <a className="ps-link" href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
const away = (today, day) => { const days = daysBetween(today, day); return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`; };

export function PlanFacts({ study, onTests }) {
  const { tasks, today, preferences, due, plan } = study, mine = tasks.filter(task => task.status !== 'skipped' && task.day >= (plan.summary.started_on ?? '')), done = mine.filter(task => task.status === 'done').length, left = mine.filter(task => ['planned', 'in_progress'].includes(task.status) && weekStart(task.day) === weekStart(today)).length;
  const test = tasks.find(task => task.kind === 'practice_test' && task.status === 'planned' && task.day >= today), sat = SAT_DATES.find(item => item.date === preferences.sat_date);
  const deadline = sat?.register >= today ? ['Last day to register', sat.register] : sat?.late >= today ? ['Last day to register late', sat.late] : null;
  return <dl className="plan-facts">
    <div><dt>Sessions done</dt><dd>{done}<small> of {mine.length}</small></dd><p>{left ? `${left} left this week` : 'Nothing left this week'}</p></div>
    <div><dt>Next full practice test</dt>{test ? <><dd>{shortDay(test.day)}</dd><p>{away(today, test.day)}, in College Board’s free <Out href={BLUEBOOK}>Bluebook app</Out></p></> : <><dd>None</dd><p><button type="button" className="ps-link" onClick={onTests}>Choose a day for them</button></p></>}</div>
    {deadline ? <div><dt>{deadline[0]}</dt><dd>{shortDay(deadline[1])}</dd><p>{away(today, deadline[1])}. <Out href={DATES_URL}>Register with College Board</Out></p></div>
      : sat?.anticipated && <div><dt>Registration</dt><dd>Later</dd><p>College Board has not set the deadline. <Out href={DATES_URL}>See all dates</Out></p></div>}
    <div><dt>Mistakes to try again</dt><dd>{due.length}</dd><p>{due.length ? <Link className="ps-link" to={routes.reviewMistakes}>Review them</Link> : 'Nothing is due today'}</p></div>
  </dl>;
}

/** Study time left empty because filling it would repeat questions too soon. */
export const Unfilled = ({ minutes }) => minutes > 0 ? <p className="ps-notice">About {hours(minutes)} of your study time has no session: there are not enough questions you have not seen recently. It opens up again as earlier ones become ready.</p> : null;

/** The time still ahead as a board of tiles, sized by hours. A tile opens the next week that has its topic. */
export function PlanTime({ domains = {}, tasks, today, onOpen }) {
  const minutesOf = list => list.reduce((sum, domain) => sum + (domains[domain.name] ?? 0), 0), total = minutesOf(DOMAINS), round = minutes => hours(Math.round(minutes / 60) * 60 || minutes);
  if (!total) return null;
  return <section className="plan-time"><h2 className="ps-h2">Where your time goes</h2><p className="ps-body">{round(total)} ahead. The bigger the tile, the more time a topic gets. Choose one to see when it is next.</p>
    <div className="plan-time__board">{[READING, MATH].map(section => {
      const mine = DOMAINS.filter(domain => domain.section === section && domains[domain.name] > 0).sort((a, b) => domains[b.name] - domains[a.name]), whole = minutesOf(mine);
      return whole > 0 && <div key={section} className="plan-time__half" data-tone={toneOf(section)}><h3>{section}<span>{round(whole)}</span></h3>
        <div className="plan-time__tiles">{[mine.slice(0, 2), mine.slice(2)].filter(row => row.length).map(row => <div key={row[0].name} style={{ flexGrow: minutesOf(row) }}>{row.map(domain => {
          const minutes = domains[domain.name], next = tasks.find(task => task.status === 'planned' && task.day >= today && task.objective?.domain === domain.name), big = minutes >= 60;
          return <button key={domain.name} type="button" disabled={!next} onClick={() => onOpen(weekStart(next.day))} style={{ '--grow': minutes, '--share': minutes / whole, flexGrow: minutes }}><strong>{big ? Math.round(minutes / 60) : minutes}<small>{big ? 'h' : 'min'}</small></strong><b>{domain.name}</b><span>{next ? `Next on ${shortDay(next.day)}` : 'In mixed practice'}</span></button>; })}</div>)}</div></div>; })}</div></section>;
}
