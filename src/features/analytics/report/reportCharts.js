// Charts for the PDF report, drawn as SVG strings so they stay sharp in print. Always the light palette.
import { axisTicks, clock, dayLabel, periodLabel, timeTicks, zoneOf } from '../../../components/charts/chartUtils';
import { shiftDay, studyTime } from '../studyPerformance';

export const INK = { text: '#0e1116', soft: '#535965', faint: '#666c78', line: '#e2e5ec', strong: '#c9cdd7', tray: '#f5f5f6', track: '#eceff4', blue: '#2f5bea', blueSoft: '#eef2fe', gold: '#c98500', white: '#ffffff' };
export const ZONE = { low: { mark: '#c92a4b', fill: '#fcedf0', text: '#b3203f' }, mid: { mark: '#d97706', fill: '#fdf1df', text: '#8f4d09' }, high: { mark: '#0ca678', fill: '#e4f5ee', text: '#08775a' } };
const SHADES = { correct: { Hard: '#0ca678', Medium: '#3fc296', Easy: '#8fdfc2', Unrated: '#3fc296' }, incorrect: { Hard: '#c92a4b', Medium: '#e56a82', Easy: '#f5aebb', Unrated: '#e56a82' } };
const RAMP = ['#eceff4', '#cce3fd', '#84b9f3', '#338ced', '#1757ac'];
export const SECTION_INK = { Math: INK.blue, 'Reading & Writing': INK.gold };

