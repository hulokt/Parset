// The study report as a pdfmake document. Pure: the same rows always give the same report.
import { brand, currentBrandText } from '../../../branding/brand';
import { clock, dayLabel, zoneOf } from '../../../components/charts/chartUtils';
import { highlights, makeClock, positionBuckets, practiceMix, runningTotal, sectionTrend, skillMovers, skillScatter, speedBuckets, studyRhythm, timeByOutcome } from '../insights';
import { aggregateActivity, DIFFICULTIES, groupRows, makeDayKey, outcomePeriods, practiceProgress, previousRange, rangeFigures, SAT_PACE, shiftDay, streaks, studyTime, summarizeOutcomes, timingStats, weakestSkills } from '../studyPerformance';
import { calendar, columns, INK, mixBars, outcomeBars, paceRange, rhythm, rightWrong, scatter, SECTION_INK, steps, trendLines, ZONE, zoneTrack } from './reportCharts';

const SECTIONS = ['Reading & Writing', 'Math'], PAGE = 595.28, SIDE = 42, FULL = PAGE - SIDE * 2, GAP = 26, HALF = (FULL - GAP) / 2;
const count = (value, word) => `${value.toLocaleString('en-US')} ${word}${value === 1 ? '' : 's'}`;
const percentText = value => value == null ? '—' : `${value}%`;
const longDay = key => dayLabel(key, { month: 'short', day: 'numeric', year: 'numeric' });

/** All figures the report prints, worked out once. */
export function reportData(allRows, { from: start = '', to, timeZone, today }) {
  const dayKey = makeDayKey(timeZone), full = new Map([...groupRows(allRows, row => row.quiz_id)].map(([id, list]) => [id, list.length]));
  const now = rangeFigures(allRows, dayKey, start, to, full), from = start || [...now.days.keys()].sort()[0] || to, earlier = start && previousRange(start, to), before = earlier && rangeFigures(allRows, dayKey, earlier.from, earlier.to, full);
  const rows = now.rows, days = aggregateActivity(rows, dayKey);
  return { rows, now, from, to, today, days, before: before && before.stats.answered ? before : null, periods: outcomePeriods(rows, dayKey, from, to, 12), streak: streaks(aggregateActivity(allRows, dayKey), today), clockOf: makeClock(timeZone), weakest: weakestSkills(rows, { limit: 6 }) };
}

/** Compact figures for the coaching summary. No name, email or question text leaves the browser. */
export function coachInput(data, rangeLabel) {
  const { rows, now, weakest } = data, table = key => [...groupRows(rows.filter(row => row[key]), row => row[key])].map(([name, list]) => { const stats = summarizeOutcomes(list); return { name, section: list[0].section, attempted: stats.graded, correct: stats.correct, accuracy: stats.accuracy }; }).filter(item => item.attempted);
  const skills = table('skill').sort((a, b) => b.accuracy - a.accuracy);
  return { analyticsScope: 'official_practice_only', rangeLabel, summary: { questionsAttempted: now.stats.answered, completedQuizzes: now.sessions.length, overallAccuracyPct: now.stats.accuracy ?? 0, averageScore: now.stats.score ?? 0, studyTimeLabel: studyTime(now.time), activePracticeDays: data.days.size },
    sections: table('section'), weakestDomains: table('domain').sort((a, b) => a.accuracy - b.accuracy).slice(0, 3), strongestQuestionTypes: skills.filter(item => item.attempted >= 5).slice(0, 3).map(item => ({ ...item, type: item.name })),
    weakestQuestionTypes: weakest.slice(0, 3).map(item => ({ section: item.section, type: item.skill, attempted: item.graded, correct: item.correct, missed: item.incorrect, accuracy: item.accuracy })), recentQuizzes: now.sessions.slice(0, 5).map(item => ({ score: item.score, completedAt: item.day })) };
}

