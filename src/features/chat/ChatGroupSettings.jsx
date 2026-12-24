// Details for a group: name and photo, members and their roles, shared files, leaving.
import { useState } from 'react';
import { LogOut, MoreHorizontal, Pencil, ShieldCheck, Trash2, UserPlus, X } from '../../components/ui/icons';
import { Button, Checkbox, Field, IconButton, Input, Textarea } from '../../components/ui/controls';
import { Menu, MenuItem } from '../../components/ui/overlays';
import { profileLabel } from '../../lib/chat/chatProfile';
import { PhotoButton } from './ChatCreateGroupForm';
import { SharedFiles } from './ChatProfileDrawer';
import ChatAvatar from './ChatAvatar';

const RANK = { owner: 0, admin: 1, member: 2 };

export default function ChatGroupSettings({ conversation, members, pendingInvites, messages, profiles, currentUserId, myRole, busy, onClose, onOpenProfile, onSave, onPhoto, onInvite, onPromote, onDemote, onRemove, onLeave, onArchive }) {
  const isOwner = myRole === 'owner', isAdmin = isOwner || myRole === 'admin';
  const [form, setForm] = useState(null);
  const active = members.filter(m => m.status === 'active').sort((a, b) => (RANK[a.role] ?? 2) - (RANK[b.role] ?? 2));
  const avatar = <ChatAvatar profile={{ display_name: conversation.name, avatar_url: conversation.avatar_url }} isGroup size={96} />;
  const edit = key => event => setForm({ ...form, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value });
  return <>
    <header className="chat-details-head"><h2 className="ps-h3">Group details</h2><IconButton label="Close details" icon={X} onClick={onClose} /></header>
    <div className="chat-scroll chat-details">
      <div className="chat-who">{isAdmin ? <PhotoButton label="Change group photo" disabled={busy} onPick={onPhoto}>{avatar}</PhotoButton> : avatar}
        {form ? <form onSubmit={async event => { event.preventDefault(); if (form.name.trim() && await onSave({ ...form, name: form.name.trim(), description: form.description.trim() })) setForm(null); }}>
          <Field label="Name"><Input autoFocus maxLength={40} value={form.name} onChange={edit('name')} /></Field>
          <Field label="Description"><Textarea rows={3} maxLength={200} value={form.description} onChange={edit('description')} /></Field>
          <Checkbox label="Members can invite others" checked={form.allow_member_invites} onChange={edit('allow_member_invites')} />
          <div><Button onClick={() => setForm(null)}>Cancel</Button><Button type="submit" variant="primary" busy={busy} disabled={!form.name.trim()}>Save</Button></div>
        </form> : <><h3>{conversation.name || 'Group'}</h3>{conversation.description && <p>{conversation.description}</p>}
          {isAdmin && <Button size="sm" icon={Pencil} onClick={() => setForm({ name: conversation.name ?? '', description: conversation.description ?? '', allow_member_invites: !!conversation.allow_member_invites })}>Edit</Button>}</>}
      </div>
      <section className="chat-members"><h3>{active.length} {active.length === 1 ? 'member' : 'members'}</h3>
        <ul>
          {(isAdmin || conversation.allow_member_invites) && <li><button type="button" onClick={onInvite}><span aria-hidden="true"><UserPlus /></span><b>Add people</b></button></li>}
          {active.map(m => { const mine = m.user_id === currentUserId, name = profileLabel(profiles[m.user_id]), canRemove = isAdmin && !mine && m.role !== 'owner'; return <li key={m.user_id}>
            <button type="button" onClick={() => onOpenProfile(m.user_id)}><ChatAvatar profile={profiles[m.user_id]} size={40} /><b>{name}{mine && ' (you)'}</b>{m.role !== 'member' && <small>{m.role === 'owner' ? 'Owner' : 'Admin'}</small>}</button>
            {canRemove && <Menu trigger={<IconButton label={`Manage ${name}`} icon={MoreHorizontal} />}>
              {isOwner && <MenuItem icon={ShieldCheck} onSelect={() => m.role === 'admin' ? onDemote(m.user_id) : onPromote(m.user_id)}>{m.role === 'admin' ? 'Remove as admin' : 'Make admin'}</MenuItem>}
              <MenuItem danger icon={Trash2} onSelect={() => onRemove(m.user_id)}>Remove from group</MenuItem></Menu>}
          </li>; })}
          {pendingInvites.map(i => <li key={i.id} data-pending><div><ChatAvatar profile={profiles[i.invited_user_id]} size={40} /><b>{profileLabel(profiles[i.invited_user_id])}</b><small>Invited</small></div></li>)}
        </ul></section>
      <SharedFiles messages={messages} conversationId={conversation.id} />
      <div className="chat-details__end">{isOwner ? <button type="button" onClick={onArchive}><Trash2 aria-hidden="true" />Archive group</button> : <button type="button" onClick={onLeave}><LogOut aria-hidden="true" />Leave group</button>}</div>
    </div>
  </>;
}
