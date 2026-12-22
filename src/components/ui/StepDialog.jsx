import { useEffect, useRef } from 'react';
import { cn } from '../../lib/utils';
import { Button } from './controls';
import { ArrowLeft, ArrowRight, Check } from './icons';
import { Dialog } from './overlays';
import './stepDialog.css';

/**
 * A dialog with a tinted side panel. With `steps` it walks through them one at a time;
 * without, it is a single screen in the same frame.
 */
export default function StepDialog({ title, steps, step = 0, onStep, aside, children, onClose, busy, action, onAction, actionDisabled, nextDisabled, note, width = 860, className }) {
  const last = !steps || step === steps.length - 1, body = useRef(null), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } body.current?.querySelector('h3')?.focus({ preventScroll: true }); body.current?.scrollTo({ top: 0 }); }, [step]);
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }} title={title} hideTitle width={width} className={cn('step-dialog', className)}>
    <div className="step-dialog__frame">
      <aside className="step-dialog__side"><p className="step-dialog__title" aria-hidden="true">{title}</p>
        {steps && <ol className="step-list" aria-label="Steps">{steps.map((item, index) => <li key={item.name} data-state={index < step ? 'done' : index === step ? 'now' : undefined} aria-current={index === step ? 'step' : undefined}>
          <button type="button" disabled={index >= step} onClick={() => onStep(index)}><i>{index < step ? <Check aria-hidden="true" /> : index + 1}</i><span><strong>{item.name}</strong>{index < step && item.choice && <small>{item.choice}</small>}</span></button></li>)}</ol>}
        {aside && <div className="step-dialog__aside">{aside}</div>}</aside>
      <div className="step-dialog__main"><div className="step-dialog__body" ref={body} key={step}>{children}</div>
        <footer className="step-dialog__foot">{note && <span role="status">{note}</span>}
          {steps && step > 0 ? <Button size="lg" icon={ArrowLeft} disabled={busy} onClick={() => onStep(step - 1)}>Back</Button> : <Button size="lg" disabled={busy} onClick={onClose}>Cancel</Button>}
          {last ? <Button size="lg" variant="primary" busy={busy} disabled={actionDisabled} onClick={onAction}>{action}</Button> : <Button size="lg" variant="primary" disabled={nextDisabled} onClick={() => onStep(step + 1)}>Continue<ArrowRight aria-hidden="true" /></Button>}</footer></div>
    </div>
  </Dialog>;
}

export const StepHeading = ({ children, description }) => <header className="step-heading"><h3 tabIndex={-1}>{children}</h3>{description && <p>{description}</p>}</header>;

/** Large picture choices. */
export function OptionTiles({ label, name, value, onChange, options, columns }) {
  return <fieldset className="option-tiles" style={columns ? { '--tiles': columns } : undefined}><legend className="ps-sr">{label}</legend>{options.map(option => <label key={option.value} data-value={option.value}>
    <input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} disabled={option.disabled} />
    <span className="option-tiles__art" aria-hidden="true">{option.art}</span><span className="option-tiles__copy"><strong>{option.label}</strong><small>{option.description}</small></span><i className="option-tiles__mark" aria-hidden="true"><Check /></i></label>)}</fieldset>;
}
