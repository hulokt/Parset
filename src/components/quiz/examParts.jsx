// The pieces of the test screen that the quiz page and study rooms both use, so the two always look and behave the same.
import { Bookmark, Undo2 } from '../ui/icons';

export const EXAM_CONTENT_CSS = `
        /* HTML content styling for passages, questions, and explanations */
        .quiz-content-text ul {
          list-style-type: disc;
          margin-left: 1.5rem;
          margin-top: 0.5rem;
          margin-bottom: 0.5rem;
        }
        .quiz-content-text ol {
          list-style-type: decimal;
          margin-left: 1.5rem;
          margin-top: 0.5rem;
          margin-bottom: 0.5rem;
        }
        .quiz-content-text li {
          margin-bottom: 0.25rem;
        }
        .quiz-content-text p {
          margin-bottom: 0.5rem;
        }
        .question-option .quiz-content-text p {
          margin-bottom: 0;
        }
        .quiz-content-text strong {
          font-weight: 600;
        }
        .quiz-content-text em {
          font-style: italic;
        }
        .quiz-content-text u {
          text-decoration: underline;
        }
        .quiz-content-text table {
          border-collapse: collapse;
          width: auto;
          max-width: 100%;
          margin: 0.75rem auto;
          display: table;
        }
        .quiz-content-text th,
        .quiz-content-text td {
          border: 1px solid var(--ps-line-strong);
          padding: 3px 8px;
          vertical-align: middle;
        }
        .quiz-content-text th {
          font-weight: normal;
        }
        .quiz-content-text table strong,
        .quiz-content-text table b {
          font-weight: 600;
        }
        .quiz-content-text figure.table {
          display: block;
          overflow-x: auto;
          max-width: 100%;
        }
        .quiz-passage-hl-yellow { background-color: rgba(254, 240, 138, 0.9); color: inherit; }
        .quiz-passage-hl-pink { background-color: rgba(252, 231, 243, 0.95); color: inherit; }
        .quiz-passage-hl-blue { background-color: rgba(219, 234, 254, 0.95); color: inherit; }
        .quiz-passage-text mark { padding: 0 1px; border-radius: 2px; }
        .quiz-passage-annotate-active .quiz-passage-text { cursor: text; user-select: text; }
        .quiz-split-divider {
          flex-shrink: 0;
          width: 6px;
          cursor: col-resize;
          background: var(--line);
          transition: background 0.15s;
          position: relative;
          z-index: 2;
          touch-action: none;
        }
        .quiz-split-divider:hover,
        .quiz-split-divider.quiz-split-divider--active {
          background: var(--muted-soft);
        }
        .quiz-split-divider::after {
          content: '';
          position: absolute;
          top: 0;
          bottom: 0;
          left: -5px;
          right: -5px;
        }
        .quiz-annotate-popover {
          position: absolute;
          top: calc(100% + 8px);
          right: 0;
          z-index: 80;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 10px;
          border-radius: 14px;
          background: var(--paper);
          border: 1px solid var(--line);
          box-shadow: 0 10px 28px rgba(11, 11, 10, 0.14);
          white-space: nowrap;
        }
        .quiz-annotate-popover::before {
          content: '';
          position: absolute;
          top: -5px;
          right: 20px;
          width: 10px;
          height: 10px;
          background: var(--paper);
          border-left: 1px solid var(--line);
          border-top: 1px solid var(--line);
          transform: rotate(45deg);
        }
        .quiz-annotate-popover__swatch {
          width: 20px;
          height: 20px;
          border-radius: 999px;
          border: 2px solid var(--line);
          cursor: pointer;
          padding: 0;
        }
        .quiz-annotate-popover__swatch[aria-pressed="true"] {
          border-color: var(--ink);
        }
`;

const QUIZ_PASSAGE_SPLIT_KEY = 'satlog:quizPassageSplitPercent';
export const HIGHLIGHT_CLASS = {
  yellow: 'quiz-passage-hl-yellow',
  pink: 'quiz-passage-hl-pink',
  blue: 'quiz-passage-hl-blue',
};

export function readStoredPassageSplitPercent() {
  try {
    const v = Number(localStorage.getItem(QUIZ_PASSAGE_SPLIT_KEY));
    if (Number.isFinite(v) && v >= 22 && v <= 78) return v;
  } catch {
    /* ignore */
  }
  return 50;
}

export function clampPassageSplit(percent, width) {
  const min = Math.min(50, Math.max(22, (240 / width) * 100));
  return Math.min(100 - min, Math.max(min, percent));
}

export function savePassageSplit(percent) {
  try {
    localStorage.setItem(QUIZ_PASSAGE_SPLIT_KEY, String(Math.round(percent)));
  } catch {
    /* The current layout still works when browser storage is unavailable. */
  }
}

