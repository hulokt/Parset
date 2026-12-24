// Choose or change the username people use to find this account.
import { useEffect, useState } from 'react';
import { claimHandle, cleanHandle, HANDLE_HINT, useHandle } from '../../lib/identity';
import { Button, Field, Input } from '../ui/controls';

export default function UsernameForm({ onDone, action = 'Save username', autoFocus }) {
  const { handle, status } = useHandle();
  const [text, setText] = useState(handle ?? '');
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (handle) setText(handle); }, [handle]);
  if (status === 'unavailable') return <p className="ps-body">Usernames are not available yet. Your existing chats keep working.</p>;
  const submit = async event => {
    event.preventDefault(); event.stopPropagation();
    setBusy(true); setProblem(null);
    try { const next = await claimHandle(text); setSaved(true); onDone?.(next); } catch (error) { setProblem(error.message); } finally { setBusy(false); }
  };
  return <form className="username-form" onSubmit={submit} noValidate>
    <Field label="Username" hint={problem ? null : saved ? 'Saved.' : HANDLE_HINT} error={problem}>
      <Input value={text} autoFocus={autoFocus} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={21} placeholder="maya_studies" aria-invalid={problem ? true : undefined}
        onChange={event => { setText(event.target.value); setProblem(null); setSaved(false); }} /></Field>
    <Button type="submit" variant="primary" busy={busy} disabled={status === 'loading' || !text.trim() || cleanHandle(text) === handle}>{action}</Button>
  </form>;
}
