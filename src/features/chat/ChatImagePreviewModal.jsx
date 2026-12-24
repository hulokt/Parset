// Full-screen picture, rendered on document.body so no pane can clip it.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from '../../components/ui/icons';

export default function ChatImagePreviewModal({ open, src, name = 'Image', onClose }) {
  const [failed, setFailed] = useState(false);
  const close = useRef(null), latestClose = useRef(onClose);
  latestClose.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    setFailed(false);
    const opener = document.activeElement;
    close.current?.focus();
    const onKey = event => {
      if (event.key === 'Escape') { event.stopPropagation(); latestClose.current(); }
      if (event.key === 'Tab') { event.preventDefault(); close.current?.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('keydown', onKey, true); opener?.focus?.({ preventScroll: true }); };
  }, [open]);
  if (!open) return null;
  return createPortal(<div className="chat-lightbox" role="dialog" aria-modal="true" aria-label={name} onClick={onClose}>
    <button ref={close} type="button" aria-label="Close"><X aria-hidden="true" /></button>
    {failed || !src ? <p>This picture could not load.</p> : <img src={src} alt={name} onClick={event => event.stopPropagation()} onError={() => setFailed(true)} />}
  </div>, document.body);
}
