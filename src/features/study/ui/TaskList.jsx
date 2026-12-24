// The sessions of one day, with what a student can do about each.
import { useState } from 'react';
import { Button, IconButton, Input } from '../../../components/ui/controls';
import { ArrowUpRight, Calendar, Check, MoreHorizontal, Pin, PinOff, SkipForward, Undo2 } from '../../../components/ui/icons';
import { Dialog, Menu, MenuItem } from '../../../components/ui/overlays';
import { shiftDay } from '../../analytics/studyPerformance';
import { changeTask } from '../studyStore';
import { BLUEBOOK } from '../engine/planner';
import { KINDS, hours, plural, toneOf } from './bits';
import ScoreDialog from './ScoreDialog';

const STATES = { done: 'Done', skipped: 'Skipped', missed: 'Not done' };

export function TaskRow({ task, study, onError }) {
  const [moving, setMoving] = useState(false), [scores, setScores] = useState(false), [day, setDay] = useState(task.day), [busy, setBusy] = useState(false);
  const { today, userId, preferences, starting } = study, open = ['planned', 'in_progress'].includes(task.status), ahead = task.day > today;
  const act = async (action, when) => { setBusy(true); try { await changeTask(userId, task.id, action, when); setMoving(false); } catch (error) { onError(error.message); } finally { setBusy(false); } };
  const start = () => study.start(task).catch(error => onError(error.message || 'This session could not start. Try again.'));
  // A practice test happens in Bluebook, so the student says when it is done and brings the scores back.
  const exam = task.kind === 'practice_test', took = async () => { setBusy(true); try { await changeTask(userId, task.id, 'complete'); setScores(true); } catch (error) { onError(error.message); } finally { setBusy(false); } };
  const last = preferences.sat_date ? shiftDay(preferences.sat_date, -1) : shiftDay(today, 90);
  return <li className="task-row" data-state={task.status} data-tone={toneOf(task.objective?.section)}>
    <i className="task-row__mark" aria-hidden="true">{task.status === 'done' && <Check />}</i>
    <div className="task-row__copy"><strong>{task.title}</strong><small>{STATES[task.status] ? `${STATES[task.status]}. ` : ''}{!task.title.startsWith(KINDS[task.kind]) && `${KINDS[task.kind]}, `}{plural(task.questions, 'question')}, about {hours(task.minutes)}{task.pinned && open ? ', pinned' : ''}</small><p>{task.reason}</p></div>
    <div className="task-row__end">{exam ? open ? <><Button as="a" size="sm" href={BLUEBOOK} target="_blank" rel="noopener noreferrer">Open Bluebook<ArrowUpRight aria-hidden="true" /></Button><Button size="sm" variant={ahead ? 'secondary' : 'primary'} busy={busy} onClick={took}>I took it</Button></> : task.status === 'done' && <Button size="sm" onClick={() => setScores(true)}>Add scores</Button> : open && <Button size="sm" variant={task.status === 'in_progress' ? 'primary' : 'secondary'} busy={starting === task.id} disabled={Boolean(starting) && starting !== task.id} onClick={start} aria-label={`${task.status === 'in_progress' ? 'Resume' : 'Start'} ${task.title}`}>{task.status === 'in_progress' ? 'Resume' : ahead ? 'Start early' : 'Start'}</Button>}
      {task.status !== 'done' && <Menu trigger={<IconButton icon={MoreHorizontal} label={`Options for ${task.title}`} disabled={busy} />}>
        {task.status !== 'in_progress' && <MenuItem icon={Calendar} onSelect={() => setMoving(true)}>Move to another day</MenuItem>}
        {task.status === 'planned' && <MenuItem icon={task.pinned ? PinOff : Pin} onSelect={() => act(task.pinned ? 'unpin' : 'pin')}>{task.pinned ? 'Unpin' : 'Pin to this day'}</MenuItem>}
        {task.status === 'planned' && <MenuItem icon={SkipForward} onSelect={() => act('skip')}>Skip</MenuItem>}
        {task.status === 'skipped' && task.day >= today && <MenuItem icon={Undo2} onSelect={() => act('restore')}>Bring back</MenuItem>}
      </Menu>}</div>
    {scores && <ScoreDialog userId={userId} today={today} kind="practice" onClose={() => setScores(false)} onSaved={() => setScores(false)} />}
    {moving && <Dialog open onOpenChange={value => { if (!value) setMoving(false); }} title="Move this session" width={400} footer={<><Button onClick={() => setMoving(false)}>Cancel</Button><Button variant="primary" busy={busy} disabled={!day || day < today || day > last} onClick={() => act('move', day)}>Move</Button></>}>
      <p className="ps-body">{task.title} will stay on the day you choose, even when your plan changes.</p><label className="ps-field">Day<Input type="date" min={today} max={last} value={day} onChange={event => setDay(event.target.value)} /></label></Dialog>}
  </li>;
}

export default function TaskList({ tasks, label, ...props }) { return <ul className="task-list" aria-label={label}>{tasks.map(task => <TaskRow key={task.id} task={task} {...props} />)}</ul>; }