const rule = (color = INK.line, width = .75) => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: FULL, y2: 0, lineWidth: width, lineColor: color }] });
const heading = (number, title, finding) => ({ stack: [rule(INK.text, 1), { columns: [{ text: String(number), width: 22, fontSize: 17, color: INK.faint }, { text: title, width: '*', fontSize: 17, bold: true, characterSpacing: -.3 }], margin: [0, 9, 0, 0] }, finding && { text: finding, fontSize: 10.5, lineHeight: 1.4, color: INK.text, margin: [22, 4, 60, 0] }].filter(Boolean), margin: [0, 4, 0, 18], headlineLevel: 1 });
const label = value => ({ text: value, fontSize: 11, bold: true });
const legend = items => ({ text: items.flatMap(([color, label], index) => [{ text: '● ', color, fontSize: 13, font: 'Roboto', lineHeight: .8 }, { text: label + (index < items.length - 1 ? '      ' : ''), color: INK.soft, fontSize: 8.5 }]), margin: [0, 6, 0, 0] });
const block = (title, caption, ...content) => ({ stack: [{ text: title, fontSize: 11, bold: true }, caption && { text: caption, color: INK.soft, fontSize: 9, margin: [0, 2, 0, 0] }, { text: '', margin: [0, 5, 0, 5], fontSize: 1 }, ...content].filter(Boolean), unbreakable: true, margin: [0, 0, 0, 26] });
// pdfmake measures nested unbreakable blocks wrongly, so only the pair as a whole is kept together.
const pair = (left, right) => ({ columns: [left, right].map(item => ({ width: HALF, stack: item.stack, margin: item.margin })), columnGap: GAP, unbreakable: true });
const RULES = { hLineWidth: (index, node) => index === 0 ? 0 : index === node.table.headerRows ? .8 : .5, vLineWidth: () => 0, hLineColor: (index, node) => index === node.table.headerRows ? INK.strong : INK.line, paddingLeft: index => index ? 6 : 0, paddingRight: (index, node) => index === node.table.widths.length - 1 ? 0 : 6, paddingTop: () => 5, paddingBottom: () => 5 };
const head = (labels, right = 1) => labels.map((label, index) => ({ text: label, color: INK.faint, fontSize: 8.5, alignment: index >= right ? 'right' : 'left' }));
const cell = (value, extra) => ({ text: value, alignment: 'right', ...extra });

function heatCell(stats, bold) {
  const zone = ZONE[zoneOf(stats.accuracy)];
  return stats.graded ? { text: [{ text: percentText(stats.accuracy), bold: true, color: zone.text }, { text: `  ${stats.correct}/${stats.graded}`, color: zone.text, fontSize: 7.5 }], fillColor: zone.fill, alignment: 'center', bold } : { text: '—', color: INK.faint, alignment: 'center' };
}

function change(now, before, unit = '') {
  if (now == null || before == null) return '';
  const difference = Math.round(now - before);
  return difference ? `${difference > 0 ? '+' : '−'}${unit === 'time' ? studyTime(Math.abs(difference)) : Math.abs(difference).toLocaleString('en-US')}${unit === 'points' ? (Math.abs(difference) === 1 ? ' point' : ' points') : ''} on the period before` : 'Same as the period before';
}

/** One row of headline figures, ruled like a table so it prints cleanly in black and white. */
function figures({ now, before }) {
  const items = [['Accuracy', percentText(now.stats.accuracy), before ? change(now.stats.accuracy, before.stats.accuracy, 'points') : ''], ['Questions', now.stats.answered.toLocaleString('en-US'), change(now.stats.answered, before?.stats.answered)], ['Sessions', now.sessions.length, change(now.sessions.length, before?.sessions.length)], ['Study time', now.time ? studyTime(now.time) : '0m', change(now.time, before?.time, 'time')], ['Days practised', now.days.size, change(now.days.size, before?.days.size)]];
  const earlier = items.some(item => item[2]);
  return { stack: [{ table: { widths: items.map(() => '*'), body: [items.map(([name, value, note]) => ({ stack: [{ text: name, color: INK.soft, fontSize: 9 }, { text: String(value), fontSize: 21, bold: true, characterSpacing: -.7, lineHeight: 1.15, noWrap: true }, earlier && { text: note.replace(' on the period before', '').replace('Same as the period before', 'No change') || ' ', color: INK.soft, fontSize: 8.5 }].filter(Boolean) }))] },
    layout: { hLineWidth: () => .75, hLineColor: () => INK.strong, vLineWidth: (index, node) => index && index < node.table.widths.length ? .5 : 0, vLineColor: () => INK.line, paddingLeft: index => index ? 12 : 0, paddingRight: () => 6, paddingTop: () => 9, paddingBottom: () => 8 } },
    earlier && { text: 'Changes compare with the period of the same length before this one.', color: INK.faint, fontSize: 8, margin: [0, 5, 0, 0] }].filter(Boolean), margin: [0, 0, 0, 22] };
}

const drillLevel = (rows, skill) => DIFFICULTIES.find(level => { const stats = summarizeOutcomes(rows.filter(row => row.skill === skill && row.difficulty === level)); return stats.graded && stats.accuracy < 80; }) ?? 'Hard';

