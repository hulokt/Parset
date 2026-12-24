// Who is in the room, what they are doing, and what the host can do about it.
import { useState } from 'react';
import ReportDialog from '../../components/account/ReportDialog';
import { Button, IconButton } from '../../components/ui/controls';
import { Ban, Bell, Crown, Flag, Mic, MicOff, MoreHorizontal, ScreenShare, UserPlus, X } from '../../components/ui/icons';
import { Dialog, Menu, MenuItem, MenuSeparator } from '../../components/ui/overlays';
import { chatBlockUser } from '../../lib/chat/chatApi';
import ChatAvatar from '../chat/ChatAvatar';
import { useChat } from '../chat/ChatProvider';
import InviteDialog from './InviteDialog';
import { colorOf } from './live';

export const nameOf = person => person.handle ? `@${person.handle}` : 'Someone';

/** What someone is doing, and whether that is what the room is waiting for. */
export function statusOf(person, room) {
  if (person.status === 'invited') return ['Invited', 'off'];
  if (room.status === 'ended') return [person.correct != null ? `${person.correct} of ${room.questions} right` : person.answered || person.finished ? 'Took part' : 'Joined', null];
  if (!person.online && person.user_id !== room.me) return ['Away', 'off'];
  if (room.status === 'lobby') return person.role === 'host' || person.ready ? ['Ready', 'good'] : ['Not ready', 'wait'];
  if (room.mode === 'together') return room.revealed ? ['Reviewing', null] : person.answered ? ['Has chosen', 'good'] : ['Thinking', 'wait'];
  return person.finished ? ['Finished', 'good'] : [`${person.answered} of ${room.questions} answered`, null];
}

export function RoomPeople({ room, run, session, onError, big, inviting: givenInviting, onInviting }) {
  const { connections, loadConnections } = useChat(), [reporting, setReporting] = useState(null), [asking, setAsking] = useState(null), [ownInviting, setOwnInviting] = useState(false), [busy, setBusy] = useState(false), [nudged, setNudged] = useState([]);
  const inviting = givenInviting ?? ownInviting, setInviting = onInviting ?? setOwnInviting, live = session?.live, talk = session?.calls, free = 6 - room.members.length, open = ['lobby', 'active'].includes(room.status);
  const block = async person => { setBusy(true); try { await chatBlockUser(person.user_id); void loadConnections?.(); await run('seen'); } catch { onError('We could not block them. Try again from Messages.'); } finally { setBusy(false); setAsking(null); } };
  const nudge = person => { if (!live.nudge(person.user_id)) return; setNudged(old => [...old, person.user_id]); setTimeout(() => setNudged(old => old.filter(id => id !== person.user_id)), 6000); };
  const people = [...room.members].sort((a, b) => (b.role === 'host') - (a.role === 'host') || (b.status === 'joined') - (a.status === 'joined'));
  return <><ul className="crew" data-big={big || undefined}>{people.map(person => { const mine = person.user_id === room.me, id = person.user_id, name = mine ? 'You' : nameOf(person), [state, tone] = statusOf(person, room);
    const inCall = talk?.room?.talking.includes(id), voice = mine ? { muted: talk?.voice.muted, screen: talk?.voice.sharing } : live?.peers[id]?.voice, race = room.mode === 'independent' && room.status === 'active' && person.status === 'joined';
    return <li key={id} data-tone={tone ?? undefined} style={{ '--who': colorOf(room.members, id), '--done': race ? `${100 * person.answered / room.questions}%` : undefined }}><ChatAvatar profile={{ label: person.handle, ...connections.find(item => item.user_id === id), user_id: id }} size={big ? 46 : 36} />
      <span className="crew__who"><strong>{name}{person.role === 'host' && <Crown weight="fill" aria-label="Host" />}</strong><small>{tone === 'wait' && nudged.includes(id) ? 'Nudged' : state}</small>{race && <i className="crew__bar" aria-hidden="true" />}</span>
      {live?.peers[id]?.hand && <span title="Hand raised" role="img" aria-label="Hand raised">✋</span>}
      {inCall && <span className="crew__voice" data-speaking={(talk.voice.speaking.includes(id) && !voice?.muted) || undefined}>{voice?.screen && <ScreenShare aria-label="Sharing their screen" />}{voice?.muted ? <MicOff aria-label="In the call, microphone off" /> : <Mic aria-label="In the call" />}</span>}
      {!mine && <Menu trigger={<IconButton icon={MoreHorizontal} label={`Options for ${name}`} />}>
        {room.is_host && room.status === 'lobby' && tone === 'wait' && live?.status === 'on' && <MenuItem icon={Bell} onSelect={() => nudge(person)}>Nudge</MenuItem>}
        {room.is_host && person.status === 'joined' && open && <MenuItem icon={Crown} onSelect={() => run('transfer', { user_id: id })}>Make host</MenuItem>}
        {room.is_host && open && <><MenuItem icon={X} onSelect={() => person.status === 'invited' ? run('remove', { user_id: id }) : setAsking({ kind: 'remove', person })}>{person.status === 'invited' ? 'Cancel invitation' : 'Remove from room'}</MenuItem><MenuSeparator /></>}
        <MenuItem icon={Flag} onSelect={() => setReporting({ name, context: 'room', contextId: room.id, subjectId: id })}>Report</MenuItem>
        <MenuItem icon={Ban} danger onSelect={() => setAsking({ kind: 'block', person })}>Block</MenuItem></Menu>}</li>; })}
    {room.is_host && open && free > 0 && <li className="crew__add"><button type="button" onClick={() => setInviting(true)}><i aria-hidden="true"><UserPlus /></i><span className="crew__who"><strong>Invite friends</strong><small>{free} {free === 1 ? 'place' : 'places'} left</small></span></button></li>}</ul>
    {inviting && <InviteDialog members={room.members} onInvite={id => run('invite', { user_id: id })} onClose={() => setInviting(false)} />}
    {asking && <Dialog open onOpenChange={next => { if (!next) setAsking(null); }} width={420} title={`${asking.kind === 'block' ? 'Block' : 'Remove'} ${nameOf(asking.person)}?`} footer={<><Button onClick={() => setAsking(null)}>Cancel</Button><Button variant="danger" busy={busy} onClick={() => asking.kind === 'block' ? block(asking.person) : run('remove', { user_id: asking.person.user_id }).then(() => setAsking(null))}>{asking.kind === 'block' ? 'Block' : 'Remove'}</Button></>}>
      <p className="ps-body">{asking.kind === 'block' ? 'You stop seeing their messages, and they cannot message or invite you. If one of you hosts this room, you are separated right away.' : 'They leave the room now. Answers they already gave stay in their own history.'}</p></Dialog>}
    <ReportDialog target={reporting} onClose={() => setReporting(null)} onBlock={reporting ? () => setAsking({ kind: 'block', person: room.members.find(item => item.user_id === reporting.subjectId) ?? { user_id: reporting.subjectId } }) : null} /></>;
}
