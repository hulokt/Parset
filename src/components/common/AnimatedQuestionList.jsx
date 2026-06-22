// Question Bank list rows — selection, hover preview, and status chips.
import { useRef, useState, useEffect } from 'react';
import { formatRelativeTime, stripHtmlTags } from '../../lib/utils';
import { getSatQuestionId } from '../../lib/catalog/satQuestionId';
import '../../styles/AnimatedList.css';

/** Question Bank row chip — Medium reads as MED so the badge stays one line. */
function questionBankDifficultyLabel(difficulty) {
  if (difficulty === 'Medium') return 'MED';
  return difficulty ?? '';
}

const canHoverList = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const QuestionListItem = ({ children, index, onMouseEnter, onClick }) => {
  return (
    <div
      data-index={index}
      onMouseEnter={onMouseEnter}
      onClick={onClick}
      className="cursor-pointer"
    >
      {children}
    </div>
  );
};

const AnimatedQuestionList = ({
  questions = [],
  selectedQuestions = [],
  onQuestionToggle,
  getQuestionStatus,
  isQuestionFlagged,
  showGradients = true,
  enableArrowNavigation = true,
  className = '',
  displayScrollbar = true,
  onCopyId = null,
  /** When set, replaces the default created/updated relative time (Question Bank selector only). */
  getListTimestampLine = null,
  /** Fetch + show full question detail on demand (Question Bank preview). */
  onPreview = null,
  /** When false, hides Catalog / Wrong Log source badge (catalog-only Question Bank). */
  showSourceBadge = false,
}) => {
  const listRef = useRef(null);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [keyboardNav, setKeyboardNav] = useState(false);
  const [topGradientOpacity, setTopGradientOpacity] = useState(0);
  const [bottomGradientOpacity, setBottomGradientOpacity] = useState(1);
  const [visibleCount, setVisibleCount] = useState(10); // Start with 10 questions on mobile
  const [isMobile, setIsMobile] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date()); // For updating relative time

  // Check if we're on mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Reset visible count when questions change
  useEffect(() => {
    setVisibleCount(10);
  }, [questions]);

  // Update current time every minute for relative timestamp updates
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // Update every minute (60,000 ms)

    return () => clearInterval(interval);
  }, []);

  const handleScroll = (e) => {
    const { scrollTop, scrollHeight, clientHeight } = e.target;
    setTopGradientOpacity(Math.min(scrollTop / 50, 1));
    const bottomDistance = scrollHeight - (scrollTop + clientHeight);
    setBottomGradientOpacity(
      scrollHeight <= clientHeight ? 0 : Math.min(bottomDistance / 50, 1)
    );
  };

  const loadMoreQuestions = () => {
    setVisibleCount(prev => Math.min(prev + 10, questions.length));
  };

  const showAllQuestions = () => {
    setVisibleCount(questions.length);
  };

  // Get questions to display based on mobile/desktop and visible count
  const questionsToShow = isMobile ? questions.slice(0, visibleCount) : questions;
  const hasMoreQuestions = isMobile && visibleCount < questions.length;
  


  useEffect(() => {
    if (!enableArrowNavigation) return;
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) {
        e.preventDefault();
        setKeyboardNav(true);
        setSelectedIndex((prev) => Math.min(prev + 1, questions.length - 1));
      } else if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) {
        e.preventDefault();
        setKeyboardNav(true);
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        if (selectedIndex >= 0 && selectedIndex < questions.length) {
          e.preventDefault();
          if (onQuestionToggle) {
            onQuestionToggle(questions[selectedIndex].id);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [questions, selectedIndex, onQuestionToggle, enableArrowNavigation]);

  useEffect(() => {
    if (!keyboardNav || selectedIndex < 0 || !listRef.current) return;
    const container = listRef.current;
    const selectedItem = container.querySelector(`[data-index="${selectedIndex}"]`);
    if (selectedItem) {
      const extraMargin = 50;
      const containerScrollTop = container.scrollTop;
      const containerHeight = container.clientHeight;
      const itemTop = selectedItem.offsetTop;
      const itemBottom = itemTop + selectedItem.offsetHeight;
      if (itemTop < containerScrollTop + extraMargin) {
        container.scrollTo({ top: itemTop - extraMargin, behavior: 'smooth' });
      } else if (itemBottom > containerScrollTop + containerHeight - extraMargin) {
        container.scrollTo({
          top: itemBottom - containerHeight + extraMargin,
          behavior: 'smooth',
        });
      }
    }
    setKeyboardNav(false);
  }, [selectedIndex, keyboardNav]);

  const renderQuestion = (question, index) => {
    void currentTime; // re-render on interval so relative timestamps stay fresh
    // Validate question data with consistent logic
    const hasBaseData = question && question.id && question.section;
    const isMathQuestion = question?.section === 'Math';
    const hasValidData = hasBaseData && (
      isMathQuestion ? true : (question.domain && question.questionType)
    );


    
    const isSelected = selectedQuestions.includes(question.id);
    const status = getQuestionStatus ? getQuestionStatus(question.id) : null;
    const flagged = isQuestionFlagged ? isQuestionFlagged(question.id) : false;

    // Skip rendering if question has missing required data
    if (!hasValidData) {
      return null;
    }
    
    return (
      <QuestionListItem
        key={`${question.id}-${index}`}
        index={index}
        onMouseEnter={() => {
          if (canHoverList()) setSelectedIndex(index);
        }}
        onClick={(e) => {
          if (e.target.type === 'checkbox') return;
          if (e.target.closest('.q-row-preview-btn')) return;
          onQuestionToggle && onQuestionToggle(question.id);
        }}
      >
        <div
          className="q-row group"
          data-selected={isSelected ? 'true' : 'false'}
          data-hover={selectedIndex === index ? 'true' : 'false'}
          style={{
            padding: '12px 14px',
            border: '1px solid var(--line)',
            borderLeft: isSelected ? '3px solid var(--accent)' : '1px solid var(--line)',
            paddingLeft: isSelected ? 12 : 14,
            background: isSelected
              ? '#fafafa'
              : selectedIndex === index
              ? '#f5f5f5'
              : 'var(--paper)',
            color: 'var(--ink)',
            cursor: 'pointer',
            transition: 'background 140ms ease, border-color 140ms ease',
          }}
        >
          {/* Row top: checkbox · number · section · [flag] | difficulty */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={(e) => {
                  e.stopPropagation();
                  onQuestionToggle && onQuestionToggle(question.id);
                }}
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: 14, height: 14, flexShrink: 0, cursor: 'pointer',
                  accentColor: 'var(--accent)',
                }}
              />
              {/* Number badge */}
              <span
                style={{
                  fontSize: 10.5,
                  fontFamily: 'var(--font-display)',
                  fontWeight: 400,
                  width: 22, height: 18,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--surface-header)',
                  border: '1px solid var(--line)',
                  color: 'var(--muted)',
                  flexShrink: 0,
                  lineHeight: 1,
                  letterSpacing: 0,
                }}
              >
                {index + 1}
              </span>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: 'var(--ink)',
                  letterSpacing: '0.01em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {question.section}
              </span>
              {flagged && (
                <span style={{ color: 'var(--accent)', fontSize: 11, flexShrink: 0 }}>●</span>
              )}
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              {onCopyId && (
                <button
                  type="button"
                  onClick={(e) => onCopyId(question, e)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Copy ID (SAT question ID if available, otherwise catalog ID)"
                  style={{
                    padding: 4, background: 'transparent', border: 0,
                    color: 'var(--muted)', cursor: 'pointer',
                  }}
                >
                  <svg style={{ width: 12, height: 12 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
              )}
              <div className="q-row-meta">
                {onPreview && (
                  <button
                    type="button"
                    className="tl-preview-eye q-row-preview-btn"
                    aria-label="Preview question"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPreview(question);
                    }}
                  >
                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.75}
                        d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                      />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </button>
                )}
                <span
                  className={`app-badge ${
                    question.difficulty === 'Easy'
                      ? 'app-badge-easy'
                      : question.difficulty === 'Medium'
                      ? 'app-badge-medium'
                      : 'app-badge-hard'
                  }`}
                >
                  {questionBankDifficultyLabel(question.difficulty)}
                </span>
              </div>
            </div>
          </div>

          {/* Row body */}
          <div style={{ marginTop: 6, paddingLeft: 38 }}>
            <p
              style={{
                fontSize: 12.5,
                color: 'var(--ink-soft)',
                lineHeight: 1.5,
                marginBottom: 6,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {(() => {
                const preview = (question.previewText && String(question.previewText).trim()) || '';
                if (preview) {
                  const words = preview.trim().split(/\s+/).slice(0, 18);
                  return `${words.join(' ')}${preview.split(/\s+/).length > 18 ? '…' : ''}`;
                }
                const passagePlain = stripHtmlTags(question.passageText || '');
                const qPlain = stripHtmlTags(question.questionText || '');
                const plain = passagePlain.trim() ? passagePlain : qPlain;
                if (!plain.trim()) {
                  return (
                    <span style={{ color: 'var(--muted)', fontStyle: 'italic' }}>
                      {question.isPreviewOnly ? 'Open for full question' : 'No passage text'}
                    </span>
                  );
                }
                const words = plain.trim().split(/\s+/).slice(0, 12);
                return `${words.join(' ')}${plain.split(/\s+/).length > 12 ? '…' : ''}`;
              })()}
            </p>

            {/* Metadata row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-0 flex-wrap">
                {getSatQuestionId(question) && (
                  <span
                    style={{ fontSize: 10, color: 'var(--muted)', fontFamily: 'ui-monospace, monospace', letterSpacing: '0.02em' }}
                    title="SAT question ID"
                  >
                    SAT ID: {getSatQuestionId(question)}
                  </span>
                )}
                {getSatQuestionId(question) && question.questionType ? (
                  <span style={{ color: 'var(--muted-soft)' }}>·</span>
                ) : null}
                <span style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.01em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {question.questionType}
                </span>
                {showSourceBadge && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '1px 7px',
                      fontSize: 9.5,
                      fontWeight: 600,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      color: question.origin === 'catalog' ? 'var(--accent)' : 'var(--muted)',
                      background: 'var(--surface-header)',
                      border: '1px solid',
                      borderColor: 'var(--line)',
                      flexShrink: 0,
                    }}
                  >
                    {question.origin === 'catalog' ? 'Catalog' : 'Wrong Log'}
                  </span>
                )}
                {status && (
                  <>
                    <span style={{ color: 'var(--muted-soft)' }}>·</span>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 600,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        color:
                          status === 'correct' ? '#3F5A2A'
                          : status === 'incorrect' ? '#8C2E1E'
                          : status === 'mixed' ? 'var(--accent)'
                          : 'var(--muted)',
                      }}
                    >
                      {status === 'correct' ? 'Correct' : status === 'incorrect' ? 'Wrong' : status === 'mixed' ? 'Mixed' : 'New'}
                    </span>
                  </>
                )}
              </div>
              {(() => {
                const line =
                  typeof getListTimestampLine === 'function'
                    ? getListTimestampLine(question)
                    : formatRelativeTime(question.createdAt || question.lastUpdated);
                if (line == null || String(line).trim() === '') return null;
                return (
                  <span style={{ fontSize: 10.5, color: 'var(--muted-soft)', flexShrink: 0, letterSpacing: '0.04em' }}>
                    {line}
                  </span>
                );
              })()}
            </div>
          </div>
        </div>
              </QuestionListItem>
    );
  };

  return (
    <div className={`relative w-full h-full ${className}`} style={{ background: 'var(--paper)' }}>
      <div
        ref={listRef}
        className={`h-full overflow-y-auto overflow-x-hidden ${!displayScrollbar ? 'scrollbar-hide' : ''}`}
        onScroll={handleScroll}
        style={{
          scrollbarWidth: displayScrollbar ? 'thin' : 'none',
          padding: '4px 0',
        }}
      >
        {questionsToShow.map((question, index) => (
          <div key={`${question.id}-${index}`} style={{ borderTop: index === 0 ? '0' : '1px solid var(--line)' }}>
            {renderQuestion(question, index)}
          </div>
        ))}

        {/* Load More Button for Mobile */}
        {hasMoreQuestions && (
          <div className="flex flex-col gap-2 mt-4 p-4">
            <button
              onClick={loadMoreQuestions}
              className="app-btn-primary"
              style={{ width: '100%' }}
            >
              Load More Questions ({Math.min(10, questions.length - visibleCount)} more)
            </button>
            <button
              onClick={showAllQuestions}
              className="app-btn-secondary"
              style={{ width: '100%' }}
            >
              Show All ({questions.length} total)
            </button>
          </div>
        )}
      </div>
      
      {showGradients && (
        <>
          <div
            className="absolute top-0 left-0 right-0 h-10 pointer-events-none transition-opacity duration-300"
            style={{
              opacity: topGradientOpacity,
              background: 'linear-gradient(to bottom, var(--paper), transparent)',
            }}
          />
          <div
            className="absolute bottom-0 left-0 right-0 h-10 pointer-events-none transition-opacity duration-300"
            style={{
              opacity: bottomGradientOpacity,
              background: 'linear-gradient(to top, var(--paper), transparent)',
            }}
          />
        </>
      )}
    </div>
  );
};

export default AnimatedQuestionList; 