import { useEffect, useRef } from 'react';
import { Checkbox, IconButton } from '../ui/controls';
import { ChevronLeft, ChevronRight, Copy, Eye } from '../ui/icons';
import QuestionStem, { useStudyPreviews } from './QuestionStem';
import './questionTable.css';

const range = (page, size, shown, total) => `Showing ${((page - 1) * size + 1).toLocaleString()}–${((page - 1) * size + shown).toLocaleString()} of ${total.toLocaleString()}`;

/**
 * Questions in one contained card that scrolls inside itself. A click anywhere on a row
 * selects it; the eye opens the question. `columns` sit between difficulty and the eye.
 */
export default function QuestionTable({ label, questions, selected, onToggle, onTogglePage, onPreview, onCopyId, columns, toolbar, page, pages, pageSize, total, onPage }) {
  const recordOf = useStudyPreviews(questions.map(question => question.section));
  const chosen = new Set(selected), onThisPage = questions.filter(question => chosen.has(question.id)).length;
  const scroller = useRef(null);
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [page, total]);
  const pick = (event, id) => {
    if (event.target.closest('button, a, input, label') || String(getSelection() || '').trim()) return;
    onToggle(id);
  };
  const step = event => {
    const down = event.key === 'ArrowDown';
    if (!down && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const row = event.currentTarget.closest('li');
    (down ? row.nextElementSibling : row.previousElementSibling)?.querySelector('input')?.focus();
  };
  return <section className="q-table" aria-label={label} style={{ '--q-cols': `52px minmax(0, 1fr) 92px ${columns.map(column => column.width).join(' ')} 44px` }}>
    <div className="q-table__bar" role="group" aria-label="Selected questions">{toolbar}</div>
    <div className="q-table__scroll" ref={scroller} tabIndex={-1}>
      <div className="q-table__head"><Checkbox hideLabel label="Select every question on this page" checked={onThisPage > 0 && onThisPage === questions.length} indeterminate={onThisPage > 0 && onThisPage < questions.length} onChange={() => onTogglePage(onThisPage < questions.length)} />
        <span>Question</span><span>Difficulty</span>{columns.map(column => <span key={column.head}>{column.head}</span>)}<span className="q-table__eye">Preview</span></div>
      <ul aria-label="Questions">{questions.map((question, index) => {
        const id = question.questionBankItemId || question.question_bank_item_id || question.id, difficulty = question.difficulty === 'Med' ? 'Medium' : question.difficulty, on = chosen.has(question.id);
        return <li key={question.id} className="q-row" data-selected={on || undefined} onClick={event => pick(event, question.id)}>
          <span className="q-row__pick"><Checkbox hideLabel label={`Select question ${id}`} checked={on} onChange={() => onToggle(question.id)} onKeyDown={step} /><span aria-hidden="true">{(page - 1) * pageSize + index + 1}</span></span>
          <div className="q-row__copy"><QuestionStem question={question} record={question.origin === 'user' ? undefined : recordOf(question)} />
            <p><span>{question.questionType || question.domain || question.section}</span>{onCopyId && <span className="q-row__id"><code>{id}</code><button type="button" aria-label={`Copy question ID ${id}`} title="Copy ID" onClick={event => onCopyId(question, event)}><Copy aria-hidden="true" /></button></span>}</p></div>
          {difficulty ? <span className="difficulty" data-level={difficulty}>{difficulty}</span> : <span className="q-row__none">Not set</span>}
          {columns.map(column => <div key={column.head} className="q-row__cell" data-label={column.head}>{column.cell(question)}</div>)}
          <IconButton className="q-row__eye" icon={Eye} label={`Preview question ${id}`} title="Preview" onClick={() => onPreview(question)} />
        </li>;
      })}</ul>
    </div>
    <nav className="q-table__foot" aria-label="Question pages"><span>{range(page, pageSize, questions.length, total)}</span>
      <div><IconButton bordered icon={ChevronLeft} label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} /><span aria-current="page">{page} of {pages}</span><IconButton bordered icon={ChevronRight} label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} /></div></nav>
  </section>;
}
