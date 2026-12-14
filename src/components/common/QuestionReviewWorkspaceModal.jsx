// Shared review UI for Review Mistakes and Question Bank preview.
import React, { useEffect, useState } from 'react';
import { sanitizeQuestionHtml } from '../../lib/sanitizeQuestionHtml';
import VideoExplanationControl from './VideoExplanationControl';
import NewtonsCradle from '../ui/NewtonsCradle';
import { getSatQuestionId } from '../../lib/catalog/satQuestionId';

import { resolveMcqCorrectLetter } from '../../lib/quiz/mcqAnswerMapping';
import { StudyDialog } from '../quiz/StudyUi';

export function getCorrectLetter(question) {
  return resolveMcqCorrectLetter(question) || null;
}

export default function QuestionReviewWorkspaceModal({
  context,
  detail,
  loading,
  onClose,
  originalWrong: originalWrongProp,
  title = 'Review workspace',
  titleId = 'question-review-title',
  metaSuffix = '',
  drawer = false,
  headerAction,
  onRetry,
}) {
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [checkedAnswer, setCheckedAnswer] = useState(null);

  useEffect(() => {
    setSelectedAnswer(null);
    setRevealed(false);
    setCheckedAnswer(null);
  }, [context?.id]);

  if (!context) return null;

  const q = detail || {};
  const choices = q.answerChoices || {};
  const isSpr = String(q.itemType ?? '').toLowerCase() === 'spr' || Object.keys(choices).length === 0;
  const originalWrong =
    originalWrongProp === null ? null : (originalWrongProp ?? context.userAnswer ?? null);
  const correctLetter =
    getCorrectLetter(q) ??
    getCorrectLetter({ correctAnswer: context.correctAnswer, answerChoices: choices });
  const videoUrl = q.explanationVideoUrl ?? context.explanationVideoUrl ?? null;
  const showResults = revealed || checkedAnswer != null;

  const handleCheck = () => {
    if (!selectedAnswer) return;
    setCheckedAnswer(selectedAnswer);
    setRevealed(true);
  };

  const handleReveal = () => {
    setRevealed(true);
  };

  const choiceStyle = (letter) => {
    const base = {
      padding: '11px 13px',
      border: '1px solid var(--line)',
      background: 'var(--paper)',
      borderRadius: 8,
      cursor: showResults ? 'default' : 'pointer',
      textAlign: 'left',
      width: '100%',
      transition: 'border-color 140ms ease, background 140ms ease',
    };
    if (!showResults) {
      if (selectedAnswer === letter) {
        return {
          ...base,
          borderColor: 'var(--accent)',
          background: 'color-mix(in srgb, var(--accent) 6%, var(--paper))',
        };
      }
      return base;
    }
    const isCorrect = letter === correctLetter;
    const isOriginal = originalWrong != null && letter === originalWrong;
    const isNewPick =
      letter === checkedAnswer && (originalWrong == null || checkedAnswer !== originalWrong);
    if (isCorrect) {
      return { ...base, borderColor: 'rgba(34, 197, 94, 0.45)', background: 'rgba(34, 197, 94, 0.08)' };
    }
    if (isOriginal) {
      return { ...base, borderColor: 'rgba(239, 68, 68, 0.45)', background: 'rgba(239, 68, 68, 0.08)' };
    }
    if (isNewPick) {
      return {
        ...base,
        borderColor: 'color-mix(in srgb, var(--accent) 50%, var(--line))',
        background: 'color-mix(in srgb, var(--accent) 5%, var(--paper))',
      };
    }
    return { ...base, opacity: 0.72 };
  };

  const satId = getSatQuestionId(q) ?? getSatQuestionId(context);
  const metaParts = [context.section, context.domain].filter(Boolean);
  if (satId) metaParts.push(`SAT ID: ${satId}`);
  if (context.questionType) metaParts.push(context.questionType);
  const metaLine = metaParts.join(' · ');
  const metaDisplay = metaSuffix ? `${metaLine}${metaSuffix}` : metaLine;

  return (
    <StudyDialog titleId={titleId} onClose={onClose} className={`study-preview${drawer ? ' study-preview-drawer' : ''}`}>
      <div className="study-preview-frame">
        <div className="study-preview-header flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId}>
              {title}
            </h2>
            {metaDisplay && (
              <span
                className="block mt-1"
                style={{ fontSize: 13, color: 'var(--muted-soft)', lineHeight: 1.45 }}
              >
                {metaDisplay}
              </span>
            )}
          </div>
          <button type="button" className="app-btn-ghost shrink-0" style={{ height: 32, padding: '0 12px' }} onClick={onClose}>
            Close
          </button>
        </div>

        {headerAction && <div className="study-preview-actions">{headerAction}</div>}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 min-h-0 space-y-4">
          {loading ? (
            <div className="flex justify-center py-10">
              <NewtonsCradle size="md" text="Loading question…" />
            </div>
          ) : drawer && !detail ? (
            <div className="bank-empty" role="status">
              <h2>Question unavailable</h2>
              <p>The question details could not load.</p>
              <button type="button" className="app-btn-secondary" onClick={onRetry}>Try again</button>
            </div>
          ) : (
            <>
              {q.passageText && (
                <div>
                  <span className="app-label app-label--tight">Passage</span>
                  <div
                    className="app-body qh-html-content catalog-question-html mt-1"
                    style={{ fontSize: 13.5, lineHeight: 1.65, color: 'var(--ink-soft)' }}
                    dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(q.passageText) }}
                  />
                </div>
              )}

              {q.passageImage && (
                <img src={q.passageImage} alt="Passage illustration" className="max-w-full border border-[color:var(--line)]" />
              )}

              {q.questionText && (
                <div>
                  <span className="app-label app-label--tight">Question</span>
                  <div
                    className="app-body qh-html-content catalog-question-html mt-1"
                    style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--ink)' }}
                    dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(q.questionText) }}
                  />
                </div>
              )}

              {!isSpr ? (
              <div>
                <span className="app-label app-label--tight">Answer choices</span>
                <div className="mt-2 space-y-2">
                  {['A', 'B', 'C', 'D'].map((letter) => {
                    const text = choices[letter];
                    if (!text) return null;
                    return (
                      <button
                        key={letter}
                        type="button"
                        disabled={showResults}
                        aria-pressed={selectedAnswer === letter}
                        onClick={() => !showResults && setSelectedAnswer(letter)}
                        style={{
                          ...choiceStyle(letter),
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, flex: 1, minWidth: 0 }}>
                          <span style={{ fontWeight: 600, flexShrink: 0, lineHeight: 1.5 }}>{letter}.</span>
                          <span
                            className="qh-html-content catalog-question-html qrw-choice-html"
                            style={{ flex: 1, minWidth: 0, lineHeight: 1.5 }}
                            dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(String(text)) }}
                          />
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, flexShrink: 0 }}>
                        {showResults && originalWrong != null && letter === originalWrong && (
                          <span className="app-eyebrow" style={{ color: '#b91c1c' }}>
                            Original miss
                          </span>
                        )}
                        {showResults && letter === correctLetter && (
                          <span className="app-eyebrow" style={{ color: '#15803d' }}>
                            Correct
                          </span>
                        )}
                        {showResults &&
                          checkedAnswer === letter &&
                          (originalWrong == null || letter !== originalWrong) && (
                            <span className="app-eyebrow" style={{ color: 'var(--accent)' }}>
                              {originalWrong != null ? 'Your retry' : 'Your pick'}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              ) : (
                <div>
                  <span className="app-label app-label--tight">Student-produced response</span>
                  <p className="app-body mt-1" style={{ fontSize: 13.5, color: 'var(--ink-soft)' }}>
                    Enter your answer in the quiz view.{showResults && <> Correct answer: {correctLetter || q.correctAnswer || '—'}</>}
                  </p>
                  {!showResults && <button type="button" className="app-btn-secondary mt-2" onClick={handleReveal}>Reveal answer</button>}
                </div>
              )}

              {!showResults && !isSpr && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className="app-btn-primary"
                    style={{ height: 36, padding: '0 16px', fontSize: 13 }}
                    disabled={!selectedAnswer}
                    onClick={handleCheck}
                  >
                    Check answer
                  </button>
                  <button
                    type="button"
                    className="app-btn-secondary"
                    style={{ height: 36, padding: '0 16px', fontSize: 13 }}
                    onClick={handleReveal}
                  >
                    Reveal answer
                  </button>
                </div>
              )}

              {showResults && (
                <div
                  className="space-y-3 pt-1"
                  style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}
                >
                  <div
                    className={`grid grid-cols-1 gap-2 text-sm ${originalWrong != null ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
                  >
                    {originalWrong != null && (
                      <div style={{ padding: '10px 12px', background: 'var(--surface-header)', border: '1px solid var(--line)' }}>
                        <span className="app-eyebrow block mb-1">Original miss</span>
                        <span style={{ color: 'var(--ink)' }}>{originalWrong || '—'}</span>
                      </div>
                    )}
                    <div style={{ padding: '10px 12px', background: 'var(--surface-header)', border: '1px solid var(--line)' }}>
                      <span className="app-eyebrow block mb-1">{originalWrong != null ? 'Retry pick' : 'Your pick'}</span>
                      <span style={{ color: 'var(--ink)' }}>{checkedAnswer || selectedAnswer || '—'}</span>
                    </div>
                    <div style={{ padding: '10px 12px', background: 'var(--surface-header)', border: '1px solid var(--line)' }}>
                      <span className="app-eyebrow block mb-1">Correct</span>
                      <span style={{ color: 'var(--ink)' }}>{correctLetter || '—'}</span>
                    </div>
                  </div>

                  {q.explanation && (
                    <div>
                      <span className="app-label app-label--tight">Explanation</span>
                      <div
                        className="qh-html-content catalog-question-html app-body mt-1"
                        style={{ fontSize: 13.5, lineHeight: 1.65, color: 'var(--ink-soft)' }}
                        dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(q.explanation) }}
                      />
                    </div>
                  )}

                  {q.explanationImage && (
                    <img
                      src={q.explanationImage}
                      alt="Explanation illustration"
                      className="max-w-full border border-[color:var(--line)]"
                    />
                  )}

                  {videoUrl && (
                    <div>
                      <span className="app-label app-label--tight">Video explanation</span>
                      <VideoExplanationControl explanationVideoUrl={videoUrl} className="mt-2" />
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </StudyDialog>
  );
}
