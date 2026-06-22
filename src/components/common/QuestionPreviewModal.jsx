// Thin wrapper around QuestionReviewWorkspaceModal for quick bank previews.
import React from 'react';
import QuestionReviewWorkspaceModal from './QuestionReviewWorkspaceModal';

function sourceLabel(question) {
  return String(question?.origin || '').toLowerCase() === 'catalog' ? 'Catalog' : 'Wrong Log';
}

export default function QuestionPreviewModal({ question, detail, loading, onClose }) {
  const label = sourceLabel(question);
  const metaSuffix = label ? ` · ${label}` : '';

  return (
    <QuestionReviewWorkspaceModal
      context={question}
      detail={detail}
      loading={loading}
      onClose={onClose}
      originalWrong={null}
      title="Review workspace"
      titleId="question-preview-title"
      metaSuffix={metaSuffix}
    />
  );
}
