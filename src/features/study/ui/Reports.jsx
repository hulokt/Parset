// Saved results: which one the plan uses, how they changed, and full control to correct or delete them.
import { useState } from 'react';
import { Button, IconButton } from '../../../components/ui/controls';
import { MoreHorizontal, Pencil, Plus, Star, Trash2 } from '../../../components/ui/icons';
import { Dialog, Menu, MenuItem } from '../../../components/ui/overlays';
import { MATH, READING } from '../taxonomy';
import { chooseReport, deleteReport } from '../studyStore';
import { reportName, shortDay } from './bits';
import ScoreDialog from './ScoreDialog';

/** Now and the goal on the test's own scale. */
function Goal({ now, goal }) {
  const at = value => `${100 * (Math.min(1600, Math.max(400, value)) - 400) / 1200}%`;
  return <div className="goal" role="img" aria-label={now ? `You are at ${now}. Your goal is ${goal}.` : `Your goal is ${goal}.`}><div className="goal__track">{now && goal > now && <i style={{ left: at(now), right: `calc(100% - ${at(goal)})` }} />}{now && <b data-now style={{ left: at(now) }} />}<b style={{ left: at(goal) }} /></div>
    <p>{now ? now >= goal ? <>You are at <strong>{now}</strong>, past your goal of {goal}</> : <><strong>{goal - now} points</strong> from {now} to your goal of {goal}</> : <>Your goal is <strong>{goal}</strong></>}</p></div>;
}

export default function Reports({ study, onError, all = false }) {
  const { reports, report, userId, today } = study, [editing, setEditing] = useState(null), [removing, setRemoving] = useState(null), [busy, setBusy] = useState(false);
  const act = async (work, done) => { setBusy(true); try { await work(); done?.(); } catch (error) { onError(error.message); } finally { setBusy(false); } };
  const comparable = reports.filter(item => item.total && item.test_date), shown = all ? reports : reports.slice(0, 3);
  const previous = item => comparable.find(other => other.assessment === item.assessment && other.kind === item.kind && other.test_date < item.test_date);
  return <section className="home-panel"><div className="home-panel__head"><h2 className="ps-h3">Scores</h2><Button size="sm" icon={Plus} onClick={() => setEditing('new')}>{reports.length ? 'Add' : 'Add scores'}</Button></div>
    {study.preferences?.goal_total && <Goal now={report?.assessment === 'SAT' ? report.total : null} goal={study.preferences.goal_total} />}
    {!reports.length ? <p className="ps-body">Upload a report or a practice test, and your plan starts from it.</p>
      : <ul className="reports">{shown.map(item => { const before = item.total && item.test_date ? previous(item) : null, change = before ? item.total - before.total : 0; return <li key={item.id}><div><strong>{item.total ?? '—'}</strong><span>{reportName(item)}{item.test_date ? `, ${shortDay(item.test_date, { month: 'short', day: 'numeric', year: 'numeric' })}` : ', no date'}</span>
        <small>{READING} {item.reading ?? '—'}, {MATH} {item.math ?? '—'}{before ? `. ${change > 0 ? `${change} more than` : change < 0 ? `${-change} less than` : 'Same as'} ${shortDay(before.test_date)}` : ''}</small>{item.id === report?.id && reports.length > 1 && <em>Used for your plan</em>}</div>
        <Menu trigger={<IconButton icon={MoreHorizontal} label={`Options for ${reportName(item)} ${item.total ?? ''}`} disabled={busy} />}><MenuItem icon={Pencil} onSelect={() => setEditing(item)}>Correct scores</MenuItem>{item.id !== report?.id && <MenuItem icon={Star} onSelect={() => act(() => chooseReport(userId, item.id))}>Use for my plan</MenuItem>}<MenuItem danger icon={Trash2} onSelect={() => setRemoving(item)}>Delete</MenuItem></Menu></li>; })}</ul>}
    {editing && <ScoreDialog userId={userId} today={today} report={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => setEditing(null)} />}
    {removing && <Dialog open onOpenChange={open => { if (!open && !busy) setRemoving(null); }} title="Delete these scores?" width={420} footer={<><Button onClick={() => setRemoving(null)} disabled={busy}>Cancel</Button><Button variant="danger" busy={busy} onClick={() => act(() => deleteReport(userId, removing.id), () => setRemoving(null))}>Delete</Button></>}><p className="ps-body">They are removed from your account, and your plan stops using them. Your practice history stays.</p></Dialog>}
  </section>;
}
