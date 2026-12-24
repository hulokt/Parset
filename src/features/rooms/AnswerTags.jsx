// Who else is on an answer. The names sit on the edge of that answer, in each person's color, and the answer keeps its own look:
// a filled circle and a filled background only ever mean your own choice, and green and red only ever mean right and wrong.
import { X } from '../../components/ui/icons';
import ChatAvatar from '../chat/ChatAvatar';

/** `people` and `crossed`: [{ id, name, color, profile }]. */
export default function AnswerTags({ people, crossed, revealed }) {
  if (!people.length && !crossed.length) return null;
  const shown = people.slice(0, people.length > 3 ? 2 : 3), rest = people.length - shown.length, named = people.length < 3, words = [people.length && `Chosen by ${people.map(person => person.name).join(', ')}`, crossed.length && `Crossed out by ${crossed.map(person => person.name).join(', ')}`].filter(Boolean).join('. ');
  return <>{people.length > 0 && !revealed && <span className="room-ring-out" aria-hidden="true" style={{ '--ring': people.length === 1 ? people[0].color : `linear-gradient(100deg, ${people.map((person, index) => `${person.color} ${100 * index / people.length}% ${100 * (index + 1) / people.length}%`).join(', ')})` }} />}
    <span className="ps-sr">{words}</span><ul className="room-tags" aria-hidden="true">
      {crossed.length > 0 && <li data-out=""><X />{crossed.length === 1 ? crossed[0].name : crossed.length}</li>}
      {shown.map(person => <li key={person.id} data-named={named || undefined} style={{ '--who': person.color }}><ChatAvatar profile={person.profile} size={18} />{named && <b>{person.name}</b>}</li>)}
      {rest > 0 && <li data-rest="">+{rest}</li>}</ul></>;
}
