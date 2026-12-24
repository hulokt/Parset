import { forwardRef, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, LoaderCircle, Minus, Plus, Search, X } from './publicIcons';
import { clsx as cn } from 'clsx';

export const Button = forwardRef(function Button({ variant = 'secondary', size, busy = false, icon: Icon, as: Tag = 'button', className, children, disabled, ...props }, ref) {
  return <Tag ref={ref} {...(Tag === 'button' ? { type: 'button', disabled: disabled || busy } : {})} aria-busy={busy || undefined}
    className={cn('ps-btn', `ps-btn--${variant}`, size && `ps-btn--${size}`, className)} {...props}>
    {busy ? <LoaderCircle className="ps-spin" aria-hidden="true" /> : Icon && <Icon aria-hidden="true" />}{children}
  </Tag>;
});

export const IconButton = forwardRef(function IconButton({ label, icon: Icon, bordered, className, ...props }, ref) {
  return <button ref={ref} type="button" aria-label={label} className={cn('ps-icon-btn', bordered && 'ps-icon-btn--bordered', className)} {...props}><Icon aria-hidden="true" /></button>;
});

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn('ps-input', className)} {...props} />;
});

export const Textarea = forwardRef(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn('ps-input', className)} {...props} />;
});

export function Field({ label, hint, error, children, className }) {
  return <label className={cn('ps-field', className)}>{label}{children}
    {hint && <span className="ps-field__hint">{hint}</span>}{error && <span className="ps-field__error" role="alert">{error}</span>}
  </label>;
}

export function SearchInput({ label = 'Search', className, ...props }) {
  return <span className={cn('ps-search', className)}><Search aria-hidden="true" /><Input type="search" aria-label={label} placeholder={label} {...props} /></span>;
}

export function Checkbox({ label, hideLabel, indeterminate = false, className, ...props }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate; }, [indeterminate]);
  return <label className={cn('ps-check', className)}><input ref={ref} type="checkbox" aria-label={hideLabel ? label : undefined} {...props} />{!hideLabel && label}</label>;
}

/** Radio-group semantics: arrow keys move the choice, one tab stop. */
export function SegmentedControl({ label, options, value, onChange, size, className }) {
  const move = event => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = options.findIndex(option => option.value === value);
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    event.currentTarget.children[next]?.focus();
  };
  const selected = options.some(option => option.value === value);
  return <div role="radiogroup" aria-label={label} className={cn('ps-seg', size && `ps-seg--${size}`, className)} onKeyDown={move}>
    {options.map((option, index) => <button key={option.value} type="button" role="radio" title={option.title} aria-checked={option.value === value}
      tabIndex={option.value === value || (!selected && index === 0) ? 0 : -1} onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>;
}

export function Tabs({ label, tabs, value, onChange, className }) {
  const move = event => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (tabs.findIndex(tab => tab.value === value) + step + tabs.length) % tabs.length;
    onChange(tabs[next].value);
    event.currentTarget.children[next]?.focus();
  };
  return <div role="tablist" aria-label={label} className={cn('ps-tabs', className)} onKeyDown={move}>
    {tabs.map(tab => <button key={tab.value} type="button" role="tab" className="ps-tab" aria-selected={tab.value === value} tabIndex={tab.value === value ? 0 : -1}
      onClick={() => onChange(tab.value)}>{tab.label}{tab.count != null && <span>{tab.count}</span>}</button>)}
  </div>;
}

export function Chip({ children, onRemove, label }) {
  return <button type="button" className="ps-chip" onClick={onRemove} aria-label={label || `Remove filter: ${children}`}>{children}<X aria-hidden="true" /></button>;
}

export function ProgressBar({ value, max = 100, label, color, className }) {
  const width = max > 0 ? Math.min(100, Math.max(0, 100 * value / max)) : 0;
  return <span role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className={cn('ps-progress', className)}
    style={color ? { '--ps-bar': color } : undefined}><span style={{ width: `${width}%` }} /></span>;
}

export function Collapse({ open, id, children }) {
  return <div className="ps-collapse" id={id} data-open={open}><div>{children}</div></div>;
}

export function Disclosure({ title, defaultOpen = false, children, className }) {
  const [open, setOpen] = useState(defaultOpen);
  const [mounted, setMounted] = useState(defaultOpen);
  const id = useId();
  return <section className={cn('ps-disclosure', className)}>
    <button type="button" className="ps-disclosure__trigger" aria-expanded={open} aria-controls={id} onClick={() => { setMounted(true); setOpen(!open); }}>{title}<ChevronDown className="ps-chevron" aria-hidden="true" /></button>
    <Collapse open={open} id={id}>{mounted && children}</Collapse>
  </section>;
}

export function EmptyState({ title, children, actions, className }) {
  return <div className={cn('ps-empty', className)}><h3 className="ps-h3">{title}</h3>{children && <p className="ps-body">{children}</p>}{actions && <div className="ps-empty__actions">{actions}</div>}</div>;
}

export function Skeleton({ width = '100%', height = 16, radius, className }) {
  return <span aria-hidden="true" className={cn('ps-skel', className)} style={{ width, height, borderRadius: radius }} />;
}

/** Two or three choices that each need a line of explanation. */
export function RadioCards({ label, options, value, onChange, disabled }) {
  const name = useId();
  return <fieldset className="ps-cards" disabled={disabled}><legend>{label}</legend><div>{options.map(option => <label key={option.value}>
    <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} /><span><strong>{option.label}</strong>{option.description && <small>{option.description}</small>}</span></label>)}</div></fieldset>;
}

export function Stepper({ label, value, onChange, min = 1, max = 50, step = 1 }) {
  return <div className="ps-stepper" role="group" aria-label={label}>
    <button type="button" aria-label={`Fewer, ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}><Minus aria-hidden="true" /></button>
    <output aria-live="polite">{value}</output>
    <button type="button" aria-label={`More, ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}><Plus aria-hidden="true" /></button></div>;
}
