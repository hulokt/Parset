// "+" menu in the chat inbox for contacts, search, and new groups.
import React, { useEffect, useRef, useState } from 'react';

export default function ChatInboxAddMenu({
  onOpenContacts,
  onFindPeople,
  onCreateGroup,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const pick = (fn) => {
    setOpen(false);
    fn?.();
  };

  return (
    <div className="chat-inbox-add" ref={rootRef}>
      <button
        type="button"
        className="chat-inbox-add__btn"
        aria-label="New message or group"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden>
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="chat-inbox-add__menu" role="menu">
          <button type="button" role="menuitem" onClick={() => pick(onOpenContacts)}>
            Messages from contacts
          </button>
          <button type="button" role="menuitem" onClick={() => pick(onFindPeople)}>
            Find people
          </button>
          <button type="button" role="menuitem" onClick={() => pick(onCreateGroup)}>
            Create a group
          </button>
        </div>
      )}
    </div>
  );
}