function wrapRangeWithHighlight(range, className) {
  const mark = document.createElement('mark');
  mark.className = className;
  try {
    range.surroundContents(mark);
  } catch {
    const fragment = range.extractContents();
    mark.appendChild(fragment);
    range.insertNode(mark);
  }
}

export function applyHighlightInRoot(root, className) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return false;
  wrapRangeWithHighlight(range, className);
  sel.removeAllRanges();
  return true;
}

export const AnnotatePopover = ({ popoverRef, color: chosen, onColor, onClear }) => (
  <div ref={popoverRef} className="quiz-annotate-popover" role="toolbar" aria-label="Highlight colors">
    {(['yellow', 'pink', 'blue']).map((color) => (
      <button
        key={color}
        type="button"
        aria-label={`${color} highlight`}
        aria-pressed={chosen === color}
        onClick={() => onColor(color)}
        className="quiz-annotate-popover__swatch"
        style={{
          background:
            color === 'yellow'
              ? 'rgba(254, 240, 138, 0.95)'
              : color === 'pink'
                ? 'rgba(252, 231, 243, 0.95)'
                : 'rgba(219, 234, 254, 0.95)',
        }}
      />
    ))}
    <button
      type="button"
      onClick={onClear}
      className="app-btn-ghost text-[11px]"
      style={{ padding: '2px 8px', minHeight: 24 }}
    >
      Clear
    </button>
  </div>
);

export const EliminateButton = ({ letter, eliminated, disabled, onToggle }) => (
  <button type="button" className="exam-eliminate" aria-pressed={eliminated} disabled={disabled}
    aria-label={eliminated ? `Restore option ${letter}` : `Eliminate option ${letter}`}
    title={eliminated ? "Restore answer choice" : "Eliminate answer choice"}
    onClick={onToggle}>
    {eliminated ? <Undo2 size={17} aria-hidden="true" /> : <span aria-hidden="true">{letter}</span>}
  </button>
);

export const QuestionToolbar = ({ number, flagged, onFlag, canEliminate, eliminating, onEliminating }) => (
  <div
    className="quiz-question-toolbar flex items-stretch w-full flex-shrink-0"
    style={{ borderBottom: '1px solid var(--line)', minHeight: 30 }}
  >
    <span
      className="quiz-question-toolbar__number text-[11px] sm:text-xs font-semibold px-2.5 py-1 flex items-center justify-center"
      style={{
        background: 'var(--ink)',
        color: 'var(--paper)',
        letterSpacing: '0.08em',
        fontFamily: 'var(--font-display), Georgia, serif',
        minWidth: '2rem',
      }}
    >
      {number}
    </span>
    <div
      className="quiz-question-toolbar__actions flex flex-1 items-center justify-between gap-2 pl-2 pr-2 py-0.5"
      style={{ background: 'var(--paper-warm)' }}
    >
      <button
        type="button"
        onClick={onFlag}
        aria-pressed={flagged}
        className="quiz-question-toolbar__chip text-[11px] sm:text-xs flex items-center transition-colors duration-300 rounded-full px-2 py-0.5"
        style={{
          color: flagged ? 'var(--accent)' : 'var(--ink-soft)',
          background: 'transparent',
        }}
      >
        <Bookmark size={15} fill={flagged ? "currentColor" : "none"} aria-hidden="true" />
        <span>Mark for Review</span>
      </button>
      {canEliminate && <button type="button" className="exam-elimination-toggle" aria-pressed={eliminating}
        aria-label="Eliminate answers" title="Eliminate answers" onClick={onEliminating}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
          <path d="m9 15 3-7 3 7m-5-2h4M3 17 21 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>}
    </div>
  </div>
);

export const QuestionLegend = () => <div className="study-question-legend" aria-label="Question status legend">
  <span data-kind="current">Current</span><span data-kind="answered">Answered</span>
  <span data-kind="unanswered">Unanswered</span>
  <span><Bookmark size={13} className="study-quiz-bookmark" fill="currentColor" aria-hidden="true" /> Marked for review</span>
</div>;

export const moveQuestionGridFocus = (event) => {
  const grid = event.currentTarget;
  const items = Array.from(grid.querySelectorAll("button"));
  const index = items.indexOf(event.target);
  if (index < 0) return;
  const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
  const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
  const offset = offsets[event.key];
  if (offset === undefined) return;
  event.preventDefault();
  items[index + offset]?.focus();
};

export const cleanAnswerChoice = (choice) => {
  if (!choice || typeof choice !== 'string') return choice;
  
  // Remove common letter prefixes like "A)", "b)", "c)", "d)" from the beginning of choices
  const cleaned = choice.replace(/^[A-Da-d]\)\s*/, '');
  return cleaned;
};
