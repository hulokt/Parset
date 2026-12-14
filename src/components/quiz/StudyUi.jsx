import React, { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { sanitizeQuestionHtml } from '../../lib/sanitizeQuestionHtml';

export function StudyHeader({ title, description, actions }) {
  return <header className="study-header">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {actions && <div className="study-header-actions">{actions}</div>}
  </header>;
}

export function StudyDialogHeader({ titleId, title, description, onClose, busy, initialFocus, icon: Icon }) {
  return <header className="study-dialog-heading">
    {Icon && <Icon className="study-dialog-title-icon" size={21} aria-hidden="true" />}
    <div><h2 id={titleId} tabIndex={initialFocus ? -1 : undefined} data-initial-focus={initialFocus || undefined}>{title}</h2>{description && <p>{description}</p>}</div>
    <button type="button" className="study-icon-button" disabled={busy} onClick={onClose} aria-label="Close"><X size={19} /></button>
  </header>;
}

export function StudyRadioRow({ name, checked, onChange, title, description, disabled, icon: Icon }) {
  return <label className="study-radio-row" data-icon={Icon ? '' : undefined}>
    <input type="radio" name={name} checked={checked} onChange={onChange} disabled={disabled} />
    {Icon && <Icon size={21} className="study-radio-icon" aria-hidden="true" />}
    <span className="study-radio-copy"><strong>{title}</strong>{description && <span>{description}</span>}</span>
  </label>;
}

export function AnswerOption({ letter, content, selected, className = '', disabled, onSelect, feedback, groupName }) {
  const state = className.includes('correct-answer') && !className.includes('incorrect-answer') ? 'correct'
    : className.includes('incorrect-answer') ? 'incorrect' : undefined;
  const body = <>
    <span className="option-letter">{letter}</span>
    <span className="study-answer-copy">
      <span className="quiz-content-text" dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(content) }} />
      {feedback && <span className="study-answer-feedback">{feedback}</span>}
    </span>
  </>;
  const classes = `question-option study-answer ${className}`;
  if (groupName) return <label className={classes} data-feedback={state}>
    <input type="radio" className="sr-only" name={groupName} value={letter} checked={selected} onChange={onSelect} />
    {body}
  </label>;
  return <button className={classes} data-feedback={state} type="button" aria-pressed={selected} disabled={disabled} onClick={onSelect}>
    {body}
  </button>;
}

export function StudyDialog({ titleId, onClose, busy, className = '', children }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog.showModal();
    dialog.querySelector('[data-initial-focus]')?.focus({ preventScroll: true });
    return () => {
      if (dialog.open) dialog.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return <dialog ref={ref} aria-labelledby={titleId} className={`study-surface study-dialog ${className}`}
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={(event) => {
      if (event.defaultPrevented) return;
      if (busy || event.target !== event.currentTarget) return;
      const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onClose();
    }}>
    {children}
  </dialog>;
}
