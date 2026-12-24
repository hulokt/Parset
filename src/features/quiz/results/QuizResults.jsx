import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from '../../../components/ui/icons';
import { routes } from '../../../app/routes';
import { ChartCard, QuestionTimeline, ScoreRing, TimeDonut, ZoneTrack } from '../../../components/charts';
import ImageModal from '../../../components/common/ImageModal';
import { Button, Skeleton } from '../../../components/ui/controls';
import { DIFFICULTIES, groupRows, questionOutcome, SAT_PACE, studyTime, summarizeOutcomes, timeByDifficulty, timingStats, weakestSkills } from '../../analytics/studyPerformance';
import { getSatQuestionId } from '../../../lib/catalog/satQuestionId';
import { drillLink } from '../drillLink';
import { describeQuiz } from '../quizDisplay';
import CoachingReport from './CoachingReport';
import QuestionReview from './QuestionReview';
import { WatchLink } from '../../tutorials/Watch';
import '../../../styles/pages/results.css';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** "15 of 22 correct, 2 left blank." */
export function resultSentence({ correct, total, unanswered, ungraded }) {
  const extra = [unanswered && `${unanswered} left blank`, ungraded && `${ungraded} not graded`].filter(Boolean).join(', ');
  return `${correct} of ${total} correct${extra ? `, ${extra}` : ''}.`;
}

