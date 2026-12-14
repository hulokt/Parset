import React from 'react';

/**
 * Studenti editorial loader.
 *
 * Visually a thin ink ring with three small dots tracing it — minimal,
 * monochrome, no blue. We intentionally keep the existing file name and
 * exported props (size, text, className) so every existing call-site
 * (`<NewtonsCradle size="lg" text="Loading..." />`) keeps working without
 * a refactor.
 *
 * @param {string} size - 'sm' | 'md' | 'lg' (default: 'md')
 * @param {string} text - Optional loading text shown below the spinner
 * @param {string} className - Extra classes for the wrapper
 */
const NewtonsCradle = ({ size = 'md', text, className = '' }) => {
  const sizeClass =
    size === 'lg' ? 'studenti-loader--lg' :
    size === 'sm' ? 'studenti-loader--sm' : '';

  return (
    <div
      className={`flex flex-col items-center justify-center ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className={`studenti-loader ${sizeClass}`} aria-hidden="true">
        <span className="studenti-loader__ring" />
        <span className="studenti-loader__dot studenti-loader__dot--a" />
        <span className="studenti-loader__dot studenti-loader__dot--b" />
        <span className="studenti-loader__dot studenti-loader__dot--c" />
      </div>
      {text && (
        <p
          className="studenti-loader__label"
          style={{ marginTop: 14 }}
        >
          {text}
        </p>
      )}
    </div>
  );
};

export default NewtonsCradle;