const escape = text => String(text).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
const n = value => Math.round(value * 100) / 100;
export const svg = (width, height, body) => ({ svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" width="${n(width)}" height="${n(height)}">${body.join('')}</svg>`, width: n(width) });
const text = (x, y, value, { size = 8, color = INK.faint, anchor = 'start', bold, spacing } = {}) => `<text x="${n(x)}" y="${n(y)}" font-family="Geist" font-size="${size}" fill="${color}" text-anchor="${anchor}"${bold ? ' font-weight="bold"' : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}>${escape(value)}</text>`;
const rect = (x, y, width, height, fill, radius = 0) => `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, width))}" height="${n(Math.max(0, height))}" fill="${fill}"${radius ? ` rx="${radius}"` : ''}/>`;
const line = (x1, y1, x2, y2, color = INK.line, width = .75, dash) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
const dot = (x, y, radius, fill, ring = INK.white, width = 1.5) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(radius)}" fill="${fill}"${ring ? ` stroke="${ring}" stroke-width="${width}"` : ''}/>`;
const empty = (width, height, note) => svg(width, height, [rect(0, 0, width, height, INK.tray, 8), text(width / 2, height / 2 + 3, note, { anchor: 'middle', size: 9 })]);

function frame({ width, height, ticks, format, left = 30, bottom = 18, top = 8 }) {
  const highest = ticks.at(-1), base = height - bottom, y = value => base - (base - top) * value / highest;
  return { x0: left, y, base, inner: width - left, marks: ticks.flatMap(tick => [line(left, y(tick), width, y(tick), tick ? INK.line : INK.strong), text(left - 7, y(tick) + 2.8, format(tick), { anchor: 'end' })]) };
}
const periodTicks = (periods, box, height) => { const slot = box.inner / periods.length, every = Math.ceil(periods.length / Math.max(1, Math.floor(box.inner / 42))); return periods.map((period, index) => index % every ? '' : text(box.x0 + slot * (index + .5), height - 4, periodLabel(period), { anchor: 'middle' })); };

export function outcomeBars(periods, width, height) {
  const levels = ['Hard', 'Medium', 'Easy', 'Unrated'], totals = periods.map(period => levels.reduce((sum, level) => sum + period.correct[level] + period.incorrect[level], 0));
  if (!totals.some(Boolean)) return empty(width, height, 'No answers in this range');
  const box = frame({ width, height, ticks: axisTicks(Math.max(...totals)), format: String }), slot = box.inner / periods.length, bar = Math.min(24, slot * .62);
  return svg(width, height, [...box.marks, ...periods.flatMap((period, index) => { let base = 0; return ['incorrect', 'correct'].flatMap(outcome => levels.map(level => { const count = period[outcome][level]; if (!count) return ''; const from = box.y(base); base += count; return rect(box.x0 + slot * (index + .5) - bar / 2, box.y(base), bar, from - box.y(base), SHADES[outcome][level]); })); }), ...periodTicks(periods, box, height)]);
}

export function trendLines(periods, series, width, height, { max, format = value => `${value}%`, area } = {}) {
  const all = series.flatMap(item => item.values).filter(value => value != null);
  if (!all.length) return empty(width, height, 'No answers in this range');
  const box = frame({ width, height, ticks: max ? [0, 25, 50, 75, 100] : axisTicks(Math.max(...all)), format }), slot = box.inner / periods.length;
  return svg(width, height, [...box.marks, ...series.map(item => {
    const points = item.values.map((value, index) => value == null ? null : [box.x0 + slot * (index + .5), box.y(value)]).filter(Boolean), path = points.map(([x, y], index) => `${index ? 'L' : 'M'}${n(x)} ${n(y)}`).join('');
    return (area && points.length > 1 ? `<path d="${path}L${n(points.at(-1)[0])} ${n(box.base)}L${n(points[0][0])} ${n(box.base)}Z" fill="${item.color}" fill-opacity=".1"/>` : '') + (points.length > 1 ? `<path d="${path}" fill="none" stroke="${item.color}" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/>` : '') + points.map(([x, y]) => dot(x, y, 3, item.color)).join('');
  }), ...periodTicks(periods, box, height)]);
}

export function columns(items, width, height, { max = 100, format = value => `${value}%`, target, label = true } = {}) {
  if (!items.some(item => item.value)) return empty(width, height, 'Not enough answers yet');
  const base = height - 18, top = 16, slot = width / items.length, bar = Math.min(34, slot * .66), y = value => base - (base - top) * value / max, every = Math.ceil(items.length / 10);
  return svg(width, height, [line(0, base, width, base, INK.strong), ...items.map((item, index) => { const x = slot * (index + .5); return (item.value ? rect(x - bar / 2, y(item.value), bar, base - y(item.value), item.color ?? INK.blue, 2) : '') + (label && item.value != null ? text(x, y(item.value) - 4, format(item.value), { anchor: 'middle', size: 8.5, color: INK.text, bold: true }) : '') + (index % every ? '' : index === 0 && slot < 26 ? text(0, height - 4, item.label) : text(x, height - 4, item.label, { anchor: 'middle' })); }),
    target != null ? line(0, y(target), width, y(target), INK.text, .9, '3 2.5') : '']);
}

export function paceRange(periods, target, width, height) {
  const timed = periods.filter(period => period.timing);
  if (!timed.length) return empty(width, height, 'No timed answers in this range');
  const box = frame({ width, height, ticks: timeTicks(Math.max(target * 1.1, ...timed.map(period => period.timing.upper))), format: clock }), slot = box.inner / periods.length;
  return svg(width, height, [...box.marks, line(box.x0, box.y(target), width, box.y(target), INK.text, 1), ...periods.map((period, index) => { if (!period.timing) return ''; const x = box.x0 + slot * (index + .5), high = box.y(period.timing.upper), low = Math.max(high + 9, box.y(period.timing.lower)); return rect(x - 4.5, high, 9, low - high, '#338ced', 4.5) + dot(x, box.y(period.timing.median), 3.6, INK.white, '#1757ac', 1.6); }), ...periodTicks(periods, box, height)]);
}

export function scatter(items, width, height) {
  if (!items.length) return empty(width, height, 'Skills appear after five timed answers');
  const right = Math.max(2, Math.ceil(Math.max(...items.map(item => item.ratio)) * 4) / 4), low = Math.min(40, Math.floor(Math.min(...items.map(item => item.accuracy)) / 20) * 20), most = Math.max(...items.map(item => item.count));
  const left = 32, base = height - 20, x = value => left + (width - left) * value / right, y = value => base - (base - 8) * (value - low) / (100 - low);
  const up = Array.from({ length: (100 - low) / 20 + 1 }, (_, index) => low + index * 20), across = Array.from({ length: Math.floor(right * 2) + 1 }, (_, index) => index / 2);
  return svg(width, height, [...up.flatMap(value => [line(left, y(value), width, y(value)), text(left - 7, y(value) + 2.8, `${value}%`, { anchor: 'end' })]), line(x(1), 8, x(1), base, INK.faint, .9, '3 2.5'),
    ...across.map(value => text(x(value), height - 5, value === 1 ? 'SAT pace' : value ? `${value}×` : '0', { anchor: value === right ? 'end' : 'middle' })),
    text(left + 6, 18, 'Fast and accurate'), text(width - 6, 18, 'Slow but accurate', { anchor: 'end' }), text(left + 6, base - 6, 'Fast, with mistakes'), text(width - 6, base - 6, 'Slow, with mistakes', { anchor: 'end' }),
    ...items.map(item => dot(x(item.ratio), y(item.accuracy), 3.5 + 5 * Math.sqrt(item.count / most), SECTION_INK[item.section], INK.white, 1.2))]);
}

export function rhythm(parts, width) {
  const left = 52, cell = (width - left) / 7, tall = 26, most = Math.max(1, ...parts.flatMap(part => part.cells.map(item => item.answered)));
  return svg(width, 16 + parts.length * tall, [...parts[0].cells.map((item, index) => text(left + cell * (index + .5), 9, item.day.slice(0, 3), { anchor: 'middle' })), ...parts.flatMap((part, row) => [text(0, 16 + tall * row + tall / 2 + 2, part.name, { color: INK.soft, size: 8.5 }),
    ...part.cells.map((item, column) => { const depth = item.answered ? Math.max(1, Math.ceil(4 * item.answered / most)) : 0, x = left + cell * column; return rect(x + 1, 16 + tall * row, cell - 2, tall - 3, RAMP[depth], 4) + (item.accuracy == null ? '' : text(x + cell / 2, 16 + tall * row + tall / 2 + 1.6, `${item.accuracy}%`, { anchor: 'middle', color: depth === 4 ? INK.white : INK.text, bold: true })); })])]);
}

export function calendar(days, today, width, months = 3) {
  const gap = 20, wide = (width - gap * (months - 1)) / months, step = wide / 7, row = 17, [year, month] = today.split('-').map(Number), most = Math.max(1, ...[...days.values()].map(day => day.questions));
  return svg(width, 34 + row * 6, Array.from({ length: months }, (_, index) => {
    const at = year * 12 + month - 1 - (months - 1 - index), first = `${Math.floor(at / 12)}-${String(at % 12 + 1).padStart(2, '0')}-01`, count = new Date(Date.UTC(Math.floor(at / 12), at % 12 + 1, 0)).getUTCDate(), lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7, left = index * (wide + gap);
    return text(left, 9, dayLabel(first, { month: 'long', year: 'numeric' }), { size: 9, color: INK.text, bold: true }) + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((name, column) => text(left + step * (column + .5), 25, name, { anchor: 'middle' })).join('')
      + Array.from({ length: count }, (_, day) => { const key = shiftDay(first, day), place = lead + day, item = days.get(key), depth = item?.questions ? Math.max(1, Math.ceil(4 * item.questions / most)) : 0; return rect(left + step * (place % 7) + 1, 31 + row * Math.floor(place / 7), step - 2, row - 2, key > today ? '#fafbfc' : RAMP[depth], 3); }).join('');
  }));
}

export function steps(items, width, height) {
  const gap = 10, wide = (width - gap * (items.length - 1)) / items.length, top = 28, tall = height - top - 28, most = items[0].value;
  if (!most) return empty(width, height, 'No missed questions in this range');
  return svg(width, height, items.map((item, index) => { const x = index * (wide + gap), high = item.value ? Math.max(2, tall * item.value / most) : 0; return text(x, 18, item.value, { size: 20, color: INK.text, bold: true, spacing: -.4 }) + rect(x, top, wide, tall, INK.track, 6) + rect(x, top + tall - high, wide, high, item.color, Math.min(6, high / 2)) + text(x, height - 15, item.name, { size: 9, color: INK.text, bold: true }) + text(x, height - 4, index ? `${Math.round(100 * item.value / most)}% of missed` : 'questions'); }));
}

/** Red, amber and green stretches with a marker at the value. */
export function zoneTrack(value, width) {
  const gap = 2, y = 5, parts = [[0, .6, ZONE.low.mark], [.6, .8, ZONE.mid.mark], [.8, 1, ZONE.high.mark]];
  return svg(width, 14, [...parts.map(([from, to, color]) => rect(width * from + (from ? gap / 2 : 0), y, width * (to - from) - gap, 4, value == null ? INK.track : color, 2)), value == null ? '' : dot(Math.min(width - 6, Math.max(6, width * value / 100)), 7, 4.4, ZONE[zoneOf(value)].mark, INK.white, 1.6)]);
}

export function mixBars(items, color, width) {
  const row = 30, top = Math.max(40, ...items.map(item => Math.max(item.share ?? 0, item.test))) * 1.05;
  return svg(width, items.length * row, items.flatMap((item, index) => { const y = index * row; return [text(0, y + 10, item.domain, { size: 9, color: INK.text }), text(width, y + 10, item.share == null ? '—' : `${item.share}%`, { size: 9, color: INK.text, anchor: 'end', bold: true }), rect(0, y + 15, width, 6, INK.track, 3), item.share ? rect(0, y + 15, width * item.share / top, 6, color, 3) : '', rect(width * item.test / top - 1, y + 12.5, 2, 11, INK.text, 1)]; }));
}

export function rightWrong(items, width) {
  const row = 24, left = 52, right = 44, span = width - left - right, most = Math.max(60, ...items.flatMap(item => [item.right ?? 0, item.wrong ?? 0])) * 1.08, x = value => left + span * value / most;
  return svg(width, items.length * row, items.flatMap((item, index) => { const y = index * row + row / 2; return [text(0, y + 3, item.difficulty, { size: 9, color: INK.text }), line(left, y, left + span, y), item.right != null && item.wrong != null ? line(x(item.right), y, x(item.wrong), y, INK.strong, 3) : '', item.right != null ? dot(x(item.right), y, 4.5, ZONE.high.mark) : '', item.wrong != null ? dot(x(item.wrong), y, 4.5, ZONE.low.mark) : '', text(width, y + 3, item.right != null && item.wrong != null ? `${item.wrong >= item.right ? '+' : '−'}${studyTime(Math.abs(item.wrong - item.right))}` : '—', { anchor: 'end', size: 9, color: INK.text, bold: true })]; }));
}