/** `texts.of(value)` returns a pdfmake node for words typed by people, which may need another alphabet. */
export function reportDocument(data, { rangeLabel, student, memberSince, coach, logo, nameOf, texts = { of: value => ({ text: value }) } }) {
  const wordmark = (width, fontSize) => logo ? { image: 'wordmark', width } : { text: brand.name, bold: true, fontSize, width };
  const { rows, now, days, periods, clockOf, weakest, streak } = data;
  const trend = sectionTrend(periods, SECTIONS), totals = runningTotal(periods), mistakes = practiceProgress(rows), found = highlights(rows, clockOf), movers = skillMovers(rows), sessions = now.sessions, scored = [...sessions].reverse().filter(item => item.score != null).slice(-24);
  const typical = scored.length ? Math.round(scored.reduce((sum, item) => sum + item.score, 0) / scored.length) : null, used = SECTIONS.filter(name => rows.some(row => row.section === name && row.outcome !== 'unanswered'));
  const strongest = found.find(item => item.kind === 'best');
  const written = coach || [`You answered ${count(now.stats.answered, 'question')} and got ${percentText(now.stats.accuracy)} of them right.`, strongest && `${strongest.title} is your strongest skill at ${strongest.value}.`, weakest[0] && `${weakest[0].skill} has the most room to grow, at ${weakest[0].accuracy}% over ${count(weakest[0].graded, 'answer')}.`, streak.longest > 1 && `Your longest run of practice is ${streak.longest} days in a row.`].filter(Boolean).join(' ');

  const sectionTable = { table: { headerRows: 1, dontBreakRows: true, widths: [96, '*', 48, 66, 58, 52], body: [head(['Section', 'Accuracy', '', 'Correct', 'Usual time', 'SAT pace'], 2).map((item, index) => index === 1 ? { ...item, alignment: 'left' } : item), ...SECTIONS.map(name => { const list = rows.filter(row => row.section === name), stats = summarizeOutcomes(list), timing = timingStats(list);
    return [{ text: name, bold: true }, zoneTrack(stats.accuracy, 122), cell(percentText(stats.accuracy), { bold: true }), cell(stats.graded ? `${stats.correct} of ${stats.graded}` : '—'), cell(studyTime(timing?.median)), cell(clock(SAT_PACE[name]))]; })] }, layout: RULES, margin: [0, 0, 0, 22] };

  // Each chapter opens with the one thing its charts show.
  const topicStats = [...groupRows(rows.filter(row => row.domain), row => row.domain)].map(([name, list]) => ({ name, ...summarizeOutcomes(list) })).filter(item => item.graded >= 5).sort((a, b) => b.accuracy - a.accuracy);
  const skillStats = [...groupRows(rows.filter(row => row.skill), row => row.skill)].map(([, list]) => summarizeOutcomes(list)).filter(item => item.graded), secure = skillStats.filter(item => item.accuracy > 80).length, weak = skillStats.filter(item => item.accuracy < 60).length;
  const active = periods.filter(period => period.rows.length), half = Math.floor(active.length / 2), rate = list => summarizeOutcomes(list.flatMap(period => period.rows)).accuracy, first = half ? rate(active.slice(0, half)) : null, later = half ? rate(active.slice(-half)) : null;
  const findings = {
    progress: first == null || later == null ? `${count(now.stats.answered, 'answer')} so far in this range.` : first === later ? `Accuracy held at ${later}% from the first half of this range to the second.` : `Accuracy ${later > first ? 'rose' : 'fell'} from ${first}% in the first half of this range to ${later}% in the second.`,
    topics: topicStats.length > 1 ? `${topicStats[0].name} is the strongest topic at ${topicStats[0].accuracy}%. ${topicStats.at(-1).name} is the weakest at ${topicStats.at(-1).accuracy}%.` : 'Accuracy in every topic practised, weakest first.',
    skills: `${count(skillStats.length, 'skill')} practised: ${secure} above 80% and ${weak} below 60%. Green is above 80%, amber is 60 to 80%, red is below 60%.`,
    speed: used.map(name => { const median = timingStats(rows.filter(row => row.section === name))?.median; return median ? `${name} questions usually take ${studyTime(median)}, against a SAT pace of ${clock(SAT_PACE[name])}.` : ''; }).filter(Boolean).join(' ') || 'No timed answers in this range.',
  };
  let part = 0;
  const chapter = (title, finding) => heading(++part, title, finding);
  const details = [['Student', texts.of(student || `${brand.name} student`)], ['Period', { text: `${longDay(data.from)} to ${longDay(data.to)}` }], ['Prepared', { text: longDay(data.today) }], ...(memberSince ? [['Member since', { text: String(memberSince) }]] : [])];

  const topicTable = name => { const list = rows.filter(row => row.section === name), groups = [...groupRows(list.filter(row => row.domain), row => row.domain)].map(([domain, items]) => ({ domain, ...summarizeOutcomes(items), timing: timingStats(items) })).sort((a, b) => (a.accuracy ?? 101) - (b.accuracy ?? 101));
    return block(name, null, { table: { headerRows: 1, dontBreakRows: true, widths: ['*', 130, 52, 62, 62], body: [head(['Topic', 'Accuracy', '', 'Correct', 'Usual time'], 2).map((item, index) => index === 1 ? { ...item, alignment: 'left' } : item), ...groups.map(group => [group.domain, zoneTrack(group.accuracy, 118), cell(percentText(group.accuracy), { bold: true }), cell(`${group.correct} of ${group.graded}`), cell(studyTime(group.timing?.median))])] }, layout: RULES }); };

  const skillTable = { table: { headerRows: 1, dontBreakRows: true, keepWithHeaderRows: 1, widths: ['*', 58, 58, 58, 62, 50], body: [head(['Skill', ...DIFFICULTIES, 'Overall', 'Usual time']).map((item, index) => index && index < 5 ? { ...item, alignment: 'center' } : item), ...used.flatMap(name => [[{ text: name, colSpan: 6, bold: true, margin: [0, 8, 0, 0] }, '', '', '', '', ''],
    ...[...groupRows(rows.filter(row => row.section === name && row.skill), row => row.skill)].map(([skill, list]) => ({ skill, list, stats: summarizeOutcomes(list) })).sort((a, b) => (a.stats.accuracy ?? 101) - (b.stats.accuracy ?? 101)).map(({ skill, list, stats }) => [skill, ...DIFFICULTIES.map(level => heatCell(summarizeOutcomes(list.filter(row => row.difficulty === level)))), heatCell(stats, true), cell(studyTime(timingStats(list)?.median))])])] }, layout: { ...RULES, vLineWidth: index => index > 0 && index < 6 ? 2 : 0, vLineColor: () => INK.white, paddingTop: () => 4, paddingBottom: () => 4 } };

  const shownMovers = movers.length > 8 ? [...movers.slice(0, 4), ...movers.slice(-4)] : movers;
  const content = [
    { columns: [wordmark(74, 18), { text: rangeLabel, alignment: 'right', color: INK.soft, margin: [0, 5, 0, 0] }], margin: [0, -14, 0, 12] },
    rule(INK.text, 1),
    { text: 'SAT Practice Report', fontSize: 27, bold: true, characterSpacing: -.9, lineHeight: 1.1, margin: [0, 18, 0, 14] },
    { columns: details.map(([name, value], index) => ({ width: index === 1 ? 'auto' : '*', stack: [{ text: name, color: INK.faint, fontSize: 8.5 }, { ...value, fontSize: 10 }] })), columnGap: 22, margin: [0, 0, 0, 20] },
    figures(data),
    { stack: [label('Summary'), ...currentBrandText(written).split(/\n\s*\n/).map(paragraph => ({ ...texts.of(paragraph), fontSize: 10.5, lineHeight: 1.45, margin: [0, 5, 0, 3] }))], margin: [0, 0, 0, 20] },
    { stack: [label('Results by section'), sectionTable], unbreakable: true },
    found.length ? { stack: [{ ...label('Main findings'), margin: [0, 0, 0, 2] }, { table: { headerRows: 0, widths: ['*', 74], body: found.map(item => [{ text: [{ text: `${item.title}. `, bold: true }, { text: item.text, color: INK.soft }] }, { text: [item.value, item.unit ? ` ${item.unit}` : ''], bold: true, alignment: 'right', noWrap: true }]) }, layout: { ...RULES, hLineWidth: index => index ? .5 : 0 } }], unbreakable: true } : null,

    chapter('Progress', findings.progress),
    block('Answers over time', 'Each bar is one stretch of practice. Lighter shades are easier questions.', outcomeBars(periods, FULL, 142), legend([[ZONE.high.mark, 'Correct'], [ZONE.low.mark, 'Incorrect']])),
    block('Accuracy by section', 'How often you were right in each stretch of practice.', trendLines(periods, trend.map(item => ({ color: SECTION_INK[item.name], values: item.points.map(point => point.accuracy) })), FULL, 138, { max: 100 }), legend(SECTIONS.map(name => [SECTION_INK[name], name]))),
    pair(block('Session scores', typical == null ? 'Your finished sessions.' : `Your ${scored.length === sessions.length ? '' : 'latest '}${count(scored.length, 'session')}, averaging ${typical}%.`, columns(scored.map(item => ({ label: dayLabel(item.day), value: item.score, color: ZONE[zoneOf(item.score)].mark })), HALF, 116, { label: scored.length <= 7, target: typical })),
      block('Answers added up', `${count(totals.at(-1)?.total ?? 0, 'answer')} in this range.`, trendLines(periods, [{ color: INK.blue, values: totals.map(item => item.total) }], HALF, 116, { format: value => value.toLocaleString('en-US'), area: true }))),

    chapter('Topics', findings.topics),
    ...used.map(topicTable),
    { ...pair(...SECTIONS.map(name => block(`${name} mix`, 'Your practice, with a dark line at the share of the real test.', mixBars(practiceMix(rows, name), SECTION_INK[name], HALF)))), margin: [0, 6, 0, 0] },

    chapter('Skills', findings.skills), skillTable,

    chapter('Pacing', findings.speed),
    pair(...SECTIONS.map(name => block(`${name} pace`, `The bar covers the middle half of your times. The black line is SAT pace, ${clock(SAT_PACE[name])}.`, paceRange(periods.map(period => ({ ...period, timing: timingStats(period.rows.filter(row => row.section === name)) })), SAT_PACE[name], HALF, 118)))),
    block('Speed and accuracy by skill', 'Each dot is a skill, larger when you have practised it more.', scatter(skillScatter(rows), FULL, 178), legend(SECTIONS.map(name => [SECTION_INK[name], name]))),
    pair(block('How speed affects accuracy', 'Accuracy by how long you took, against SAT pace.', columns(speedBuckets(rows).map((item, index) => ({ label: ['Under ½', 'On pace', 'To 1.5×', 'To 2×', 'Over 2×'][index], value: item.accuracy })), HALF, 116)),
      block('Time on right and wrong answers', 'Your usual time by difficulty.', rightWrong(timeByOutcome(rows), HALF), legend([[ZONE.high.mark, 'When right'], [ZONE.low.mark, 'When wrong']]))),

    chapter('Habits and mistakes', streak.longest > 1 ? `You practised on ${count(days.size, 'day')} in this range. Your longest run ever is ${streak.longest} days.` : `You practised on ${count(days.size, 'day')} in this range.`),
    block('Practice days', 'Stronger blue means more questions that day.', calendar(days, data.to, FULL)),
    pair(block('When you do your best work', 'Accuracy by weekday and time of day.', rhythm(studyRhythm(rows, clockOf), HALF)), block('Staying power', 'Accuracy by where the question came in the session.', columns(positionBuckets(rows).map(item => ({ label: item.label, value: item.accuracy })), HALF, 118))),
    pair(block('Turning mistakes around', 'Questions you missed, went back to, and got right.', steps([{ name: 'Missed', value: mistakes.missed, color: ZONE.low.mark }, { name: 'Tried again', value: mistakes.retried, color: ZONE.mid.mark }, { name: 'Corrected', value: mistakes.recovered, color: ZONE.high.mark }], HALF, 150)),
      block('Skills on the move', 'Earlier answers against later ones, in points.', shownMovers.length ? { table: { headerRows: 0, widths: ['*', 34, 34, 30], body: shownMovers.map(item => [{ text: item.skill, fontSize: 8.5 }, cell(`${item.before}%`, { color: INK.soft, fontSize: 8.5 }), cell(`${item.after}%`, { fontSize: 8.5 }), cell(item.change > 0 ? `+${item.change}` : item.change < 0 ? `−${-item.change}` : '0', { bold: true, fontSize: 8.5, color: item.change > 0 ? ZONE.high.text : item.change < 0 ? ZONE.low.text : INK.soft })]) }, layout: { ...RULES, hLineWidth: index => index ? .5 : 0, paddingTop: () => 3, paddingBottom: () => 3 } } : { text: 'A skill appears here after ten answers.', color: INK.soft })),

    chapter('Study plan', weakest.length ? 'The skills with the most room to grow, in order. Start at the level shown, and move up once a set is above 80%.' : 'Nothing is below 80% with enough answers to judge. Keep mixing topics and levels.'),
    weakest.length ? { table: { headerRows: 1, dontBreakRows: true, widths: ['*', 50, 54, 46, 76, 34], body: [[...head(['Skill', 'Accuracy', 'Missed', 'Start at', 'Suggested set']), { ...head(['Done'])[0], alignment: 'right' }], ...weakest.map(item => [{ stack: [{ text: item.skill, bold: true }, { text: `${item.section}, ${item.domain}`, color: INK.soft, fontSize: 8.5 }] }, cell(`${item.accuracy}%`, { bold: true, color: ZONE[zoneOf(item.accuracy)].text }), cell(`${item.incorrect} of ${item.graded}`), cell(drillLevel(rows, item.skill)), cell(item.accuracy < 60 ? '20 questions' : '10 questions'), { canvas: [{ type: 'rect', x: 0, y: 1, w: 12, h: 12, r: 2, lineWidth: .9, lineColor: INK.faint }], alignment: 'right' }])] }, layout: { ...RULES, paddingTop: () => 8, paddingBottom: () => 8 }, margin: [0, 0, 0, 24] } : null,
    { stack: [label('Notes'), { text: 'Goals for the next period, or comments from a teacher or parent.', color: INK.soft, fontSize: 9, margin: [0, 2, 0, 0] }, ...Array.from({ length: 5 }, () => ({ ...rule(INK.strong, .6), margin: [0, 23, 0, 0] }))], unbreakable: true, margin: [0, 0, 0, 30] },

    chapter('Session record', `${count(sessions.length, 'finished session')}, most recent first.`),
    sessions.length ? { table: { headerRows: 1, dontBreakRows: true, widths: [58, '*', 74, 40, 100], body: [[...head(['Date', 'Session'], 9), ...head(['Correct', 'Score', 'Time'], 0)], ...sessions.map(item => [dayLabel(item.day), texts.of(nameOf(item)), cell(`${item.correct} of ${item.total}`), cell(percentText(item.score), { bold: true, color: item.score == null ? INK.soft : ZONE[zoneOf(item.score)].text }), cell(item.full ? studyTime(item.rows[0].session_seconds) : '—')])] }, layout: RULES } : { text: 'No finished sessions in this range.', color: INK.soft },
    { stack: [{ text: 'How the figures work', fontSize: 11, bold: true, margin: [0, 0, 0, 6] }, ...[['Accuracy', 'Correct answers out of the answers you gave. Blank questions do not count against it.'], ['Session score', 'Correct answers out of every question in the session, including blanks.'], ['Usual time', 'The middle value of your times, so one very long question does not distort it.'], ['SAT pace', '71 seconds for each Reading & Writing question and 95 for each Math question, from the length of the digital SAT.'], ['Share of the test', 'College Board publishes roughly how much of each section every topic takes up. Real tests vary by a few questions.'], ['Included practice', 'Official practice questions from finished sessions.']].map(([term, meaning]) => ({ columns: [{ text: term, width: 110, bold: true }, { text: meaning, width: '*', color: INK.soft }], margin: [0, 0, 0, 6], fontSize: 9 }))], unbreakable: true, margin: [0, 28, 0, 0] },
  ].filter(Boolean);

  return { info: { title: `${brand.name} practice report`, creator: brand.name, author: brand.name }, pageSize: 'A4', pageMargins: [SIDE, 58, SIDE, 52], defaultStyle: { font: 'Geist', fontSize: 9.5, color: INK.text, lineHeight: 1.25 }, content,
    images: logo ? { wordmark: logo } : {},
    // A chapter starts a new page unless the last one ended near the top. The first chapter always leaves the cover.
    pageBreakBefore: node => node.headlineLevel === 1 && (node.startPosition.pageNumber === 1 || node.startPosition.verticalRatio > .4),
    header: page => page === 1 ? null : { columns: [wordmark(44, 11), { text: `SAT Practice Report, ${rangeLabel.toLowerCase()}`, alignment: 'right', color: INK.faint, fontSize: 8.5, margin: [0, 3, 0, 0] }], margin: [SIDE, 24, SIDE, 0] },
    footer: (page, pages) => ({ stack: [rule(INK.line, .5), { columns: [{ ...texts.of(student || `${brand.name} student`), color: INK.faint, fontSize: 8.5 }, { text: `Page ${page} of ${pages}`, alignment: 'right', color: INK.faint, fontSize: 8.5 }], margin: [0, 6, 0, 0] }], margin: [SIDE, 12, SIDE, 0] }) };
}
