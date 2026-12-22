import { Link } from 'react-router-dom';
import { ArrowRight, RotateCcw } from '../../../components/ui/icons';
import { Button, Skeleton } from '../../../components/ui/controls';
import { currentBrandText } from '../../../branding/brand';
import { stripHtmlTags } from '../../../lib/utils';
import { drillLink } from '../drillLink';
import { isCoachingV4, isCurrentCoaching } from '../coachingVersion';

const list = value => Array.isArray(value) ? value : [];
// Only adapt generated prose for display. Leave saved reports and question excerpts intact.
const text = value => typeof value === 'string'
  ? currentBrandText(value.trim())
  : '';

function QuestionLinks({ numbers, questions, onJump }) {
  const found = [...new Set(list(numbers))].filter(number => questions[number - 1]);
  if (!found.length) return null;
  return <div className="coach-links">{found.slice(0, 6).map(number => <button type="button" key={number} className="ps-link" onClick={() => onJump(questions[number - 1].id)}>Go to question {number}</button>)}</div>;
}

function Pattern({ item, questions, onJump }) {
  const number = list(item.question_numbers).find(value => questions[value - 1]);
  const question = questions[number - 1];
  const preview = question && stripHtmlTags(question.questionText || question.passageText || '').replace(/\s+/g, ' ').trim();
  return <li className="coach-pattern">
    <h3 className="ps-h3">{text(item.title)}</h3>
    {preview && <blockquote><span>Question {number}</span>{preview}</blockquote>}
    <p>{text(item.what_happened)}</p>
    {text(item.trap) && <p><strong>Why the choice was tempting.</strong> {text(item.trap)}</p>}
    {text(item.technique) && <p><strong>Try this.</strong> {text(item.technique)}</p>}
    <QuestionLinks numbers={item.question_numbers} questions={questions} onJump={onJump} />
  </li>;
}

function SkillChange({ items }) {
  if (!items.length) return null;
  return <section className="coach-block"><h3 className="ps-h3">Beside your usual accuracy</h3>
    <ul className="coach-change">{items.map(item => <li key={item.skill}><span>{item.skill}</span>
      <span><small>Before</small>{item.before_accuracy}%</span><ArrowRight aria-hidden="true" /><span><small>This quiz</small>{item.quiz_accuracy}%</span></li>)}</ul></section>;
}

const Prose = ({ value }) => text(value).split(/\n{2,}/).filter(Boolean).map((part, index) => <p key={index}>{part}</p>);

function CurrentReport({ report, questions, onJump }) {
  const topicOf = skill => questions.find(question => question.questionType === skill);
  const letter = text(report.letter);
  return <>
    <div className="coach-top"><div className="coach-letter">{text(report.headline) && <h3>{text(report.headline)}</h3>}
      <Prose value={letter || report.summary} />
      {!letter && <><Prose value={report.compared_with_usual} />{list(report.strengths).map((item, index) => <p key={index}>{text(item.title)}. {text(item.evidence)}</p>)}<Prose value={report.pacing} /></>}
    </div>
    <SkillChange items={list(report.skill_comparison)} /></div>
    {list(report.patterns).length > 0 && <section className="coach-block"><h3 className="ps-h2">The mistakes to fix first</h3><ol className="coach-patterns">{list(report.patterns).map((item, index) => <Pattern key={index} item={item} questions={questions} onJump={onJump} />)}</ol></section>}
    {list(report.plan).length > 0 && <section className="coach-block"><h3 className="ps-h2">Your next three sessions</h3><ol className="coach-plan">{list(report.plan).map((item, index) => {
      const topic = topicOf(item.skill);
      return <li key={index}><div><strong>{item.skill}</strong><small>{item.question_count} questions, {String(item.difficulty).toLowerCase()} difficulty</small></div><p>{text(item.goal)}</p>
        {topic?.section && <Button as={Link} size="sm" to={drillLink({ section: topic.section, domain: topic.domain, skill: item.skill })}>Start this drill</Button>}</li>;
    })}</ol></section>}
    {text(report.limitations) && <p className="ps-small coach-block">{text(report.limitations)}</p>}
  </>;
}

/** Reports saved by earlier versions stay readable. */
function EarlierReport({ report, questions, onJump }) {
  const modern = report.version === 'parset_coaching_v3' || report.version === 'pesco_coaching_v3';
  const summary = modern ? report.session_summary : report.student_friendly_summary?.short_message || report.overall?.main_pattern || report.overall?.headline;
  const areas = modern ? list(report.improvement_areas) : list(report.priority_growth_areas).slice(0, 3);
  return <>
    {text(summary) && <div className="coach-letter"><p>{text(summary)}</p></div>}
    {areas.length > 0 && <section className="coach-block"><h3 className="ps-h2">What to work on</h3><ol className="coach-patterns">{areas.map((item, index) => <li className="coach-pattern" key={index}><h3 className="ps-h3">{text(item.title)}</h3>
      <p>{text(item.evidence)} {text(item.explanation)}</p><p>{text(item.strategy) || text(item.how_to_fix)}</p><QuestionLinks numbers={item.question_numbers} questions={questions} onJump={onJump} /></li>)}</ol></section>}
    {modern && list(report.strengths).length > 0 && <section className="coach-block"><h3 className="ps-h3">What worked</h3>{report.strengths.map((item, index) => <p key={index}><strong>{text(item.title)}.</strong> {text(item.evidence)}</p>)}</section>}
    {modern && text(report.pacing?.observations) && <section className="coach-block"><h3 className="ps-h3">Your pacing</h3><p>{text(report.pacing.observations)}</p></section>}
  </>;
}

export default function CoachingReport({ report, questions, generating, error, onGenerate, onJump }) {
  const usable = report && !report.parse_failed;
  const current = isCurrentCoaching(report);
  return <section className="ps-section coach" aria-labelledby="coach-title">
    <div className="ps-section__head"><h2 className="ps-h2" id="coach-title">Coaching report</h2>
      {usable && !current && !generating && onGenerate && <Button size="sm" icon={RotateCcw} onClick={onGenerate}>Get a fuller report</Button>}</div>
    {generating ? <div className="coach-loading" role="status"><span className="ps-sr">Writing your coaching report</span>{['92%', '100%', '74%'].map(width => <Skeleton key={width} width={width} />)}<div>{[0, 1].map(key => <Skeleton key={key} height={148} radius={12} />)}</div></div>
      : <>
        {error && <div className="ps-notice ps-notice--error" role="alert"><span>{error}</span>{onGenerate && <Button size="sm" onClick={onGenerate}>Try again</Button>}</div>}
        {usable && isCoachingV4(report.version) ? <CurrentReport report={report} questions={questions} onJump={onJump} /> : usable ? <EarlierReport report={report} questions={questions} onJump={onJump} />
          : !error && <div className="coach-empty"><p className="ps-body">Get a written analysis of this quiz: what you did well, why the misses happened, how it compares with your usual results, and what to focus on next.</p>{onGenerate && <Button onClick={onGenerate}>Write my report</Button>}</div>}
      </>}
  </section>;
}

