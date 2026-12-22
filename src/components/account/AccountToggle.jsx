import React from 'react';

/**
 * Compact switch — knob stays inside the track (no overflow).
 */
export function AccountToggle({ checked, onChange, disabled, id, label }) {
  const inputId = id || React.useId();
  return (
    <label
      htmlFor={inputId}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-2 ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
    >
      {label ? <span className="sr-only">{label}</span> : null}
      <input
        id={inputId}
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        className={`relative inline-flex h-7 w-[48px] shrink-0 rounded-full transition-colors duration-200 ${checked ? 'bg-[var(--ps-brand-fill)]' : 'bg-[var(--ps-blank)]'}`}
        aria-hidden
      >
        <span
          className={`absolute top-1/2 h-[22px] w-[22px] -translate-y-1/2 rounded-full bg-white shadow-sm transition-[left] duration-200 ease-out ${checked ? 'left-[23px]' : 'left-[3px]'}`}
        />
      </span>
    </label>
  );
}
