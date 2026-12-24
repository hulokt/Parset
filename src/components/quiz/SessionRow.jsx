import { Link } from 'react-router-dom';
import { studyTime } from '../../features/analytics/studyPerformance';
import { OutcomeBar } from '../charts';
import { Button, ProgressBar } from '../ui/controls';
import { ChevronRight } from '../ui/icons';
import './sessionRow.css';

/** One quiz. A finished one links to its results; pass `onResume` for one still in progress. */
export default function SessionRow({ to, date, weekday, title, mode, number, detail, correct, incorrect, unanswered = 0, answered = 0, score, total, seconds, menu, onClick, onResume, busy, sameDay }) {
  const open = Boolean(onResume), name = `${title}, ${date}`;
  return <li className="session-row" data-open={open || undefined} data-same-day={sameDay || undefined}>
    {open ? <button type="button" className="ps-row-link" onClick={onResume} disabled={busy} aria-label={`Resume ${name}, ${answered} of ${total || 'unknown'} answered`} />
      : <Link className="ps-row-link" to={to} onClick={onClick} aria-label={`${name}${score == null ? '' : `, ${score}%`}`} />}
    <span className="session-row__date"><strong>{date}</strong><small>{weekday}</small></span>
    <span className="session-row__name"><strong title={title}>{title}</strong><small>{mode}{number && <> {number}</>}</small></span>
    <span className="session-row__detail" title={detail}>{detail}</span>
    {open ? <span className="session-row__score"><span><strong className="session-row__state">In progress</strong><small>{answered} of {total || '?'}</small></span><ProgressBar label={`${title}: questions answered`} value={answered} max={total || 1} /></span>
      : <span className="session-row__score"><span><strong>{score == null ? '—' : `${score}%`}</strong><small>{total ? `${correct} of ${total}` : ''}</small></span><OutcomeBar correct={correct} incorrect={incorrect} unanswered={unanswered} /></span>}
    <span className="session-row__time">{open ? <Button size="sm" busy={busy} tabIndex={-1} aria-hidden="true" onClick={onResume}>Resume</Button> : seconds ? studyTime(seconds) : '—'}</span>
    <span className="session-row__end">{menu}<ChevronRight aria-hidden="true" /></span>
  </li>;
}

export const SessionList = ({ children, label }) => <ul className="session-list" aria-label={label}>{children}</ul>;
