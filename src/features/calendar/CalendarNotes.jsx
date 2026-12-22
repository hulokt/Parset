import { useEffect, useRef, useState } from 'react';
import NoteField from '../../components/ui/NoteField';
import { Button } from '../../components/ui/controls';
import { sanitizeHtml } from '../../lib/sanitizeHtml';
import { calendarDate } from './calendarModel';
import { dateLabel } from './CalendarViews';

/** One autosaved note per day. `drafts` outlives day changes so a slow save is never lost. */
export default function CalendarNotes({ day, events, save, drafts }) {
  const pending = useRef(null);
  const note = events.find(event => event.type === 'notes' && event.date === day);
  const [draft, setDraft] = useState(drafts.current.get(day)?.content ?? note?.content ?? '');
  const [state, setState] = useState(drafts.current.get(day)?.status ?? '');
  useEffect(() => {
    let current = true;
    const existing = drafts.current.get(day);
    void existing?.queue?.then(() => { if (current && drafts.current.get(day) === existing) setState(existing.status); });
    return () => { current = false; };
  }, [day, drafts]);
  const noteId = useRef(note?.id);
  useEffect(() => {
    if (!drafts.current.has(day) && !noteId.current) { setDraft(note?.content || ''); noteId.current = note?.id; }
  }, [day, drafts, note]);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (pending.current) { clearTimeout(pending.current.timer); pending.current.run(); }
    };
  }, []);
  const change = html => {
    const content = sanitizeHtml(html);
    const previous = drafts.current.get(day);
    const record = { content, status: 'Saving', queue: previous?.queue };
    drafts.current.set(day, record);
    setDraft(content);
    setState(record.status);
    if (pending.current) clearTimeout(pending.current.timer);
    noteId.current ||= 'notes-' + day;
    const run = () => {
      pending.current = null;
      const finish = status => {
        if (drafts.current.get(day) !== record) return;
        record.status = status;
        if (mounted.current) setState(status);
      };
      record.queue = Promise.resolve(previous?.queue).catch(() => {}).then(() => save({
        id: noteId.current, type: 'notes', title: 'Daily Notes', content, date: day, startAt: calendarDate(day).toISOString(),
      })).then(() => finish('Saved'), () => finish('Could not save'));
    };
    pending.current = { run, timer: setTimeout(run, 650) };
  };
  return <section className="day-notes"><header><h3 className="ps-h3">Notes</h3><small role="status" data-error={state === 'Could not save' || undefined}>{state}</small></header>
    <NoteField value={draft} onChange={change} placeholder="Plans, formulas to remember, questions for your teacher" title={`Notes, ${dateLabel(calendarDate(day))}`} label={`Notes for ${dateLabel(calendarDate(day))}`} />
    {state === 'Could not save' && <Button size="sm" onClick={() => change(draft)}>Try again</Button>}
  </section>;
}
