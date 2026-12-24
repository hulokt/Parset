// Reads scores out of already extracted text and shapes. It reports what it could not read instead of guessing.
import { DOMAINS, MATH, READING, bandFromRange, bandRange, findDomain } from '../taxonomy';

export const PARSER_VERSION = 2;
const RANGE = /\b(\d{3,4})\s*(?:[‐-―-]|to)\s*(\d{3,4})\b/g;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DATE = new RegExp(`\\b(${MONTHS.map(month => `${month}|${month.slice(0, 3)}\\.?`).join('|')})\\s+(\\d{1,2}),?\\s+(20\\d{2})\\b`, 'gi');
export const SCALES = {
  SAT: { section: [200, 800], total: [400, 1600] }, 'PSAT/NMSQT': { section: [160, 760], total: [320, 1520] },
  'PSAT 10': { section: [160, 760], total: [320, 1520] }, 'PSAT 8/9': { section: [120, 720], total: [240, 1440] },
};
const clean = text => text.replace(/\s+/g, ' ').trim();
const fail = code => Object.assign(new Error(code), { code });

/** Text pieces on one baseline, left to right, joined where they touch. */
function linesOf(page) {
  const lines = [];
  for (const item of page.texts.filter(entry => entry.text.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const line = lines.findLast(entry => Math.abs(entry.y - item.y) <= Math.max(2, item.height * .35));
    if (line) line.items.push(item); else lines.push({ y: item.y, items: [item] });
  }
  return lines.flatMap(line => {
    const parts = [];
    for (const item of line.items.sort((a, b) => a.x - b.x)) {
      const last = parts.at(-1);
      // A wide gap is a new column, so a label never swallows the number beside another label.
      // Numbers in very different sizes are never one number: a score is printed large beside its small "200-800" scale.
      const otherSize = last && /\d\W*$/.test(last.text) && /^\W*\d/.test(item.text) && Math.max(item.height, last.height) > 1.6 * Math.min(item.height, last.height);
      if (last && !otherSize && item.x - last.right < Math.max(14, item.height * 1.6)) { last.text += (item.x - last.right > item.height * .15 ? ' ' : '') + item.text; last.right = item.x + item.width; last.height = Math.max(last.height, item.height); }
      else parts.push({ text: item.text, x: item.x, right: item.x + item.width, y: line.y, height: item.height, page: page.number });
    }
    return parts.map(part => ({ ...part, text: clean(part.text) }));
  });
}

const isoDate = match => { const month = MONTHS.findIndex(name => name.startsWith(match[1].toLowerCase().replace('.', '').slice(0, 3))) + 1, day = Number(match[2]); return day >= 1 && day <= 31 ? `${match[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : null; };

function assessmentOf(text) {
  if (/PSAT\s*\/\s*NMSQT/i.test(text)) return 'PSAT/NMSQT';
  if (/PSAT\s*(?:8\s*\/\s*9)/i.test(text)) return 'PSAT 8/9';
  if (/PSAT\s*(?:TM|™|®)?\s*10\b/i.test(text)) return 'PSAT 10';
  return /\bSAT\b/.test(text) ? 'SAT' : null;
}

/** The score nearest to its label: on the same line to the right, or just below. */
function scoreFor(lines, label, [low, high]) {
  const numbers = lines.flatMap(line => [...line.text.replace(RANGE, match => ' '.repeat(match.length)).matchAll(/(?<![\d.,/#-])(\d{3,4})(?![\d%/-]|(?:st|nd|rd|th)\b)/g)]
    .map(match => ({ value: Number(match[1]), line, x: line.x + (line.right - line.x) * match.index / Math.max(1, line.text.length) })))
    .filter(item => item.value % 10 === 0 && item.value >= low && item.value <= high);
  const found = [];
  for (const line of lines.filter(entry => label.test(entry.text))) {
    const near = numbers.map(number => {
      // Smaller print than the label itself is a scale or a footnote, never the score.
      if (number.line.page !== line.page || number.line.height < line.height * .8) return null;
      const down = number.line.y - line.y, across = number.x - line.x;
      if (Math.abs(down) <= 3) return across > 0 && across < 320 ? { ...number, distance: across / 4 } : null;
      return down > 0 && down < 90 && Math.abs(across) < 110 ? { ...number, distance: down + Math.abs(across) / 3 } : null;
    }).filter(Boolean).sort((a, b) => a.distance - b.distance)[0];
    if (near) found.push({ value: near.value, page: line.page });
  }
  const values = [...new Set(found.map(item => item.value))];
  if (!values.length) return { value: null, state: 'missing' };
  return values.length > 1 ? { value: null, state: 'check', reason: 'conflict', page: found[0].page } : { value: values[0], state: 'read', page: found[0].page };
}

const luminance = color => { const [r, g, b] = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16)); return .299 * r + .587 * g + .114 * b; };

/* A domain bar is seven equal boxes in a row. The band is the number of filled boxes counted from the left.
   Anything else - six boxes, a gap in the fill, colors too close to call - is left for the student to check. */
function bandFromBoxes(label, page, limit, right) {
  const boxes = page.boxes.filter(box => box.width > 6 && box.width < 90 && box.height > 2 && box.height < 30 && box.y > label.y - 4 && box.y < limit && box.x > label.x - 12 && box.x < right);
  const rows = [];
  for (const box of boxes) {
    const row = rows.find(entry => Math.abs(entry[0].y - box.y) < 1.5 && Math.abs(entry[0].width - box.width) < 1.5 && Math.abs(entry[0].height - box.height) < 1.5);
    if (row) row.push(box); else rows.push([box]);
  }
  for (const row of rows.sort((a, b) => a[0].y - b[0].y)) {
    // The same box drawn twice is a fill over its background: the last one is what shows.
    const cells = [];
    for (const box of row) { const same = cells.findIndex(cell => Math.abs(cell.x - box.x) < 1.5); if (same >= 0) cells[same] = box; else cells.push(box); }
    if (cells.length !== 7) continue;
    cells.sort((a, b) => a.x - b.x);
    const steps = cells.slice(1).map((cell, index) => cell.x - cells[index].x);
    if (Math.max(...steps) - Math.min(...steps) > 2) continue;
    const light = cells.map(cell => luminance(cell.color)), low = Math.min(...light), high = Math.max(...light);
    if (high - low < 40) return { band: null, reason: 'one_color', light: low };
    const filled = light.map(value => value < (low + high) / 2), count = filled.filter(Boolean).length;
    return filled.slice(0, count).every(Boolean) ? { band: count, light: low } : { band: null, reason: 'gap' };
  }
  return null;
}

function domainBands(pages, linesByPage, assessment) {
  const result = {}, bars = {};
  for (const domain of DOMAINS) {
    const label = linesByPage.flat().find(line => { const text = line.text.replace(/\(.*$/, '').replace(/\s*\d+%.*$/, ''); return findDomain(text)?.name === domain.name; });
    if (!label) { result[domain.name] = { band: null, state: 'missing' }; continue; }
    const page = pages.find(item => item.number === label.page), lines = linesByPage[pages.indexOf(page)];
    const next = lines.filter(line => line.y > label.y + 4 && Math.abs(line.x - label.x) < 60 && findDomain(line.text.replace(/\(.*$/, ''))).map(line => line.y);
    const limit = Math.min(label.y + 75, ...next.map(y => y - 1));
    // A topic in the next column ends this one.
    const right = Math.min(label.x + 330, ...lines.filter(line => line.x > label.x + 60 && Math.abs(line.y - label.y) < 120 && findDomain(line.text.replace(/\(.*$/, ''))).map(line => line.x - 6));
    const drawn = bandFromBoxes(label, page, limit, right);
    if (drawn) bars[domain.name] = drawn;
    const written = assessment === 'SAT' ? lines.filter(line => line.y >= label.y - 3 && line.y < limit && line.x > label.x - 12 && line.x < right)
      .flatMap(line => [...line.text.matchAll(RANGE)].map(match => bandFromRange(domain.section, `${match[1]}-${match[2]}`))).filter(Boolean) : [];
    const text = new Set(written).size === 1 ? written[0] : null;
    if (drawn?.band && text && drawn.band !== text) result[domain.name] = { band: null, state: 'check', reason: 'conflict', page: page.number };
    else if (drawn?.band || text) result[domain.name] = { band: drawn?.band ?? text, state: 'read', page: page.number };
    else result[domain.name] = { band: null, state: 'check', reason: drawn?.reason ?? 'no_bar', page: page.number };
  }
  // Seven boxes of one color are a full bar only when they match the filled color of the other bars.
  const filled = Object.values(bars).filter(bar => bar.band).map(bar => bar.light);
  for (const [name, bar] of Object.entries(bars)) if (bar.reason === 'one_color' && !result[name].band && result[name].reason !== 'conflict' && filled.length && filled.every(light => Math.abs(light - bar.light) < 12)) result[name] = { band: 7, state: 'read', page: result[name].page };
  return result;
}

/**
 * @param pages [{number, width, height, texts: [{text,x,y,width,height}], boxes: [{x,y,width,height,color}]}] with y growing downward
 * @throws an Error whose `code` is no_text, not_report or several
 */
export function parseReport(pages) {
  const linesByPage = pages.map(linesOf), lines = linesByPage.flat(), text = lines.map(line => line.text).join('\n');
  if (text.replace(/\s/g, '').length < 40) throw fail('no_text');
  const assessment = assessmentOf(text);
  if (!assessment || !/total score|score report|your scores?|knowledge and skills|skills insight/i.test(text) || !/reading and writing|\bmath\b/i.test(text)) throw fail('not_report');
  const scale = SCALES[assessment], older = /evidence[- ]based reading/i.test(text) || /cross-test|subscores/i.test(text);
  const total = scoreFor(lines, /^(?:your )?total score\b/i, scale.total);
  const reading = scoreFor(lines, /^(?:your )?(?:evidence[- ]based )?reading and writing(?: (?:section )?score)?(?:$|[^a-z])/i, scale.section);
  const math = scoreFor(lines, /^(?:your )?math(?: (?:section )?score)?(?:$|[^a-z])/i, scale.section);
  // Two different totals mean two reports in one file.
  if (total.reason === 'conflict' && (text.match(/total score/gi) ?? []).length > 1 && new Set([...text.matchAll(DATE)].map(isoDate)).size > 1) throw fail('several');
  // Two readable scores fix the third. It is offered for the student to check, never passed off as read.
  for (const [field, value, range] of [[reading, total.value - math.value, scale.section], [math, total.value - reading.value, scale.section], [total, reading.value + math.value, scale.total]]) {
    const others = [total, reading, math].filter(item => item !== field);
    if (field.state === 'missing' && others.every(item => item.value) && value >= range[0] && value <= range[1]) Object.assign(field, { value, state: 'check', reason: 'derived' });
  }
  const labelled = lines.find(line => /test date|test administration|date taken/i.test(line.text));
  const nearDate = labelled ? lines.filter(line => line.page === labelled.page && line.y >= labelled.y - 3 && line.y < labelled.y + 30 && Math.abs(line.x - labelled.x) < 260).flatMap(line => [...line.text.matchAll(DATE)]).map(isoDate).filter(Boolean) : [];
  const dates = [...new Set([...text.matchAll(DATE)].map(isoDate).filter(Boolean))];
  const date = nearDate[0] ? { value: nearDate[0], state: 'read' } : dates.length === 1 ? { value: dates[0], state: 'check', reason: 'unlabelled' } : { value: null, state: dates.length ? 'check' : 'missing', reason: dates.length ? 'conflict' : undefined };
  const notes = [];
  if (total.value && reading.value && math.value && total.value !== reading.value + math.value) { notes.push('sum'); for (const field of [total, reading, math]) { field.state = 'check'; field.reason = 'sum'; } }
  if (older) notes.push('older');
  const domains = older ? Object.fromEntries(DOMAINS.map(domain => [domain.name, { band: null, state: 'missing' }])) : domainBands(pages, linesByPage, assessment);
  if (![total, reading, math].some(field => field.value) && !Object.values(domains).some(item => item.band)) throw fail('not_report');
  return { parser_version: PARSER_VERSION, assessment, kind: /practice test|bluebook practice|sat practice/i.test(text) ? 'practice' : 'official', date, total, reading, math, domains, notes };
}

/* ---- Confirmed values ---------------------------------------------------- */

/** Plain-language problems with the values a student is about to save, by field. */
export function reportProblems(values, today) {
  const scale = SCALES[values.assessment] ?? SCALES.SAT, problems = {};
  const check = (name, [low, high], label) => { const value = values[name]; if (value == null || value === '') return; if (!Number.isInteger(Number(value)) || Number(value) % 10 || Number(value) < low || Number(value) > high) problems[name] = `${label} is between ${low} and ${high}, in steps of 10.`; };
  check('total', scale.total, 'A total score'); check('reading', scale.section, 'A section score'); check('math', scale.section, 'A section score');
  const numbers = ['total', 'reading', 'math'].map(name => values[name] == null || values[name] === '' ? null : Number(values[name]));
  if (!problems.total && !problems.reading && !problems.math && numbers.every(value => value != null) && numbers[0] !== numbers[1] + numbers[2]) problems.total = `The sections add up to ${numbers[1] + numbers[2]}. Check the three scores.`;
  if (values.test_date && today && values.test_date > today) problems.test_date = 'Choose a date that has passed.';
  if (values.test_date && values.test_date < '2015-01-01') problems.test_date = 'This date is too long ago.';
  if (numbers.every(value => value == null) && !Object.values(values.domains ?? {}).some(Boolean)) problems.form = 'Enter at least one score or topic level.';
  return problems;
}

/** The row to save: only confirmed values, and where each one came from. */
export function confirmedReport(values, parsed = null) {
  const number = value => value == null || value === '' ? null : Number(value);
  const row = { kind: values.kind, assessment: values.assessment, test_date: values.test_date || null, total: number(values.total), reading: number(values.reading), math: number(values.math), parser_version: parsed?.parser_version ?? null };
  if (row.total == null && row.reading != null && row.math != null) row.total = row.reading + row.math;
  row.domains = Object.fromEntries(DOMAINS.filter(domain => values.domains?.[domain.name]).map(domain => [domain.name, { band: Number(values.domains[domain.name]), source: parsed?.domains[domain.name]?.band === Number(values.domains[domain.name]) ? 'parsed' : 'manual' }]));
  const same = parsed && ['total', 'reading', 'math'].every(name => parsed[name].value === row[name]) && parsed.date.value === row.test_date && DOMAINS.every(domain => (parsed.domains[domain.name]?.band ?? null) === (row.domains[domain.name]?.band ?? null));
  row.entry = !parsed ? 'manual' : same ? 'parsed' : 'corrected';
  return row;
}

/** Identifies the same confirmed result, however it was entered. */
export async function fingerprintOf(row) {
  const text = [row.kind, row.assessment, row.test_date ?? '', row.total ?? '', row.reading ?? '', row.math ?? '', ...DOMAINS.map(domain => row.domains[domain.name]?.band ?? '')].join('|');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export const bandLabel = (domain, band, assessment = 'SAT') => `Band ${band} of 7${assessment === 'SAT' && bandRange(domain, band) ? ` (${bandRange(domain, band)})` : ''}`;
export { MATH, READING };
