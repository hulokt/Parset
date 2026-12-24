// One question inside a room. The answer key is shown only after the server says it may be.
import { useEffect, useRef, useState } from 'react';
import { Choice, Html } from '../../components/quiz/QuestionView';
import SprMathInput from '../../components/quiz/SprMathInput';
import VideoExplanationControl from '../../components/common/VideoExplanationControl';
import { Button, EmptyState, Skeleton } from '../../components/ui/controls';
import { fetchCatalogQuestionDetails } from '../../lib/questionDetailFetch';
import { resolveMcqCorrectLetter } from '../../lib/quiz/mcqAnswerMapping';
import { sanitizeQuestionHtml } from '../../lib/sanitizeQuestionHtml';

/** Loads full questions for the ids this phase has given us. */
export function useRoomQuestions(ids) {
  const key = ids.join('|'), [state, setState] = useState({ details: new Map(), failed: false }), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    if (!key) return undefined;
    fetchCatalogQuestionDetails(key.split('|')).then(details => { if (current) setState({ details, failed: details.size === 0 }); }, () => { if (current) setState(old => ({ ...old, failed: true })); });
    return () => { current = false; };
  }, [key, attempt]);
  return { ...state, retry: () => { setState(old => ({ ...old, failed: false })); setAttempt(value => value + 1); } };
}
const lettersOf = detail => ['A', 'B', 'C', 'D'].filter(letter => detail?.answerChoices?.[letter]);

/** A typed answer is sent a moment after typing stops, and when leaving the box. */
export function Typed({ id, value, onAnswer, disabled, feedback }) {
  const [text, setText] = useState(value ?? ''), timer = useRef(null), last = useRef(value ?? ''), send = useRef(onAnswer);
  send.current = onAnswer;
  const flush = next => { clearTimeout(timer.current); if (next && next !== last.current && !/[-./]$/.test(next)) { last.current = next; send.current(next); } };
  const typed = useRef(text); typed.current = text;
  useEffect(() => () => flush(typed.current), []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div onBlur={() => flush(text)}><SprMathInput id={id} value={text} disabled={disabled} feedback={feedback} placeholder="Enter your answer" onChange={next => { setText(next); clearTimeout(timer.current); timer.current = setTimeout(() => flush(next), 700); }} /></div>;
}

export default function RoomQuestion({ detail, failed, onRetry, answer, onAnswer, disabled, revealed, correct, picks, name }) {
  if (!detail) return failed ? <EmptyState title="This question did not load" actions={<Button onClick={onRetry}>Try again</Button>}>Check your connection.</EmptyState>
    : <div className="room-question" role="status"><span className="ps-sr">Loading question</span>{[100, 94, 97, 60].map(width => <Skeleton key={width} width={`${width}%`} />)}</div>;
  const letters = lettersOf(detail), right = resolveMcqCorrectLetter(detail), chosen = String(answer ?? '').toUpperCase(), passage = detail.passageText || detail.passageImage;
  const count = letter => { const number = picks?.[letter]; return number ? `${number} ${number === 1 ? 'person' : 'people'} chose this` : undefined; };
  return <div className="room-question" data-split={passage ? '' : undefined}>
    {passage && <div className="room-question__passage" >{detail.passageImage && <img src={detail.passageImage} alt="Figure for this question" />}{detail.passageText && <Html className="ps-html--reading" html={sanitizeQuestionHtml(detail.passageText)} />}</div>}
    <div className="room-question__main">
      {detail.questionText && <div><Html className="ps-html--reading" html={sanitizeQuestionHtml(detail.questionText)} /></div>}
      {letters.length ? <fieldset className="q-choices"><legend className="ps-sr">Answer choices</legend>{letters.map(letter => <div key={letter} className="room-choice"><Choice letter={letter} html={String(detail.answerChoices[letter])} name={name} chosen={chosen === letter} correct={revealed && letter === right} outcome={revealed && chosen === letter && letter !== right ? 'incorrect' : undefined}
        note={revealed ? [letter === right ? (chosen === letter ? 'Your answer, correct' : 'Correct answer') : chosen === letter ? 'Your answer' : null, count(letter)].filter(Boolean).join('. ') || undefined : undefined} disabled={disabled} onSelect={() => onAnswer(letter)} /></div>)}</fieldset>
        : revealed ? <dl className="q-response"><div><dt>Your answer</dt><dd data-state={answer ? correct ? 'correct' : 'incorrect' : undefined}>{answer || 'None'}</dd></div><div><dt>Correct answer</dt><dd data-state="correct">{String(detail.correctAnswer ?? 'Unavailable')}</dd></div></dl>
          : <div><Typed key={name} id={name} value={answer} onAnswer={onAnswer} disabled={disabled} /></div>}
      {revealed && (detail.explanation || detail.explanationImage || detail.explanationVideoUrl) && <section className="q-preview__explanation"><h3 className="ps-h3">Explanation</h3>{detail.explanation && <Html html={sanitizeQuestionHtml(detail.explanation)} />}{detail.explanationImage && <img src={detail.explanationImage} alt="Explanation figure" />}<VideoExplanationControl explanationVideoUrl={detail.explanationVideoUrl} /></section>}
    </div></div>;
}
