import React, { memo, useEffect, useState } from 'react';
import { Bookmark, Copy, Eye } from 'lucide-react';
import { computePreviewTextClient } from '../../lib/previewText';
import { sanitizeQuestionHtml } from '../../lib/sanitizeQuestionHtml';

const statuses = {
  'not-attempted': 'Unattempted',
  correct: 'Correct',
  incorrect: 'Incorrect',
  mixed: 'Mixed results',
};
function formatPreview(question) {
  let text = question.previewText || computePreviewTextClient(question.passageText, question.questionText, question.section);
  if (text.includes('&')) {
    const decoder = document.createElement('textarea');
    // Escape literal angle brackets before parsing. The decoded value is rendered as React text.
    for (let pass = 0; pass < 2 && /&(?:#\w+|[a-z]+);/i.test(text); pass += 1) {
      decoder.innerHTML = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const decoded = decoder.value;
      if (decoded === text) break;
      text = decoded;
    }
  }
  return text.replace(/(_{3,})\s+blank\b/g, '$1').trim() || 'Open the question to view its content.';
}

const PreviewStem = memo(function PreviewStem({ question, record, loading }) {
  const [html, visual] = record || [];
  return <div className="bank-stem">
    {html ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(html) }} />
      : visual ? 'Open preview to see the visual.'
        : loading ? 'Loading question preview…'
          : question.section === 'Math' ? 'Open preview to read the full question.' : formatPreview(question)}
  </div>;
});

export default function AnimatedQuestionList({
  questions, selectedQuestions, onQuestionToggle, getQuestionStatus, isQuestionFlagged,
  onCopyId, getListTimestampLine, onPreview, firstIndex,
}) {
  const section = questions[0]?.section;
  const [previewData, setPreviewData] = useState(null);
  useEffect(() => {
    if (!section) return;
    let active = true;
    const load = section === 'Math' ? import('../../data/catalog/studyPreviewsMath.json')
      : import('../../data/catalog/studyPreviewsReadingWriting.json');
    load.then(({ default: records }) => {
      if (active) setPreviewData({ section, records });
    }, () => {
      if (active) setPreviewData({ section, records: {} });
    });
    return () => { active = false; };
  }, [section]);
  const records = previewData?.section === section ? previewData?.records : undefined;
  const selected = new Set(selectedQuestions);
  const toggleRow = (event, id) => {
    if (event.target.closest('button, input, a, label')) return;
    const range = window.getSelection();
    if (range && !range.isCollapsed && event.currentTarget.contains(range.anchorNode)) return;
    onQuestionToggle(id);
  };
  const onRowKeyDown = (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const row = event.currentTarget.closest('li');
    const nextRow = event.key === 'ArrowDown' ? row.nextElementSibling : row.previousElementSibling;
    nextRow?.querySelector('input')?.focus();
  };

  return <div className="bank-records">
    <div className="bank-columns" aria-hidden="true">
      <span>#</span><span>Question</span><span>Difficulty</span><span>Status</span><span>Preview</span>
    </div>
    <ul className="bank-record-list" aria-label="Questions">
      {questions.map((question, index) => {
        const number = firstIndex + index + 1;
        const isSelected = selected.has(question.id);
        const status = getQuestionStatus(question.id);
        const flagged = isQuestionFlagged(question.id);
        const difficulty = question.difficulty === 'Med' ? 'Medium' : question.difficulty;
        const id = question.questionBankItemId || question.question_bank_item_id || question.id;
        const secondary = question.questionType || question.domain;
        const timestamp = getListTimestampLine(question);
        const record = records?.[question.id];

        return <li className="q-row bank-record" data-selected={isSelected} key={question.id} onClick={event => toggleRow(event, question.id)}>
          <div className="bank-index">
            <input type="checkbox" checked={isSelected} onChange={() => onQuestionToggle(question.id)}
              onKeyDown={onRowKeyDown} aria-label={`Select question ${number}`} />
            <span aria-hidden="true">{number}</span>
          </div>
          <div className="bank-question">
            <PreviewStem question={question} record={record} loading={!records} />
            <div className="bank-question-meta">
              {secondary && <span className="bank-question-skill">{secondary}</span>}
              <span className="sr-only">{question.section}</span>
              {record?.[1] && <span className="bank-visual">Includes visual</span>}
              <button type="button" className="bank-copy" title={`Copy question ID ${id}`} aria-label={`Copy question ID ${id}`} onClick={event => onCopyId(question, event)}>
                <span>{id}</span><Copy size={12} aria-hidden="true" />
              </button>
            </div>
          </div>
          <span className="bank-difficulty" data-level={difficulty?.toLowerCase()}>
            {difficulty || '—'}
          </span>
          <span className="bank-status" title={timestamp || undefined} data-status={status}>
            <i aria-hidden="true" />{statuses[status] || 'Unattempted'}
            {flagged && <Bookmark size={13} aria-label="Marked for review" />}
          </span>
          <button type="button" className="study-icon-button bank-preview" aria-label="Preview question" title="Preview question"
            onClick={() => onPreview(question)}><Eye size={18} aria-hidden="true" /></button>
        </li>;
      })}
    </ul>
  </div>;
}
