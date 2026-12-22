import React, { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import { Check, X } from '../ui/icons';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { sanitizeQuestionHtml } from '../../lib/sanitizeQuestionHtml';

const DialogClose = createContext(null);

export function StudyHeader({ title, description, actions }) {
  return <header className="study-header">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {actions && <div className="study-header-actions">{actions}</div>}
  </header>;
}

export function StudyDialogHeader({ titleId, title, description, onClose, busy, initialFocus }) {
  const close = useContext(DialogClose) ?? onClose;
  return <header className="study-dialog-heading">
    <div><h2 id={titleId} tabIndex={initialFocus ? -1 : undefined} data-initial-focus={initialFocus || undefined}>{title}</h2>{description && <p>{description}</p>}</div>
    <button type="button" className="study-icon-button" disabled={busy} onClick={close} aria-label="Close"><X size={19} /></button>
  </header>;
}

export function StudyRadioRow({ name, checked, onChange, title, description, disabled }) {
  return <label className="study-radio-row">
    <input type="radio" name={name} checked={checked} onChange={onChange} disabled={disabled} />
    <span className="study-radio-copy"><strong>{title}</strong>{description && <span>{description}</span>}</span>
  </label>;
}

export function StudyConfiguration({ titleId, title, description, step, stepKey, workflow, actions, busy, onClose, children }) {
  const headingRef = useRef(null);
  const contentRef = useRef(null);
  const previousStep = useRef(stepKey);
  const reduceMotion = useReducedMotion();
  const direction = stepKey < previousStep.current ? -1 : 1;
  useLayoutEffect(() => {
    if (previousStep.current === stepKey) return;
    previousStep.current = stepKey;
    contentRef.current?.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [stepKey]);

  return <StudyDialog titleId={titleId} busy={busy} onClose={onClose} className="study-configuration" data-workflow={workflow}>
    {close => <>
    <button type="button" className="study-icon-button study-configuration-close" disabled={busy} onClick={close} aria-label="Close setup"><X size={20} aria-hidden="true" /></button>
    <div className="study-configuration-body" ref={contentRef}>
      <header className="study-configuration-intro">
        <p>{step}</p>
        <h2 id={titleId} ref={headingRef} tabIndex={-1} data-initial-focus>{title}</h2>
        <p>{description}</p>
      </header>
      <AnimatePresence initial={false} mode="wait" custom={direction}>
        <motion.div className="study-configuration-options" key={stepKey} custom={direction}
          variants={{
            enter: sign => ({ opacity: 0, x: reduceMotion ? 0 : sign * 12 }),
            current: { opacity: 1, x: 0 },
            exit: sign => ({ opacity: 0, x: reduceMotion ? 0 : sign * -8 }),
          }} initial="enter" animate="current" exit="exit" transition={{ duration: reduceMotion ? 0 : .15 }}>
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
    <footer className="study-configuration-footer">{actions(close)}</footer>
    </>}
  </StudyDialog>;
}

export function AnswerOption({ letter, content, selected, className = '', disabled, onSelect, feedback, groupName }) {
  const state = className.includes('correct-answer') && !className.includes('incorrect-answer') ? 'correct'
    : className.includes('incorrect-answer') ? 'incorrect' : undefined;
  const body = <>
    <span className="option-letter">{state === 'correct' ? <Check aria-hidden="true" /> : state === 'incorrect' ? <X aria-hidden="true" /> : letter}</span>
    <span className="study-answer-copy">
      <span className="quiz-content-text answer-rich-text" dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(content, { allowLinks: false }) }} />
      {feedback && <span className="sr-only">{feedback}</span>}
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

export function StudyDialog({ titleId, onClose, busy, className = '', children, ...attributes }) {
  const ref = useRef(null);
  const dismissTimer = useRef(null);
  const [closing, setClosing] = useState(false);

  useLayoutEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog.showModal();
    dialog.querySelector('[data-initial-focus]')?.focus({ preventScroll: true });
    return () => {
      clearTimeout(dismissTimer.current);
      if (dialog.open) dialog.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  const requestClose = () => {
    if (busy || dismissTimer.current != null) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      onClose();
      return;
    }
    setClosing(true);
    dismissTimer.current = setTimeout(onClose, 150);
  };

  return <dialog {...attributes} ref={ref} aria-labelledby={titleId} className={`study-surface study-dialog ${className}`}
    data-closing={closing || undefined} onCancel={event => { event.preventDefault(); requestClose(); }}
    onClickCapture={event => {
      if (closing) {
        event.preventDefault();
        event.stopPropagation();
      }
    }}
    onClick={(event) => {
      if (event.defaultPrevented) return;
      if (event.target !== event.currentTarget) return;
      const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) requestClose();
    }}>
    <DialogClose.Provider value={requestClose}>{typeof children === 'function' ? children(requestClose) : children}</DialogClose.Provider>
  </dialog>;
}
