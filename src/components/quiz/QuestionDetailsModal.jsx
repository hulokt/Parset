// Metadata popup for a catalog or logged question (section, domain, difficulty).
import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { getSatQuestionId } from '../../lib/catalog/satQuestionId';

const DETAIL_ROWS = [
  { key: 'section', label: 'Section' },
  { key: 'domain', label: 'Domain' },
  { key: 'questionType', label: 'Question type' },
  { key: 'difficulty', label: 'Difficulty' },
  { key: 'itemType', label: 'Format' },
];

function formatValue(value) {
  if (value == null || value === '') return '—';
  const text = String(value).trim();
  if (!text) return '—';
  if (text === 'mcq') return 'Multiple choice';
  if (text === 'spr') return 'Student-produced response';
  return text;
}

export default function QuestionDetailsModal({ question, onClose }) {
  useEffect(() => {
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
  }, [onClose]);

  if (!question) return null;

  const satId = getSatQuestionId(question);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4"
      style={{ background: 'rgba(22, 18, 14, 0.55)' }}
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
      role="dialog"
      aria-modal="true"
      aria-label="Question details"
    >
      <div
        className="w-full max-w-sm"
        style={{
          background: 'var(--paper)',
          border: '1px solid var(--line)',
          boxShadow: '0 8px 32px rgba(17, 17, 17, 0.12)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between gap-3 px-4 py-3"
          style={{ borderBottom: '1px solid var(--line)' }}
        >
          <h2
            className="m-0 text-sm font-medium"
            style={{ fontFamily: 'var(--font-ui)', color: 'var(--ink)' }}
          >
            Question details
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="app-btn-ghost"
            style={{ padding: 4, minWidth: 32, minHeight: 32 }}
            aria-label="Close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <dl className="m-0 px-4 py-3">
          {satId ? (
            <div className="flex gap-3 py-2" style={{ borderBottom: '1px solid var(--line-soft)' }}>
              <dt className="shrink-0 w-28 text-[11px] uppercase tracking-wide" style={{ color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}>
                SAT ID
              </dt>
              <dd className="m-0 text-[13px] font-mono" style={{ color: 'var(--ink)', fontFamily: 'ui-monospace, monospace' }}>
                {satId}
              </dd>
            </div>
          ) : null}
          {DETAIL_ROWS.map(({ key, label }) => (
            <div
              key={key}
              className="flex gap-3 py-2"
              style={{ borderBottom: '1px solid var(--line-soft)' }}
            >
              <dt className="shrink-0 w-28 text-[11px] uppercase tracking-wide" style={{ color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}>
                {label}
              </dt>
              <dd className="m-0 text-[13px]" style={{ color: 'var(--ink-soft)', fontFamily: 'var(--font-ui)' }}>
                {formatValue(question[key])}
              </dd>
            </div>
          ))}
          {question.isBluebook != null ? (
            <div className="flex gap-3 py-2">
              <dt className="shrink-0 w-28 text-[11px] uppercase tracking-wide" style={{ color: 'var(--muted)', fontFamily: 'var(--font-ui)' }}>
                Bluebook
              </dt>
              <dd className="m-0 text-[13px]" style={{ color: 'var(--ink-soft)', fontFamily: 'var(--font-ui)' }}>
                {question.isBluebook ? 'Yes' : 'No'}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </div>
  );
}
