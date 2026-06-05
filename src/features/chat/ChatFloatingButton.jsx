import React from 'react';
import { MessageCircle } from 'lucide-react';
import './chat.css';

export default function ChatFloatingButton({ onClick, unreadTotal, hidden }) {
  if (hidden) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="chat-root chat-fab"
      aria-label="Open chat"
    >
      <MessageCircle className="w-5 h-5" strokeWidth={1.5} />
      {unreadTotal > 0 && (
        <span className="chat-fab-badge">{unreadTotal > 99 ? '99+' : unreadTotal}</span>
      )}
    </button>
  );
}
