import { Button, Checkbox, Field, Input, Textarea } from '../../components/ui/controls';
import { Dialog, Select } from '../../components/ui/overlays';
import { timeFormat } from './CalendarViews';

const REPEAT = [{ value: '', label: 'Does not repeat' }, { value: 'RRULE:FREQ=WEEKLY;COUNT=4', label: 'Weekly for 4 weeks' }, { value: 'RRULE:FREQ=WEEKLY;COUNT=12', label: 'Weekly for 12 weeks' }];
const calendarsOf = list => list.map(item => ({ value: item.id, label: item.summary }));
const Labelled = ({ label, children }) => <div className="ps-field"><span aria-hidden="true">{label}</span>{children}</div>;

export function EventEditor({ editor, patch, google, writable, conflicts, availability, message, busy, onFindSlot, onSave, onClose }) {
  const linked = google?.canWrite && google.links?.some(item => item.event_id === editor.event?.relationalId);
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }} title={editor.event ? 'Edit event' : 'New event'} width={480}
    footer={<><Button disabled={busy} onClick={onClose}>Cancel</Button><Button variant="primary" type="submit" form="calendar-event" busy={busy}>Save</Button></>}>
    <form id="calendar-event" className="event-form" onSubmit={onSave}>
      <Field label="Title"><Input required maxLength={200} autoFocus value={editor.title} onChange={event => patch({ title: event.target.value })} /></Field>
      <div className="event-form__pair"><Field label="Starts"><Input required type="date" value={editor.day} onChange={event => patch({ day: event.target.value, endDay: editor.endDay === editor.day ? event.target.value : editor.endDay })} /></Field>
        {!editor.allDay && <Field label="Start time"><Input required type="time" value={editor.start} onChange={event => patch({ start: event.target.value })} /></Field>}
        <Field label="Ends"><Input required type="date" min={editor.day} value={editor.endDay} onChange={event => patch({ endDay: event.target.value })} /></Field>
        {!editor.allDay && <Field label="End time"><Input required type="time" value={editor.end} onChange={event => patch({ end: event.target.value })} /></Field>}</div>
      <Checkbox label="All day" checked={editor.allDay} onChange={event => patch({ allDay: event.target.checked })} />
      {conflicts.length > 0 && <div className="event-form__conflict" role="status"><span>Overlaps {conflicts.length === 1 ? conflicts[0].title : `${conflicts.length} other events`}.</span>{!editor.allDay && <Button size="sm" onClick={onFindSlot}>Find a free time</Button>}</div>}
      {availability && <p className="ps-body" role="status">{availability}</p>}
      <Field label="Details"><Textarea rows={2} maxLength={3000} value={editor.description} onChange={event => patch({ description: event.target.value })} /></Field>
      {!editor.event?.quiz && <Labelled label="Repeat"><Select block label="Repeat" value={editor.recurrence} options={REPEAT} onChange={recurrence => patch({ recurrence })} /></Labelled>}
      {!editor.event && google?.canWrite && <Labelled label="Save to"><Select block label="Save to" value={editor.destination} onChange={destination => patch({ destination })} options={[{ value: 'parset', label: 'Parset' }, { value: 'google', label: 'Google Calendar' }, { value: 'both', label: 'Parset and Google Calendar' }]} /></Labelled>}
      {linked && <Checkbox label="Also update the Google Calendar copy" checked={editor.syncExisting === true} onChange={event => patch({ syncExisting: event.target.checked })} />}
      {editor.destination !== 'parset' && <Labelled label="Google calendar"><Select block label="Choose a calendar" value={editor.calendarId || undefined} options={calendarsOf(writable)} onChange={calendarId => patch({ calendarId })} /></Labelled>}
      {message && <p className="ps-notice ps-notice--error" role="alert">{message}</p>}
    </form>
  </Dialog>;
}

export function GoogleDialog({ google, calendars, writable, lastSync, busy, message, sources, onSources, onAsk, onRefresh, onClose }) {
  const preferences = google?.preferences;
  const connected = google?.connected;
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }} title="Google Calendar" width={480}
    footer={connected ? <><Button variant="ghost" disabled={busy} onClick={() => onAsk('disconnect')}>Disconnect</Button><Button disabled={busy} onClick={() => onAsk('connect', { write: google.canWrite })}>Reconnect</Button><Button disabled={busy} onClick={onRefresh}>Sync now</Button></>
      : google?.configured && <Button variant="primary" busy={busy} onClick={() => onAsk('connect')}>Connect Google Calendar</Button>}>
    <div className="event-form">
      {!google ? <p className="ps-body" role="status">Checking the connection</p> : !google.configured ? <p className="ps-body">{google.unavailable ? 'The connection could not be checked. Try again later.' : 'Google Calendar is not available yet.'}</p>
        : !connected ? <p className="ps-body">See your classes and plans beside your study sessions. You choose which calendars appear.</p> : <>
          <p className="ps-body">{google.account || 'Connected'}{lastSync && `, synced ${timeFormat.format(lastSync)}`}</p>
          {!google.readPermission && <p className="ps-notice">Google gave limited access. Reconnect to load your calendars.</p>}
          <fieldset><legend>Show in this calendar</legend>
            <Checkbox label="Parset sessions" checked={sources.parset} onChange={event => onSources({ ...sources, parset: event.target.checked })} />
            <Checkbox label="Google events" checked={sources.google} onChange={event => onSources({ ...sources, google: event.target.checked })} /></fieldset>
          {calendars.length > 0 && <fieldset><legend>Google calendars</legend>{calendars.map(item => <Checkbox key={item.id} label={item.summary} disabled={busy} checked={preferences.selected.includes(item.id)}
            onChange={event => onAsk('preferences', { ...preferences, selected: event.target.checked ? [...preferences.selected, item.id] : preferences.selected.filter(id => id !== item.id) })} />)}</fieldset>}
          <Checkbox label="Hide titles and show only busy times" disabled={busy} checked={preferences.busyOnly} onChange={event => onAsk('preferences', { ...preferences, busyOnly: event.target.checked })} />
          {google.canWrite ? <Labelled label="Save new events to"><Select block label="Choose a calendar" disabled={busy} value={preferences.destination || undefined} options={calendarsOf(writable)} onChange={destination => onAsk('preferences', { ...preferences, destination })} /></Labelled>
            : <Button disabled={busy} onClick={() => onAsk('connect', { write: true })}>Allow adding events to Google</Button>}
        </>}
      {message && <p className="ps-notice" role="status">{message}</p>}
    </div>
  </Dialog>;
}
