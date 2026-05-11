import React, { useEffect } from 'react';
import { toYoutubeEmbedUrl } from '../../lib/youtubeUrl';

/**
 * Modal with embedded YouTube player (watch URL in → embed URL for iframe only).
 */
const VideoExplanationModal = ({ isOpen, watchUrl, title = 'Video explanation', onClose }) => {
  const embedUrl = watchUrl ? toYoutubeEmbedUrl(watchUrl) : null;

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [isOpen, onClose]);

  if (!isOpen || !embedUrl) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
      style={{ background: 'rgba(22, 18, 14, 0.72)' }}
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="relative w-full max-w-3xl overflow-hidden rounded-2xl shadow-2xl"
        style={{
          background: 'var(--paper, #fffdf8)',
          border: '1px solid rgba(52, 42, 31, 0.14)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between gap-3 px-4 py-3 border-b"
          style={{ borderColor: 'rgba(52, 42, 31, 0.1)' }}
        >
          <h2
            className="text-sm font-semibold m-0 truncate"
            style={{ fontFamily: 'var(--font-ui, system-ui)', color: 'var(--ink, #1c1914)' }}
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium transition-colors"
            style={{ color: 'var(--muted, #6b6458)' }}
            aria-label="Close video"
          >
            Close
          </button>
        </div>
        <div className="aspect-video w-full bg-black">
          <iframe
            title={title}
            src={`${embedUrl}?rel=0`}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  );
};

export default VideoExplanationModal;
