// Tells the Parset team about someone. The person reported is never told.
import { useState } from 'react';
import { REPORT_REASONS, reportAbuse } from '../../lib/identity';
import { Button, Field, Textarea } from '../ui/controls';
import { Dialog, Select } from '../ui/overlays';

/** target: { name, context: 'chat' | 'room', contextId, subjectId, itemId } or null when closed. */
export default function ReportDialog({ target, onClose, onBlock }) {
  return <Dialog open={!!target} onOpenChange={open => { if (!open) onClose(); }} title={target ? `Report ${target.name}` : ''} width={460}
    description="Your report goes to the Parset team. They are not told who sent it.">{target && <Body key={target.subjectId} target={target} onClose={onClose} onBlock={onBlock} />}</Dialog>;
}

function Body({ target, onClose, onBlock }) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [state, setState] = useState('idle');
  const [problem, setProblem] = useState(null);
  if (state === 'sent') return <div className="report-form"><p className="ps-body" role="status">Report sent. Thank you for telling us.</p><div>{onBlock && <Button onClick={() => { onClose(); onBlock(); }}>Block {target.name} too</Button>}<Button variant="primary" onClick={onClose}>Done</Button></div></div>;
  return <form className="report-form" onSubmit={async event => {
    event.preventDefault();
    if (!reason) { setProblem('Choose what is wrong.'); return; }
    setState('busy'); setProblem(null);
    try { await reportAbuse({ ...target, reason, details: details.trim() }); setState('sent'); } catch (error) { setProblem(error.message); setState('idle'); }
  }}>
    <Select label="What is wrong?" block options={REPORT_REASONS} value={reason} onChange={value => { setReason(value); setProblem(null); }} />
    <Field label="Details (optional)" hint={target.itemId ? 'The message you picked is included.' : null}><Textarea rows={3} maxLength={1000} value={details} onChange={event => setDetails(event.target.value)} /></Field>
    {problem && <p className="ps-field__error" role="alert">{problem}</p>}
    <div><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="danger" busy={state === 'busy'}>Send report</Button></div>
  </form>;
}
