import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Flag, SlidersHorizontal } from '../../../components/ui/icons';
import { Choice, Html } from '../../../components/quiz/QuestionView';
import VideoExplanationControl from '../../../components/common/VideoExplanationControl';
import { Button, EmptyState, IconButton } from '../../../components/ui/controls';
import { Popover, Select } from '../../../components/ui/overlays';
import { studyTime } from '../../analytics/studyPerformance';
import { getPromptHtmlForQuestion } from '../../../lib/mathQuestionContent';
import { sanitizeQuestionHtml } from '../../../lib/sanitizeQuestionHtml';
import { isSprQuestion } from '../../../lib/sprAnswerGrading';
import { toYoutubeWatchUrl } from '../../../lib/youtubeUrl';

const OUTCOME = { correct: 'Correct', incorrect: 'Incorrect', unanswered: 'Left blank', ungraded: 'Not graded' };
const all = label => ({ value: '', label });

function Question({ entry, correctLetter, onAnswer, onImage, onCopy, copied, headingRef }) {
  const { question, number, outcome, flagged, seconds } = entry;
  const video = toYoutubeWatchUrl(question.explanationVideoUrl);
  return <article className="review-question" aria-labelledby="review-question-title">
    <header><div><h3 className="ps-h2" id="review-question-title" ref={headingRef} tabIndex={-1}>Question {number}</h3>
      <p className="ps-small">{[question.questionType || question.domain, question.difficulty, seconds != null && studyTime(seconds)].filter(Boolean).join(', ')}</p></div>
      <div className="review-question__tools">{flagged && <span className="review-flag"><Flag aria-hidden="true" />Flagged</span>}<span className="outcome-tag" data-outcome={outcome}>{OUTCOME[outcome]}</span>
        <IconButton icon={copied ? Check : Copy} label={copied ? 'Question ID copied' : 'Copy question ID'} onClick={onCopy} /></div></header>
    <div className="review-question__body">
      {question.passageImage && <button type="button" className="q-image" onClick={() => onImage(question.passageImage, 'Passage')}><img src={question.passageImage} alt="Passage figure, open larger" /></button>}
      {question.passageText && <Html className="ps-html--reading review-passage" html={sanitizeQuestionHtml(question.passageText)} />}
      <Html className="ps-html--reading" html={getPromptHtmlForQuestion(question) || sanitizeQuestionHtml(question.questionText)} />
      {isSprQuestion(question) ? <dl className="q-response"><div><dt>Your answer</dt><dd data-state={outcome}>{String(question.userAnswer ?? 'Left blank')}</dd></div><div><dt>Correct answer</dt><dd data-state="correct">{String(question.correctAnswer ?? 'Unavailable')}</dd></div></dl>
        : <fieldset className="q-choices"><legend className="ps-sr">Answer choices. Choosing another one edits your recorded answer.</legend>{['A', 'B', 'C', 'D'].map((letter, index) => {
          const content = question.answerChoices?.[letter] || question.options?.[index];
          return content ? <Choice key={letter} letter={letter} html={content} chosen={letter === question.userAnswer} correct={letter === correctLetter} outcome={outcome} name={`review-${question.id}`} onSelect={() => onAnswer(question.id, letter)} /> : null;
        })}</fieldset>}
    </div>
    {(question.explanation || question.explanationImage || video) && <section className="review-explanation"><h4 className="ps-h3">Explanation</h4>
      {question.explanationImage && <button type="button" className="q-image" onClick={() => onImage(question.explanationImage, 'Explanation')}><img src={question.explanationImage} alt="Explanation figure, open larger" /></button>}
      {question.explanation && <Html html={sanitizeQuestionHtml(question.explanation)} />}
      {video && <VideoExplanationControl explanationVideoUrl={question.explanationVideoUrl} />}
    </section>}
  </article>;
}

/**
 * One question at a time beside a filterable navigator.
 * `entries`: { question, number, outcome, flagged, seconds, slow } in quiz order. `target`: { id, stamp } jumps to a question.
 */
