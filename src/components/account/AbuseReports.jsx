// Admins only: reports people sent from Messages and Study Together. The database refuses anyone else.
import { useCallback, useEffect, useState } from 'react';
import { isMissingFeature, REPORT_REASONS } from '../../lib/identity';
import { supabase } from '../../lib/supabaseClient';
import { Button, Disclosure, Field, Input } from '../ui/controls';
import './abuse-reports.css';

const reasonName = value => REPORT_REASONS.find(reason => reason.value === value)?.label ?? value;
const person = (handle, id) => handle ? `@${handle}` : id ? `Account ${id.slice(0, 8)}` : 'A deleted account';

function Report({ report, onDone }) {
  const [note, setNote] = useState('');
  const [state, setState] = useState('');
  async function resolve(event) {
    event.preventDefault();
    setState('busy');
    const { error } = await supabase.rpc('resolve_abuse_report', { p_report: report.id, p_resolution: note });
    if (error) setState('That could not be saved. Try again.'); else onDone(report.id);
  }
  return <li className="abuse-report">
    <p><strong>{reasonName(report.reason)}</strong> <span>{report.context === 'chat' ? 'Messages' : 'Study Together'}, {new Date(report.created_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span></p>
    <p>{person(report.reporter, report.reporter_id)} reported {person(report.subject, report.subject_id)}.</p>
    {report.evidence && <blockquote>{report.evidence}</blockquote>}
    {report.details && <p className="ps-small">Their note: {report.details}</p>}
    <form onSubmit={resolve}><Field label="What was done"><Input value={note} maxLength={500} required onChange={event => setNote(event.target.value)} /></Field>
      <Button type="submit" busy={state === 'busy'} disabled={!note.trim()}>Close report</Button></form>
    {state && state !== 'busy' && <p className="ps-notice ps-notice--error" role="alert">{state}</p>}
  </li>;
}

export default function AbuseReports() {
  const [state, setState] = useState({ status: 'loading', reports: [] });
  const load = useCallback(async () => {
    setState({ status: 'loading', reports: [] });
    const { data, error } = await supabase.rpc('open_abuse_reports');
    setState(error ? { status: isMissingFeature(error) ? 'unavailable' : 'error', reports: [] } : { status: 'ready', reports: data ?? [] });
  }, []);
  useEffect(() => { void load(); }, [load]);
  if (state.status === 'unavailable' || state.status === 'loading') return null;
  if (state.status === 'error') return <p className="abuse-reports ps-notice ps-notice--error" role="alert">Reports could not load. <Button size="sm" onClick={load}>Try again</Button></p>;
  if (!state.reports.length) return <p className="abuse-reports ps-small">No reports from students are open.</p>;
  return <div className="abuse-reports"><Disclosure title={`Reports from students (${state.reports.length} open)`}>
    <ul>{state.reports.map(report => <Report key={report.id} report={report} onDone={id => setState(current => ({ ...current, reports: current.reports.filter(item => item.id !== id) }))} />)}</ul>
  </Disclosure></div>;
}
