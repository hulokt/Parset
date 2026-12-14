import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Full-screen image preview rendered on document.body (avoids chat panel overflow).
 */
export default function ChatImagePreviewModal({ open, src, onClose, loading = false, error = false }) {
  const openedAtRef = useRef(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (open) {
      openedAtRef.current = Date.now();
      setFailed(false);
    }
  }, [open, src]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleBackdrop = () => {
    if (Date.now() - openedAtRef.current < 280) return;
    onClose();
  };

  return createPortal(
    <div
      className="chat-attachment-modal chat-attachment-modal-portal"
      onClick={handleBackdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
    >
      {error ? (
        <p className="chat-attachment-modal-error">Could not load image.</p>
      ) : loading || !src ? (
        <p className="chat-attachment-modal-error">Loading image…</p>
      ) : failed ? (
        <p className="chat-attachment-modal-error">Could not load image preview.</p>
      ) : (
        <img
          src={src}
          alt=""
          className="chat-attachment-modal-img"
          onClick={(e) => e.stopPropagation()}
          onError={() => setFailed(true)}
        />
      )}
    </div>,
    document.body,
  );
}
