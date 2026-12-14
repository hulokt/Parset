import React, { useCallback, useRef, useState } from 'react';
import VideoExplanationModal from './VideoExplanationModal';
import { toYoutubeWatchUrl } from '../../lib/youtubeUrl';

/**
 * Button + modal for SAT / catalog video explanations (stored watch URL).
 */
export default function VideoExplanationControl({
  explanationVideoUrl,
  /** When false, show disabled styling + message instead of hiding */
  showNoVideoMessage = false,
  enabled = true,
  className = '',
  buttonClassName = '',
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  const raw = explanationVideoUrl ?? '';
  const watchUrl = toYoutubeWatchUrl(raw);

  if (!watchUrl) {
    if (!showNoVideoMessage) return null;
    return (
      <div className={className}>
        <button
          type="button"
          disabled
          className={`opacity-60 cursor-not-allowed rounded-xl border px-3 py-2 text-xs font-semibold ${buttonClassName}`}
          style={{
            borderColor: 'var(--line)',
            color: 'var(--muted)',
            background: 'var(--surface-header)',
            fontFamily: 'var(--font-ui, system-ui)',
          }}
        >
          No video explanation available yet
        </button>
      </div>
    );
  }

  return (
    <div className={className}>
      <button
        ref={trigger}
        type="button"
        disabled={!enabled}
        onClick={() => enabled && setOpen(true)}
        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${buttonClassName} ${!enabled ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-95'}`}
        style={{
          borderColor: 'var(--line)',
          color: 'var(--ink-soft)',
          background: 'var(--surface-header)',
          fontFamily: 'var(--font-ui, system-ui)',
        }}
      >
        Video explanation
      </button>
      <VideoExplanationModal isOpen={open} watchUrl={watchUrl} onClose={close} trigger={trigger} />
    </div>
  );
}
