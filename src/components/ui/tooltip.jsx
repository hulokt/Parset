import React, { useState } from 'react';

/**
 * Compact section info icon — neutral popover (no yellow / dark theme).
 * Pass `title` + `text` for the standard short format, or `content` for custom JSX.
 */
const InfoTooltip = ({ title, text, content, className = '' }) => {
  const [isVisible, setIsVisible] = useState(false);

  const body =
    content ??
    (title || text ? (
      <>
        {title ? <div className="info-tooltip__title">{title}</div> : null}
        {text ? <p className="info-tooltip__text">{text}</p> : null}
      </>
    ) : null);

  return (
    <div className={`info-tooltip-wrap ${className}`.trim()}>
      <button
        type="button"
        className="info-tooltip__trigger"
        aria-label={title ? `About ${title}` : 'More information'}
        onMouseEnter={() => setIsVisible(true)}
        onMouseLeave={() => setIsVisible(false)}
        onFocus={() => setIsVisible(true)}
        onBlur={() => setIsVisible(false)}
      >
        <span aria-hidden="true">i</span>
      </button>

      {isVisible && body ? (
        <div className="info-tooltip__popover" role="tooltip">
          <div className="info-tooltip__arrow" aria-hidden="true" />
          {body}
        </div>
      ) : null}
    </div>
  );
};

export default InfoTooltip;
