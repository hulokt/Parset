import { Check, X } from '../ui/icons';
import { sanitizeQuestionHtml } from '../../lib/sanitizeQuestionHtml';
import './questionView.css';

const withoutPrefix = choice => typeof choice === 'string' ? choice.replace(/^[A-Da-d]\)\s*/, '') : choice;

export const Html = ({ html, className = '' }) => <div className={`ps-html ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;

/** One answer. `outcome` marks a chosen answer as incorrect or ungraded; `correct` marks the right one. */
export function Choice({ letter, html, chosen, correct, outcome, name, onSelect, disabled, note: ownNote }) {
  const state = correct ? 'correct' : chosen && outcome === 'incorrect' ? 'incorrect' : undefined;
  const note = ownNote ?? (correct && chosen ? 'Your answer, correct' : correct ? 'Correct answer' : chosen && outcome ? (outcome === 'ungraded' ? 'Your answer, not graded' : 'Your answer') : null);
  return <label className="q-choice" data-state={state} data-chosen={chosen || undefined} data-disabled={disabled || undefined}>
    <input type="radio" className="ps-sr" name={name} value={letter} checked={chosen} onChange={onSelect} disabled={disabled} />
    <span className="q-choice__letter">{state === 'correct' ? <Check aria-hidden="true" /> : state === 'incorrect' ? <X aria-hidden="true" /> : letter}</span>
    <span className="q-choice__copy"><Html html={sanitizeQuestionHtml(withoutPrefix(html), { allowLinks: false })} />{note && <small className={outcome === 'ungraded' ? undefined : 'ps-sr'}>{note}</small>}</span>
  </label>;
}
