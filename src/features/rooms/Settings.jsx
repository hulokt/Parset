// How a live session runs. The host chooses, and everyone follows.
import { Select } from '../../components/ui/overlays';

const SWITCHES = [['cursors', 'Live cursors', 'See where each person is pointing'], ['marking', 'Shared marks', 'Highlights and crossed-out answers'], ['board', 'Whiteboard and notes', null], ['auto', 'Reveal automatically', 'Once everyone has chosen']];
export const PICKS = [{ value: 'live', label: 'As people choose' }, { value: 'after', label: 'Once everyone has chosen' }, { value: 'reveal', label: 'With the answer' }];
const EACH = [['0', 'No limit'], ['30', '30 seconds'], ['60', '1 minute'], ['90', '90 seconds'], ['120', '2 minutes']].map(([value, label]) => ({ value, label }));

/** `timed` adds the time for each question, which the lobby already shows with the questions. */
export default function RoomSettings({ settings, onChange, timed }) {
  return <div className="setup-rows">
    <div><span>Show each other’s answers</span><Select label="Show each other’s answers" value={settings.picks} onChange={picks => onChange({ picks })} options={PICKS} /></div>
    {timed && <div><span>Time for each question</span><Select label="Time for each question" value={String(settings.seconds)} onChange={value => onChange({ seconds: Number(value) })} options={EACH} /></div>}
    {SWITCHES.map(([key, label, about]) => <label key={key}><span>{label}{about && <small>{about}</small>}</span><input type="checkbox" role="switch" checked={settings[key]} onChange={event => onChange({ [key]: event.target.checked })} /></label>)}
  </div>;
}
