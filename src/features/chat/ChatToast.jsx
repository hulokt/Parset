import React from 'react';

export default function ChatToast({ toast }) {
  if (!toast?.text) return null;
  return (
    <div
      className={`chat-toast chat-toast-${toast.type === 'error' ? 'error' : 'success'}`}
      role="status"
      aria-live="polite"
    >
      {toast.text}
    </div>
  );
}
