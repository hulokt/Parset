import { useState } from 'react';
import { getSatQuestionId } from '../../lib/catalog/satQuestionId';
import { resolveMcqCorrectLetter } from '../../lib/quiz/mcqAnswerMapping';
import { sanitizeQuestionHtml } from '../../lib/sanitizeQuestionHtml';
import VideoExplanationControl from '../common/VideoExplanationControl';
import { Button, EmptyState, Skeleton } from '../ui/controls';
import { Dialog } from '../ui/overlays';
import { Choice, Html } from './QuestionView';

/** Side panel with the full question. Answers stay hidden until the student checks one or asks. */
function Body({ detail, context, earlierAnswer, picked, setPicked, shown }) {
  const choices = detail.answerChoices || {};
  const letters = ['A', 'B', 'C', 'D'].filter(letter => choices[letter]);
  const correct = resolveMcqCorrectLetter(detail) || resolveMcqCorrectLetter({ correctAnswer: context.correctAnswer, answerChoices: choices }) || null;
  return <div className="q-preview">
    {detail.passageImage && <img src={detail.passageImage} alt="Passage figure" />}
    {detail.passageText && <Html className="ps-html--reading" html={sanitizeQuestionHtml(detail.passageText)} />}
    {detail.questionText && <Html className="ps-html--reading" html={sanitizeQuestionHtml(detail.questionText)} />}
    {letters.length > 0 ? <fieldset className="q-choices"><legend className="ps-sr">Answer choices</legend>{letters.map(letter => {
      const isRight = shown && letter === correct, tried = shown && letter === picked, before = shown && letter === earlierAnswer;
      const note = !shown ? undefined : isRight ? (tried ? 'Your answer, correct' : 'Correct answer') : tried ? 'Your answer' : before ? 'Your earlier answer' : undefined;
      return <Choice key={letter} letter={letter} html={String(choices[letter])} name="question-preview" chosen={shown ? tried || before : picked === letter} correct={isRight} outcome={shown && !isRight && (tried || before) ? 'incorrect' : undefined} note={note} disabled={shown} onSelect={() => setPicked(letter)} />;
    })}</fieldset> : shown && <dl className="q-response"><div><dt>Correct answer</dt><dd data-state="correct">{String(detail.correctAnswer ?? 'Unavailable')}</dd></div></dl>}
    {shown && (detail.explanation || detail.explanationImage || detail.explanationVideoUrl) && <section className="q-preview__explanation"><h3 className="ps-h3">Explanation</h3>
      {detail.explanation && <Html html={sanitizeQuestionHtml(detail.explanation)} />}
      {detail.explanationImage && <img src={detail.explanationImage} alt="Explanation figure" />}
      <VideoExplanationControl explanationVideoUrl={detail.explanationVideoUrl ?? context.explanationVideoUrl} />
    </section>}
  </div>;
}

export default function QuestionPreview({ context, detail, loading, earlierAnswer = null, onClose, onRetry, action }) {
  const [picked, setPicked] = useState(null);
  const [shown, setShown] = useState(false);
  const id = getSatQuestionId(detail ?? {}) ?? getSatQuestionId(context);
  const hasChoices = detail && Object.keys(detail.answerChoices || {}).length > 0;
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }} className="ps-dialog--drawer" title={context.questionType || context.domain || 'Question'}
    description={[context.section, context.difficulty, id && `ID ${id}`].filter(Boolean).join(', ')}
    footer={<>{action}{detail && !shown && <><Button onClick={() => setShown(true)}>Show answer</Button>{hasChoices && <Button variant="primary" disabled={!picked} onClick={() => setShown(true)}>Check</Button>}</>}</>}>
    {loading ? <div className="q-preview" role="status"><span className="ps-sr">Loading question</span>{['100%', '94%', '97%', '60%'].map(width => <Skeleton key={width} width={width} />)}<Skeleton height={52} /><Skeleton height={52} /></div>
      : detail ? <Body detail={detail} context={context} earlierAnswer={earlierAnswer} picked={picked} setPicked={setPicked} shown={shown} />
        : <EmptyState title="This question could not be loaded" actions={onRetry && <Button onClick={onRetry}>Try again</Button>} />}
  </Dialog>;
}
