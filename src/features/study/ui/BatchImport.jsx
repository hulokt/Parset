// Several reports at once: each is read on this device, shown in date order, and saved only after the student confirms.
import { useEffect, useState } from 'react';
import { Button, Input } from '../../../components/ui/controls';
import { FileText } from '../../../components/ui/icons';
import { Dialog } from '../../../components/ui/overlays';
import { confirmedReport, reportProblems } from '../report/parse';
import { byTestDate } from '../report/trends';
import { saveReport } from '../studyStore';
import { fromParsed, PROBLEMS } from './scoreForm';

export const MOST_FILES = 12;
const STATE = { waiting: 'Waiting', reading: 'Reading', ready: 'Ready', check: 'Check this one', saved: 'Saved', duplicate: 'Already saved', failed: 'Not read' };
const order = (a, b) => byTestDate({ test_date: a.values?.test_date || null }, { test_date: b.values?.test_date || null });

export default function BatchImport({ userId, today, files, onClose, onSaved }) {
  const [rows, setRows] = useState(() => files.slice(0, MOST_FILES).map((file, id) => ({ id, name: file.name, state: 'waiting' })));
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const update = (id, changes) => setRows(old => old.map(row => row.id === id ? { ...row, ...changes } : row));

  useEffect(() => {
    let current = true;
    (async () => {
      const { readReportFile } = await import('../report/readFile');
      for (const [id, file] of files.slice(0, MOST_FILES).entries()) {
        if (!current) return;
        update(id, { state: 'reading' });
        try {
          const { result, close } = await readReportFile(file);
          close();
          const unsure = [result.date, result.total, result.reading, result.math].some(field => field.state !== 'read');
          if (current) update(id, { state: unsure ? 'check' : 'ready', parsed: result, values: fromParsed(result) });
        } catch (error) { if (current) update(id, { state: 'failed', note: PROBLEMS[error.code] ?? 'This file could not be read.' }); }
      }
    })().catch(() => { if (current) setRows(old => old.map(row => ['waiting', 'reading'].includes(row.state) ? { ...row, state: 'failed', note: 'This file could not be read. Check your connection.' } : row)); });
    return () => { current = false; };
  }, [files]);

  const reading = rows.some(row => ['waiting', 'reading'].includes(row.state));
  const pending = rows.filter(row => ['ready', 'check'].includes(row.state)).sort(order);
  const change = (row, name, value) => update(row.id, { values: { ...row.values, [name]: value }, note: undefined });
  const save = async () => {
    setBusy(true);
    let failed = false;
    // Oldest first, so the newest test is the one the plan ends up following.
    for (const row of pending) {
      const found = Object.values(reportProblems(row.values, today)).filter(Boolean);
      if (!row.values.test_date) found.unshift('Add the date of this test, so it can be put in order.');
      if (found.length) { update(row.id, { note: found[0] }); failed = true; continue; }
      try { const saved = await saveReport(userId, confirmedReport(row.values, row.parsed)); update(row.id, { state: saved.duplicate ? 'duplicate' : 'saved', note: undefined }); }
      catch (error) { update(row.id, { note: error.message }); failed = true; }
    }
    setBusy(false); setDone(!failed);
  };

  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }} width={720} title={`${rows.length} reports`} description="Oldest test first. Nothing is saved until you confirm."
    footer={done || !pending.length && !reading ? <Button variant="primary" onClick={() => onSaved?.()}>Done</Button> : <><Button onClick={onClose} disabled={busy}>Cancel</Button><Button variant="primary" busy={busy} disabled={reading || !pending.length} onClick={save}>{reading ? 'Reading your reports' : `Save ${pending.length} ${pending.length === 1 ? 'result' : 'results'}`}</Button></>}>
    {files.length > MOST_FILES && <p className="ps-notice">We read the first {MOST_FILES} files. Add the rest afterwards.</p>}
    <ul className="batch" aria-live="polite">{[...rows].sort(order).map(row => <li key={row.id} data-state={row.state}>
      <div className="batch__head"><FileText aria-hidden="true" /><span>{row.name}</span><em>{STATE[row.state]}</em></div>
      {['ready', 'check'].includes(row.state) && <div className="batch__fields">
        <label>Date taken<Input type="date" max={today} value={row.values.test_date} onChange={event => change(row, 'test_date', event.target.value)} /></label>
        {[['total', 'Total'], ['reading', 'Reading & Writing'], ['math', 'Math']].map(([name, label]) => <label key={name}>{label}<Input inputMode="numeric" maxLength={4} value={row.values[name]} onChange={event => change(row, name, event.target.value.replace(/\D/g, ''))} /></label>)}</div>}
      {row.note && <p className="batch__note" role="alert">{row.note}</p>}
    </li>)}</ul>
  </Dialog>;
}
