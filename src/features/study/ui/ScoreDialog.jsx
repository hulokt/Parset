// Add or correct a score report: from a PDF read on this device, or typed in.
import { useEffect, useId, useRef, useState } from 'react';
import { Button, Field, Input, SegmentedControl } from '../../../components/ui/controls';
import { FileText, PencilLine, ShieldCheck, Upload } from '../../../components/ui/icons';
import { Dialog, Select } from '../../../components/ui/overlays';
import { DOMAINS, MATH, READING } from '../taxonomy';
import { SCALES, bandLabel, confirmedReport, reportProblems } from '../report/parse';
import { saveReport } from '../studyStore';
import BatchImport from './BatchImport';
import { BandBar } from './bits';
import { fromParsed, PROBLEMS, text } from './scoreForm';

const CHECK = { derived: 'Worked out from your other two scores. Check it.', conflict: 'The file shows more than one value. Check your report.', sum: 'The three scores do not add up. Check your report.', unlabelled: 'We found this date without a label. Check it.', no_bar: 'We could not read this bar.', one_color: 'We could not read this bar.', gap: 'We could not read this bar.' };
const blank = { kind: 'official', assessment: 'SAT', test_date: '', total: '', reading: '', math: '', domains: {} };
const fromSaved = report => ({ kind: report.kind, assessment: report.assessment, test_date: report.test_date ?? '', total: text(report.total), reading: text(report.reading), math: text(report.math), domains: Object.fromEntries(Object.entries(report.domains ?? {}).map(([name, item]) => [name, Number(item.band)])) });

function PagePreview({ file, page }) {
  const canvas = useRef(null), [failed, setFailed] = useState(false);
  useEffect(() => { let current = true; setFailed(false); file.showPage(page, canvas.current).catch(() => { if (current) setFailed(true); }); return () => { current = false; }; }, [file, page]);
  return failed ? <p className="ps-small">This page could not be shown.</p> : <canvas ref={canvas} className="score-page" role="img" aria-label={`Page ${page} of your report`} />;
}