export default function QuizResults({ quiz, questions, history, date, mode, jump, coaching, dirty, saving, saveError, onSave, onDiscard, onAnswer, getCorrectLetter, loading, detailError, onReload }) {
  const [filter, setFilter] = useState('all');
  const [target, setTarget] = useState(null);
  const [image, setImage] = useState(null);
  const jumps = useRef(0);
  const jumpTo = id => { setFilter('all'); setTarget({ id, stamp: ++jumps.current }); };
  useEffect(() => { if (jump && questions.length) jumpTo(jump); }, [jump, questions.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => questions.map(question => ({ ...question, skill: question.questionType, outcome: questionOutcome(question), active_seconds: question.timeSpent ?? question.time_spent_seconds ?? null })), [questions]);
  // Until the questions arrive, the analytics rows already hold this quiz's outcomes.
  const known = useMemo(() => rows.length ? rows : history.filter(row => String(row.quiz_id) === String(quiz.relationalId ?? quiz.id) || String(row.legacy_id) === String(quiz.id)), [rows, history, quiz.id, quiz.relationalId]);
  const stats = known.length ? summarizeOutcomes(known) : { total: Number(quiz.totalQuestions) || 0, correct: Number(quiz.correctAnswers) || 0, unanswered: 0, ungraded: 0, score: quiz.score == null ? null : Math.round(Number(quiz.score)) };
  const timing = timingStats(rows);
  const name = describeQuiz(quiz, known);
  const total = Number(quiz.timeSpent) || timing?.total || 0;
  const slowFrom = useMemo(() => {
    const times = rows.map(row => Number(row.active_seconds)).filter(value => value > 0).sort((a, b) => a - b);
    return times.length >= 8 ? times[Math.floor(times.length * .75)] : Infinity;
  }, [rows]);
  const flagged = new Set((quiz.flaggedQuestions || []).map(String));
  const entries = rows.map((row, index) => ({ question: questions[index], number: index + 1, outcome: row.outcome, flagged: flagged.has(String(row.id)), copyId: getSatQuestionId(row) || String(row.id),
    seconds: row.active_seconds == null ? null : Math.max(0, Math.round(row.active_seconds)), slow: Number(row.active_seconds) >= slowFrom }));

  const skills = [...groupRows(rows.filter(row => row.skill || row.domain), row => row.skill || row.domain)].map(([label, group]) => ({ label, group, ...summarizeOutcomes(group) })).sort((a, b) => (a.score ?? 101) - (b.score ?? 101) || b.total - a.total);
  const fewSkills = skills.length <= 3;
  const weakest = weakestSkills(rows, { minimum: 1, below: 100, limit: 1 })[0];
  const missed = stats.total - stats.correct - (stats.ungraded || 0);
  const firstMiss = group => (group.find(row => row.outcome !== 'correct') ?? group[0]).id;
  const usual = useMemo(() => {
    const sessions = [...groupRows(history.filter(row => String(row.quiz_id) !== String(quiz.relationalId ?? quiz.id) && String(row.legacy_id) !== String(quiz.id)), row => row.quiz_id).values()].map(group => summarizeOutcomes(group).score).filter(score => score != null);
    return sessions.length >= 3 ? Math.round(sessions.reduce((sum, score) => sum + score, 0) / sessions.length) : null;
  }, [history, quiz.id, quiz.relationalId]);
  const difference = usual == null || stats.score == null ? null : stats.score - usual;
  const paceOf = row => SAT_PACE[row.section];
  const targets = new Set(rows.map(paceOf));

  return <div className="ps-page results">
    <Link className="ps-link results__back" to={routes.history}><ArrowLeft size={16} aria-hidden="true" />Quiz History</Link>
    <header className="ps-header"><div><div className="watch-title"><h1 className="ps-title">{name.title}</h1><WatchLink id="quiz-results" /></div><p className="ps-body">{[`${mode}${name.number && !name.title.endsWith(name.number) ? ` ${name.number}` : ''}`, date].filter(Boolean).join(', ')}</p></div></header>

    <section className="results-summary" aria-label="Score">
      <ScoreRing value={stats.score} size={148} stroke={12} />
      <div><p className="results-summary__line">{resultSentence(stats)}</p>
        {total > 0 && <p className="ps-body">{studyTime(total)} in total{timing ? `, ${studyTime(timing.mean)} per question` : ''}.</p>}
        {difference != null && <p className="ps-body">{difference === 0 ? `Right at your usual ${usual}%.` : `${plural(Math.abs(difference), 'point')} ${difference > 0 ? 'above' : 'below'} your usual ${usual}%.`}</p>}
        <div className="results-summary__actions">
          {missed > 0 && <Button variant="primary" onClick={() => { setFilter(stats.incorrect ? 'incorrect' : 'unanswered'); setTarget({ id: rows.find(row => row.outcome === (stats.incorrect ? 'incorrect' : 'unanswered'))?.id, stamp: ++jumps.current }); }} disabled={!rows.length}>Review mistakes</Button>}
          {weakest?.section && <Button as={Link} variant={missed ? 'secondary' : 'primary'} to={drillLink(weakest)}>Practice weak skills</Button>}
        </div></div>
    </section>

    {loading ? <div className="results-performance"><Skeleton height={320} radius={20} /><Skeleton height={320} radius={20} /></div> : rows.length > 0 && <>
      <div className="results-performance" data-three={fewSkills || undefined}>
        <ChartCard title="Skills in this quiz" caption={fewSkills ? 'Lowest first. Choose one to open a missed question.' : 'Lowest first. Choose a skill to open its first missed question.'}><div className="results-skills" data-two={skills.length > 5 || undefined}>
          {skills.map(item => <ZoneTrack key={item.label} name={item.label} value={item.score} sub={`${item.correct} of ${item.total} correct`} onClick={() => jumpTo(firstMiss(item.group))} />)}</div></ChartCard>
        <ChartCard title="Difficulty" caption={fewSkills ? 'Accuracy at each level.' : 'Accuracy and average time at each level.'}><div className="pc-zones">
          {DIFFICULTIES.map(level => { const group = rows.filter(row => row.difficulty === level), item = summarizeOutcomes(group); return <ZoneTrack key={level} name={level} value={item.score} sub={group.length ? `${item.correct} of ${item.total} correct` : 'None in this quiz'} />; })}</div>
          {!fewSkills && <div className="results-time"><TimeDonut {...timeByDifficulty(rows)} /></div>}</ChartCard>
        {fewSkills && <ChartCard title="Time" caption="Average time at each level."><TimeDonut {...timeByDifficulty(rows)} /></ChartCard>}
      </div>
      {timing && <ChartCard className="results-pacing" title="Pacing" caption={targets.size === 1 && paceOf(rows[0]) ? `The dashed line is SAT pace, ${studyTime(paceOf(rows[0]))} per question. Choose a bar to open its question.` : 'The dashed marks are SAT pace for each section. Choose a bar to open its question.'}>
        <QuestionTimeline target={targets.size === 1 ? paceOf(rows[0]) : undefined} onSelect={item => jumpTo(item.id)}
          questions={entries.map(entry => ({ number: entry.number, id: entry.question.id, seconds: entry.seconds, outcome: entry.outcome, label: entry.question.questionType, target: targets.size > 1 ? paceOf(entry.question) : undefined }))} />
      </ChartCard>}
    </>}

    <CoachingReport {...coaching} questions={questions} onJump={jumpTo} />
    <QuestionReview entries={entries} target={target} filter={filter} onFilter={setFilter} getCorrectLetter={getCorrectLetter} onAnswer={onAnswer} onImage={(src, alt) => setImage({ src, alt })} loading={loading} error={detailError} onReload={onReload} />

    {dirty && <div className="results-edits" role="status"><span>{saveError || 'You changed a recorded answer.'}</span><Button size="sm" variant="ghost" onClick={onDiscard} disabled={saving}>Discard</Button><Button size="sm" variant="primary" busy={saving} onClick={onSave}>Save changes</Button></div>}
    <ImageModal isOpen={Boolean(image)} imageSrc={image?.src || ''} imageAlt={image?.alt || ''} onClose={() => setImage(null)} />
  </div>;
}
