// Starting a room: who is joining and what you will work on, on one page, then one button.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { routes } from '../../app/routes';
import CopyUsername from '../../components/account/CopyUsername';
import { Button } from '../../components/ui/controls';
import { Check } from '../../components/ui/icons';
import { useHandle } from '../../lib/identity';
import ChatAvatar from '../chat/ChatAvatar';
import { useChat } from '../chat/ChatProvider';
import { storeSettings } from './live';
import { createRoom } from './roomsStore';
import Setup, { planOf, START } from './Setup';

export default function NewRoom({ people = [], onMore, onError }) {
  const { connections } = useChat(), { handle, status } = useHandle(), navigate = useNavigate(), [setup, setSetup] = useState(START), [invited, setInvited] = useState(people), [busy, setBusy] = useState(false);
  const guests = connections.filter(person => invited.includes(person.user_id)), names = guests.map(person => person.handle ? `@${person.handle}` : person.label);
  const open = async () => {
    // Friends know you by your username, so a new account picks one first.
    if (status === 'ready' && !handle) { onMore({ people: invited }); return; }
    setBusy(true); onError('');
    try {
      const plan = planOf(setup), id = crypto.randomUUID();
      if (!plan.questions.length) throw new Error('No questions match those choices.');
      storeSettings(id, { seconds: setup.each });
      const room = await createRoom({ id, name: `${handle ?? 'Study'}’s room`, topic: plan.topic, mode: plan.mode, questions: plan.questions, seconds: plan.seconds, invite: guests.map(person => person.user_id) });
      navigate(routes.studyRoom(room.id), { state: { level: setup.level, inviting: !guests.length } });
    } catch (error) { onError(error.message); setBusy(false); }
  };
  return <section className="new-room" aria-label="Start a session">
    <div className="new-room__who"><h2 className="ps-h2">Who is joining?</h2>
      {connections.length ? <ul className="pick-people">{connections.map(person => { const on = invited.includes(person.user_id); return <li key={person.user_id}><button type="button" aria-label={person.handle ? `@${person.handle}` : person.label} aria-pressed={on} disabled={!on && guests.length >= 5} onClick={() => setInvited(old => on ? old.filter(id => id !== person.user_id) : [...old, person.user_id])}><ChatAvatar profile={person} size={38} /><span>{person.handle ? `@${person.handle}` : person.label}</span><i aria-hidden="true"><Check /></i></button></li>; })}</ul>
        : <div className="invite-none"><p className="ps-body">Add a friend first. Send them your username, or look them up with theirs.</p>{handle && <CopyUsername handle={handle} />}<Button as={Link} to={routes.messages}>Add a friend</Button></div>}</div>
    <div className="new-room__what"><h2 className="ps-h2">What will you work on?</h2><Setup value={setup} onChange={setSetup} />
      <button type="button" className="ps-link" onClick={() => onMore({ people: invited })}>Choose exact skills or plan it for later</button></div>
    <footer className="room-bar"><p>{guests.length ? `${names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(' and ')} will be invited.` : 'You can also invite people from inside the room.'}</p><Button size="lg" variant="primary" busy={busy} onClick={open}>Open the room</Button></footer>
  </section>;
}