export default function ScoreDialog({ userId, today, report = null, startWith = 'choose', file: given = null, kind = 'official', assessment = 'SAT', onClose, onSaved }) {
  const [stage, setStage] = useState(report || startWith === 'manual' ? 'form' : 'choose');
  const [values, setValues] = useState(report ? fromSaved(report) : { ...blank, kind, assessment });
  const [file, setFile] = useState(null), parsed = file?.result ?? null;
  const [problem, setProblem] = useState(''), [problems, setProblems] = useState({});
  const [busy, setBusy] = useState(false), [showPage, setShowPage] = useState(null), [over, setOver] = useState(false);
  const attempt = useRef(0), input = useRef(null), form = useId();
  useEffect(() => () => { attempt.current++; }, []);
  useEffect(() => () => file?.close(), [file]);
  // A file chosen on the page before this opened is read straight away.
  useEffect(() => { if (given) void read(given); }, [given]); // eslint-disable-line react-hooks/exhaustive-deps

  const [several, setSeveral] = useState(null);
  const read = async given => {
    // One file is checked field by field. Several are listed together.
    const list = given instanceof File ? [given] : [...(given ?? [])];
    if (list.length > 1) { setSeveral(list); return; }
    const chosen = list[0];
    if (!chosen) return;
    const mine = ++attempt.current;
    setProblem(''); setStage('reading');
    try {
      const { readReportFile } = await import('../report/readFile');
      const result = await readReportFile(chosen);
      if (mine !== attempt.current) { result.close(); return; }
      setFile(result); setValues(fromParsed(result.result)); setProblems({}); setStage('form');
    } catch (error) { if (mine === attempt.current) { setProblem(PROBLEMS[error.code] ?? 'The file could not be read. Check your connection and try again, or enter your scores.'); setStage('choose'); } }
    finally { if (input.current) input.current.value = ''; }
  };
  const change = (name, value) => { setValues(old => ({ ...old, [name]: value })); setProblems(old => ({ ...old, [name]: undefined, form: undefined })); };
  const submit = async event => {
    event.preventDefault(); event.stopPropagation();
    const found = reportProblems(values, today);
    setProblems(found); setProblem('');
    if (Object.values(found).some(Boolean)) return;
    setBusy(true);
    try {
      const row = confirmedReport(values, parsed);
      if (report && !parsed) { row.parser_version = report.parser_version; row.entry = report.entry === 'manual' ? 'manual' : 'corrected'; }
      const saved = await saveReport(userId, row, report?.id);
      if (saved.duplicate) setProblem('These scores are already in your reports.'); else onSaved?.(saved);
    } catch (error) { setProblem(error.message); } finally { setBusy(false); }
  };
  const scale = SCALES[values.assessment], hint = name => { const field = parsed && (name === 'test_date' ? parsed.date : parsed[name]); return !field ? undefined : field.state === 'check' ? CHECK[field.reason] : field.state === 'missing' ? 'Not found in the file.' : undefined; };
  const unread = parsed ? DOMAINS.filter(domain => parsed.domains[domain.name].state === 'check').length : 0;
  const pageOf = parsed && (Object.values(parsed.domains).find(item => item.page)?.page ?? parsed.total.page ?? 1);

  if (several) return <BatchImport userId={userId} today={today} files={several} onClose={onClose} onSaved={onSaved} />;

  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }} width={stage === 'form' ? 720 : 560} title={report ? 'Edit scores' : stage === 'form' && parsed ? 'Check what we read' : stage === 'form' ? 'Enter your scores' : 'Add a score report'}
    description={stage === 'form' && parsed ? 'Compare these with your report. Nothing is saved until you confirm.' : undefined}
    footer={stage === 'form' ? <>{!report && <Button onClick={() => { setStage('choose'); setFile(null); setValues({ ...blank, kind, assessment }); setProblems({}); setProblem(''); }} disabled={busy}>Back</Button>}<Button type="submit" form={form} variant="primary" busy={busy}>{report ? 'Save changes' : 'Confirm scores'}</Button></>
      : stage === 'reading' ? <Button onClick={() => { attempt.current++; setStage('choose'); }}>Cancel</Button> : undefined}>
    {stage === 'choose' && <div className="score-choose">
      <label className="score-drop" data-over={over || undefined} onDragOver={event => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={event => { event.preventDefault(); setOver(false); void read(event.dataTransfer.files); }}>
        <Upload aria-hidden="true" /><strong>Choose your score report PDFs</strong><span>Or drop them here. Add every test you have taken to see your trend.</span>
        <input ref={input} type="file" multiple accept="application/pdf,.pdf" onChange={event => void read([...event.target.files])} /></label>
      {problem && <p className="ps-notice ps-notice--error" role="alert">{problem}</p>}
      <p className="score-private"><ShieldCheck aria-hidden="true" />The file is read on this device and is not uploaded. We keep the test, date, scores and topic levels you confirm. We do not keep your name or registration number.</p>
      <Button size="lg" icon={PencilLine} onClick={() => { setStage('form'); setProblem(''); }}>Enter scores yourself</Button>
    </div>}
    {stage === 'reading' && <div className="score-reading" role="status"><FileText aria-hidden="true" /><strong>Reading your report</strong><span>This happens on your device.</span></div>}
    {stage === 'form' && <form id={form} className="score-form" onSubmit={submit} noValidate>
      <div className="score-form__row">
        <Field label="Test"><Select label="Test" value={values.assessment} onChange={value => change('assessment', value)} options={Object.keys(SCALES).map(value => ({ value, label: value }))} block /></Field>
        <Field label="Date taken" hint={problems.test_date ? undefined : hint('test_date')} error={problems.test_date}><Input type="date" value={values.test_date} max={today} onChange={event => change('test_date', event.target.value)} /></Field>
        <div className="ps-field"><span>Result</span><SegmentedControl label="Kind of result" value={values.kind} onChange={value => change('kind', value)} options={[{ value: 'official', label: 'Official' }, { value: 'practice', label: 'Practice' }]} /></div>
      </div>
      <div className="score-form__row">{[['total', 'Total', scale.total], ['reading', READING, scale.section], ['math', MATH, scale.section]].map(([name, label, [low, high]]) => <Field key={name} label={label} hint={problems[name] ? undefined : hint(name) ?? `${low} to ${high}`} error={problems[name]}>
        <Input inputMode="numeric" value={values[name]} maxLength={4} aria-invalid={problems[name] ? true : undefined} data-check={hint(name) ? '' : undefined} onChange={event => change(name, event.target.value.replace(/\D/g, ''))} /></Field>)}</div>
      <fieldset className="score-domains"><legend>Knowledge and Skills <span>Optional. Count the filled boxes on your report.</span></legend>
        {unread > 0 && <p className="ps-notice">{unread === 1 ? 'One topic needs' : `${unread} topics need`} your eyes. We leave a topic empty when its bar is not clear.</p>}
        <div>{DOMAINS.map(domain => { const band = values.domains[domain.name], state = parsed?.domains[domain.name]; return <label key={domain.name} className="score-domain" data-check={state?.state === 'check' && !band ? '' : undefined}>
          <span>{domain.name}{state?.state === 'check' && !band && <small>{CHECK[state.reason]}</small>}</span>{band ? <BandBar domain={domain.name} band={band} assessment={values.assessment} /> : <span />}
          <select className="ps-input" value={band ?? ''} onChange={event => change('domains', { ...values.domains, [domain.name]: Number(event.target.value) || undefined })}><option value="">Not shown</option>{[1, 2, 3, 4, 5, 6, 7].map(value => <option key={value} value={value}>{bandLabel(domain.name, value, values.assessment)}</option>)}</select></label>; })}</div></fieldset>
      {parsed?.notes.includes('older') && <p className="ps-notice">This is an older report. Its scores count, but its skill sections do not match today’s test, so we left them out.</p>}
      {file && <div>{showPage ? <><Button size="sm" onClick={() => setShowPage(null)}>Hide my report</Button><PagePreview file={file} page={showPage} /></> : <Button size="sm" onClick={() => setShowPage(pageOf)}>Show my report</Button>}</div>}
      {(problems.form || problem) && <p className="ps-notice ps-notice--error" role="alert">{problems.form || problem}</p>}
    </form>}
  </Dialog>;
}
