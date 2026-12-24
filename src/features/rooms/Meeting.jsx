// The way out when a network will not carry a direct call: the host shares a meeting they already use. Kept out of the normal path.
import { useState } from 'react';
import { Button, Field, Input } from '../../components/ui/controls';
import { Dialog } from '../../components/ui/overlays';
import { callService, cleanCall } from './callLink';

export function MeetingDialog({ onClose, onSave }) {
  const [text, setText] = useState(''), ready = callService(text);
  return <Dialog open onOpenChange={next => { if (!next) onClose(); }} title="Use another meeting app" description="Everyone in the room gets a button that opens your meeting in a new tab." width={440}><form className="room-meeting" onSubmit={event => { event.preventDefault(); if (ready) { onSave(cleanCall(text)); onClose(); } }}>
    <Field label="Meeting link" error={text.trim() && !ready ? 'Use a link from Zoom, Google Meet, Teams, Discord, Whereby or Jitsi.' : null}><Input autoFocus value={text} onChange={event => setText(event.target.value)} /></Field><div><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" disabled={!ready}>Share the link</Button></div></form></Dialog>;
}
export const MeetingLink = ({ room, settings, changeSettings }) => settings.call && <p className="room-meeting-link">The call is on {callService(settings.call)}.<a href={settings.call} target="_blank" rel="noopener noreferrer">Open {callService(settings.call)}</a>{room.is_host && <button type="button" onClick={() => changeSettings({ call: null })}>Remove</button>}</p>;
