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
        className="sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        className={`relative inline-flex h-7 w-[52px] shrink-0 overflow-hidden rounded-full border border-[var(--line)] transition-colors duration-200 ${
          checked
            ? 'border-[color-mix(in_srgb,var(--accent)_40%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_15%,var(--paper))]'
            : 'bg-[var(--paper)]'
        }`}
        aria-hidden
      >
        <span
          className={`absolute top-1/2 h-[22px] w-[22px] -translate-y-1/2 rounded-full border border-[var(--line)] shadow-sm transition-[left,background-color] duration-200 ease-out ${
            checked
              ? 'left-[calc(100%-24px)] bg-[var(--accent)]'
              : 'left-[2px] bg-[var(--section-subtle)]'
          }`}
        />
      </span>
    </label>
  );
}
