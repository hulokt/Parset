// New group: a photo, a name, and who to invite, in one step.
import { useEffect, useState } from 'react';
import { Check, Image } from '../../components/ui/icons';
import { Button, Checkbox, Field, Input } from '../../components/ui/controls';
import ProfileAvatarPickerModal from '../../components/account/ProfileAvatarPickerModal';
import { profileLabel } from '../../lib/chat/chatProfile';
import ChatAvatar from './ChatAvatar';

/** Picks and crops a photo. `children` is the current picture. */
export function PhotoButton({ label, children, onPick, disabled }) {
  const [file, setFile] = useState(null);
  return <>
    <label className="chat-photo" title={label}>{children}<i aria-hidden="true"><Image /></i>
      <input type="file" className="ps-sr" aria-label={label} accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={event => { setFile(event.target.files?.[0] ?? null); event.target.value = ''; }} /></label>
    <ProfileAvatarPickerModal open={!!file} file={file} busy={disabled} onClose={() => setFile(null)} onConfirm={async cropped => { await onPick(cropped); setFile(null); }} />
  </>;
}

export default function ChatCreateGroupForm({ contacts, profiles, onCreate }) {
  const [name, setName] = useState('');
  const [members, setMembers] = useState([]);
  const [open, setOpen] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!photo) return undefined;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const submit = async event => {
    event.preventDefault();
    if (!name.trim()) { setError('Give the group a name.'); return; }
    setBusy(true); setError(null);
    try { await onCreate({ name: name.trim(), description: '', allow_member_invites: open, max_members: 50, members, avatarFile: photo }); } catch (problem) { setError(problem.message); setBusy(false); }
  };
  return <form className="chat-group-form" onSubmit={submit} noValidate>
    <div className="chat-group-form__top"><PhotoButton label={photo ? 'Change group photo' : 'Add a group photo'} disabled={busy} onPick={setPhoto}><ChatAvatar profile={{ display_name: name || 'Group', avatar_url: preview }} isGroup size={72} /></PhotoButton>
      <Field label="Group name" error={error}><Input autoFocus maxLength={40} value={name} onChange={event => { setName(event.target.value); setError(null); }} /></Field></div>
    <fieldset><legend>Invite {members.length > 0 && <span>{members.length} selected</span>}</legend>
      {contacts.length ? <ul>{contacts.map(c => { const on = members.includes(c.user_id); return <li key={c.user_id}><label data-on={on || undefined}><ChatAvatar profile={profiles[c.user_id] ?? c} size={40} /><b>{c.label || profileLabel(c)}</b>
        <input type="checkbox" className="ps-sr" checked={on} onChange={() => setMembers(on ? members.filter(id => id !== c.user_id) : [...members, c.user_id])} /><i aria-hidden="true"><Check /></i></label></li>; })}</ul>
        : <p className="chat-find__note">People you are connected with appear here.</p>}</fieldset>
    <Checkbox label="Members can invite others" checked={open} onChange={event => setOpen(event.target.checked)} />
    <Button type="submit" variant="primary" size="lg" busy={busy}>Create group</Button>
  </form>;
}