export default function QuestionReview({ entries, target, filter, onFilter, getCorrectLetter, onAnswer, onImage, loading, error, onReload }) {
  const [currentId, setCurrentId] = useState(null);
  const [extra, setExtra] = useState({ sort: 'order', domain: '', skill: '', difficulty: '' });
  const [copiedId, setCopiedId] = useState(null);
  const sectionRef = useRef(null);
  const headingRef = useRef(null);
  const focusNext = useRef(false);

  const statuses = [['all', 'All', () => true], ['incorrect', 'Incorrect', entry => entry.outcome === 'incorrect'], ['unanswered', 'Left blank', entry => entry.outcome === 'unanswered'], ['flagged', 'Flagged', entry => entry.flagged],
    ['correct', 'Correct', entry => entry.outcome === 'correct'], ['ungraded', 'Not graded', entry => entry.outcome === 'ungraded'], ['slow', 'Took longest', entry => entry.slow]]
    .map(([value, label, test]) => ({ value, label, test, count: entries.filter(test).length })).filter(status => status.value === 'all' || status.count > 0);
  const status = statuses.find(item => item.value === filter) ?? statuses[0];
  const visible = entries.filter(entry => status.test(entry) && (!extra.domain || entry.question.domain === extra.domain) && (!extra.skill || entry.question.questionType === extra.skill) && (!extra.difficulty || entry.question.difficulty === extra.difficulty));
  if (extra.sort === 'missed') visible.sort((a, b) => (a.outcome === 'correct') - (b.outcome === 'correct') || b.flagged - a.flagged || a.number - b.number);
  if (extra.sort === 'slowest') visible.sort((a, b) => (b.seconds ?? -1) - (a.seconds ?? -1));
  const fallback = visible.find(entry => entry.outcome === 'incorrect') ?? visible[0];
  const current = visible.find(entry => entry.question.id === currentId) ?? fallback;
  const index = visible.indexOf(current);

  const go = (entry, focus = true) => { if (!entry) return; focusNext.current = focus; setCurrentId(entry.question.id); };
  useEffect(() => { if (focusNext.current) { focusNext.current = false; headingRef.current?.focus({ preventScroll: true }); } }, [currentId]);

  // Links from the timeline, the coaching report, or the address bar.
  useEffect(() => {
    if (!target) return;
    const entry = entries.find(item => String(item.question.id) === String(target.id)) ?? entries.find(item => String(item.number) === String(target.id));
    if (entry) { setExtra({ sort: 'order', domain: '', skill: '', difficulty: '' }); setCurrentId(entry.question.id); }
    sectionRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    // Only a new jump should move the page, not every edit to the answers.
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = event => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if (event.target.closest?.('input, textarea, select, [role="radiogroup"], [role="tablist"], [data-mark], [role="dialog"], [role="menu"], [role="listbox"]')) return;
      const box = sectionRef.current?.getBoundingClientRect();
      if (!box || box.top > window.innerHeight * .6 || box.bottom < window.innerHeight * .3) return;
      const next = visible[index + step];
      if (next) { event.preventDefault(); go(next); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const names = key => [...new Set(entries.filter(entry => key !== 'questionType' || !extra.domain || entry.question.domain === extra.domain).map(entry => entry.question[key]).filter(Boolean))].map(value => ({ value, label: value }));
  const copy = async () => {
    try { await navigator.clipboard.writeText(current.copyId); setCopiedId(current.question.id); setTimeout(() => setCopiedId(null), 1800); } catch { /* the browser refused clipboard access */ }
  };
  const reset = () => { onFilter('all'); setExtra({ sort: 'order', domain: '', skill: '', difficulty: '' }); };
  const active = extra.domain || extra.skill || extra.difficulty || extra.sort !== 'order';

  return <section className="ps-section review" id="question-review" ref={sectionRef} aria-labelledby="review-title">
    <h2 className="ps-h2" id="review-title">Question review</h2>
    {loading || error ? <EmptyState title={error ? 'The questions could not be loaded' : 'Loading questions'} actions={error && <Button onClick={onReload}>Try again</Button>} /> : <div className="review-panes">
      <aside className="review-nav" aria-label="Questions">
        <div className="review-nav__filters">
          <Select block label="Show" value={status.value} options={statuses.map(item => ({ value: item.value, label: `${item.label} (${item.count})` }))} onChange={onFilter} />
          <Popover label="Sort and filter" className="review-nav__more" trigger={<IconButton bordered icon={SlidersHorizontal} label="Sort and filter" aria-pressed={Boolean(active)} />}>
            <Select block label="Sort" prefix="Sort" value={extra.sort} onChange={sort => setExtra({ ...extra, sort })} options={[{ value: 'order', label: 'Quiz order' }, { value: 'missed', label: 'Missed first' }, { value: 'slowest', label: 'Slowest first' }]} />
            <Select block label="Topic" value={extra.domain} onChange={domain => setExtra({ ...extra, domain, skill: '' })} options={[all('All topics'), ...names('domain')]} />
            <Select block label="Skill" value={extra.skill} onChange={skill => setExtra({ ...extra, skill })} options={[all('All skills'), ...names('questionType')]} />
            <Select block label="Difficulty" value={extra.difficulty} onChange={difficulty => setExtra({ ...extra, difficulty })} options={[all('All levels'), ...names('difficulty')]} />
          </Popover>
        </div>
        <ol className="review-chips">{visible.map(entry => <li key={entry.question.id}><button type="button" data-outcome={entry.outcome} aria-current={entry === current ? 'true' : undefined}
          aria-label={`Question ${entry.number}, ${OUTCOME[entry.outcome].toLowerCase()}${entry.flagged ? ', flagged' : ''}`} onClick={() => go(entry, false)}>{entry.number}{entry.flagged && <Flag aria-hidden="true" />}</button></li>)}</ol>
        <ul className="review-key" aria-hidden="true">{['correct', 'incorrect', 'unanswered'].filter(key => entries.some(entry => entry.outcome === key)).map(key => <li key={key}><i data-outcome={key} />{OUTCOME[key]}</li>)}</ul>
      </aside>
      {current ? <div className="review-main">
        <Question key={current.question.id} entry={current} correctLetter={getCorrectLetter(current.question)} onAnswer={onAnswer} onImage={onImage} onCopy={copy} copied={copiedId === current.question.id} headingRef={headingRef} />
        <nav className="review-steps" aria-label="Question navigation"><Button icon={ArrowLeft} disabled={index <= 0} onClick={() => go(visible[index - 1])}>Previous</Button><span className="ps-small ps-num" aria-live="polite">{index + 1} of {visible.length}</span>
          <Button disabled={index >= visible.length - 1} onClick={() => go(visible[index + 1])}>Next<ArrowRight aria-hidden="true" /></Button></nav>
      </div> : <EmptyState title="No questions match" actions={<Button onClick={reset}>Show all questions</Button>} />}
    </div>}
  </section>;
}
