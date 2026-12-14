// Review missed official questions and self-logged mistakes; start a quiz from selections.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { routes } from '../app/routes';
import {
  SAT_SECTIONS,
  getDomainOptions,
  getQuestionTypeOptions,
  getQuestionTypeOptionsByDomain,
} from '../lib/constants/satDomains';
import { useReviewMistakes } from '../hooks/useReviewMistakes';
import { filterPreviewsByLocalNeedle } from '../lib/previewText';
import { formatRelativeTime } from '../lib/utils';
import {
  fetchCatalogQuestionDetail,
  fetchUserQuestionDetail,
  hydrateQuestionImagesForQuestion,
  hydrateFullQuestionsInOrderForQuiz,
} from '../lib/questionDetailFetch';
import QuestionReviewWorkspaceModal from '../components/common/QuestionReviewWorkspaceModal';
import NewtonsCradle from '../components/ui/NewtonsCradle';

function uniqueSorted(values) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b)));
}

function sourceLabelForMistake(mistake) {
  if (mistake.mistakeKind === 'logged' || mistake.status === 'Logged') return 'Logged mistake';
  if (mistake.origin === 'catalog') return 'Question Bank';
  return 'Practice miss';
}

function MetaPill({ children, tone = 'neutral' }) {
  const colors = {
    neutral: { color: 'var(--muted-soft)', bg: 'var(--surface-header)' },
    easy: { color: '#15803d', bg: 'rgba(34, 197, 94, 0.08)' },
    medium: { color: 'var(--ink-soft)', bg: 'var(--surface-header)' },
    hard: { color: '#b45309', bg: 'rgba(245, 158, 11, 0.08)' },
    wrong: { color: '#b91c1c', bg: 'rgba(239, 68, 68, 0.06)' },
    review: { color: 'var(--muted)', bg: 'var(--surface-header)' },
  };
  const style = colors[tone] || colors.neutral;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 58,
        padding: '2px 7px',
        fontSize: 9.5,
        fontWeight: 600,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        fontFamily: 'var(--font-ui)',
        color: style.color,
        background: style.bg,
        border: '1px solid var(--line)',
        flexShrink: 0,
      }}
    >
      {children}
    </span>
  );
}

function difficultyTone(difficulty) {
  if (difficulty === 'Easy') return 'easy';
  if (difficulty === 'Hard') return 'hard';
  return 'medium';
}

function MistakeCard({
  mistake,
  index,
  selected,
  onToggleSelect,
  onPreview,
  previewLine,
}) {
  const rel = formatRelativeTime(mistake.lastWrongAt);
  const sourceLabel = sourceLabelForMistake(mistake);
  const difficultyTextColor =
    mistake.difficulty === 'Easy'
      ? '#3F5A2A'
      : mistake.difficulty === 'Hard'
        ? '#8C2E1E'
        : 'var(--accent)';
  const statusTextColor =
    mistake.status === 'Wrong'
      ? 'rgba(185, 28, 28, 0.65)'
      : mistake.status === 'Correct'
        ? 'rgba(21, 128, 61, 0.75)'
        : mistake.status === 'Mixed'
          ? 'color-mix(in srgb, var(--accent) 45%, var(--ink-soft))'
          : 'color-mix(in srgb, var(--accent) 35%, var(--ink-soft))';

  return (
    <article
      className="mistake-card group"
      style={{
        display: 'grid',
        gridTemplateColumns: 'auto 1fr auto',
        gap: '10px 12px',
        alignItems: 'flex-start',
        padding: '11px 14px',
        border: selected ? '1px solid color-mix(in srgb, var(--accent) 45%, var(--line))' : '1px solid var(--line)',
        background: selected ? 'color-mix(in srgb, var(--accent) 3.5%, var(--paper))' : 'var(--paper)',
        cursor: 'pointer',
        transition: 'border-color 140ms ease, background 140ms ease',
      }}
      onClick={() => onToggleSelect(mistake.id)}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={(e) => {
          e.stopPropagation();
          onToggleSelect(mistake.id);
        }}
        onClick={(e) => e.stopPropagation()}
        style={{ width: 15, height: 15, accentColor: 'var(--accent)' }}
        aria-label={`Select mistake ${index + 1}`}
      />

      <div className="min-w-0">
        {/* Top line: number + section */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 6 }}>
          <span
            style={{
              width: 26,
              height: 26,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--surface-header)',
              border: '1px solid var(--line)',
              fontFamily: 'var(--font-display)',
              fontWeight: 600,
              fontSize: 12,
              color: 'var(--ink)',
              flexShrink: 0,
            }}
            aria-hidden="true"
          >
            {index + 1}
          </span>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: 'var(--muted)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {mistake.section}
          </span>
        </div>

        {/* Main line: passage/question preview */}
        <p style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--ink)', margin: '0 0 6px' }}>
          {previewLine(mistake)}
        </p>

        {/* Bottom line: info in requested order */}
        <div className="flex flex-wrap gap-x-2.5 gap-y-0.5" style={{ fontSize: 11, color: 'var(--muted-soft)' }}>
          <span style={{ color: difficultyTextColor, fontWeight: 600, opacity: 0.85 }}>{mistake.difficulty || 'Medium'}</span>
          <span style={{ color: statusTextColor, fontWeight: 600, opacity: 0.78 }}>{mistake.status}</span>
          {mistake.domain && <span>{mistake.domain}</span>}
          {mistake.questionType && <span>{mistake.questionType}</span>}
          <span>{sourceLabel}</span>
          {rel && <span>Missed {rel}</span>}
        </div>
      </div>

      <button
        type="button"
        className="tl-preview-eye shrink-0 self-center"
        aria-label="Preview question"
        onClick={(e) => {
          e.stopPropagation();
          onPreview(mistake);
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
    </article>
  );
}

const PAGE_SIZE = 10;

const ReviewMistakesPage = ({ onStartQuiz }) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('catalog');
  const { catalogMisses, loggedMistakes, loggedCount, loading, error, refreshData } = useReviewMistakes({
    loadLoggedMistakes: activeTab === 'logged',
  });
  const [filters, setFilters] = useState({
    section: 'All',
    domain: 'All',
    questionType: 'All',
    difficulty: 'All',
  });
  const [quickChip, setQuickChip] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [isStartingReview, setIsStartingReview] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewDetail, setReviewDetail] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [listPage, setListPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const displayLoggedCount = loggedCount ?? loggedMistakes?.length ?? 0;
  const catalogCount = catalogMisses?.length ?? 0;

  const mistakesList = useMemo(() => {
    const rows = activeTab === 'logged' ? loggedMistakes : catalogMisses;
    return Array.isArray(rows) ? rows : [];
  }, [activeTab, loggedMistakes, catalogMisses]);

  const tabHelperText =
    activeTab === 'logged'
      ? 'Mistakes you added yourself. Practice here stays separate from official analytics.'
      : 'Official practice questions you missed and still need to review.';

  const hasActiveFilters =
    quickChip !== 'all' ||
    Boolean(searchQuery.trim()) ||
    filters.section !== 'All' ||
    filters.domain !== 'All' ||
    filters.questionType !== 'All' ||
    filters.difficulty !== 'All';

  const clearAllFilters = () => {
    setQuickChip('all');
    setSearchQuery('');
    setFilters({ section: 'All', domain: 'All', questionType: 'All', difficulty: 'All' });
  };
  const sections = useMemo(() => ['All', SAT_SECTIONS.READING_WRITING, SAT_SECTIONS.MATH], []);

  // Match Question Bank style: Section=All shows full domain/type catalogs.
  const domains = useMemo(() => {
    if (filters.section === 'All') {
      const all = [
        ...getDomainOptions(SAT_SECTIONS.READING_WRITING),
        ...getDomainOptions(SAT_SECTIONS.MATH),
      ];
      return ['All', ...uniqueSorted(all)];
    }
    return ['All', ...getDomainOptions(filters.section)];
  }, [filters.section]);

  const questionTypes = useMemo(() => {
    if (filters.section === 'All') {
      if (filters.domain !== 'All') {
        const byDomain = [
          ...getQuestionTypeOptionsByDomain(SAT_SECTIONS.READING_WRITING, filters.domain),
          ...getQuestionTypeOptionsByDomain(SAT_SECTIONS.MATH, filters.domain),
        ];
        return ['All', ...uniqueSorted(byDomain)];
      }
      const all = [
        ...getQuestionTypeOptions(SAT_SECTIONS.READING_WRITING),
        ...getQuestionTypeOptions(SAT_SECTIONS.MATH),
      ];
      return ['All', ...uniqueSorted(all)];
    }

    if (filters.domain !== 'All') {
      return ['All', ...getQuestionTypeOptionsByDomain(filters.section, filters.domain)];
    }
    return ['All', ...getQuestionTypeOptions(filters.section)];
  }, [filters.section, filters.domain]);

  const applyFiltersExcept = useCallback(
    (rows, skipKey) => {
      let result = [...rows];

      if (quickChip === 'hard') {
        result = result.filter((m) => m.difficulty === 'Hard');
      } else if (quickChip === 'recent') {
        const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
        result = result.filter((m) => new Date(m.lastWrongAt).getTime() >= cutoff);
      }

      if (searchQuery.trim()) {
        result = filterPreviewsByLocalNeedle(result, searchQuery);
      }

      if (skipKey !== 'section' && filters.section !== 'All') {
        result = result.filter((m) => m.section === filters.section);
      }
      if (skipKey !== 'domain' && filters.domain !== 'All') {
        result = result.filter((m) => m.domain === filters.domain);
      }
      if (skipKey !== 'questionType' && filters.questionType !== 'All') {
        result = result.filter((m) => m.questionType === filters.questionType);
      }
      if (skipKey !== 'difficulty' && filters.difficulty !== 'All') {
        result = result.filter((m) => m.difficulty === filters.difficulty);
      }

      return result;
    },
    [quickChip, searchQuery, filters],
  );

  const difficultyOptions = useMemo(() => ['All', 'Easy', 'Medium', 'Hard'], []);

  const filteredMistakes = useMemo(() => {
    let rows = applyFiltersExcept(mistakesList, null);

    if (quickChip === 'recent') {
      rows.sort((a, b) => new Date(b.lastWrongAt).getTime() - new Date(a.lastWrongAt).getTime());
    }

    return rows;
  }, [mistakesList, applyFiltersExcept, quickChip]);

  const totalPages = Math.max(1, Math.ceil(filteredMistakes.length / PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, listPage), totalPages);

  const pagedMistakes = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredMistakes.slice(start, start + PAGE_SIZE);
  }, [filteredMistakes, currentPage]);

  useEffect(() => {
    setListPage(1);
  }, [filters, searchQuery, quickChip, mistakesList.length, activeTab]);

  useEffect(() => {
    if (listPage > totalPages) setListPage(totalPages);
  }, [listPage, totalPages]);

  const handleFilterChange = (key, value) => {
    setQuickChip('all');
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'section') {
        next.domain = 'All';
        next.questionType = 'All';
      }
      if (key === 'domain') next.questionType = 'All';
      return next;
    });
  };

  const applyQuickChip = (chip) => {
    setQuickChip(chip);
    if (chip === 'all') {
      setFilters({ section: 'All', domain: 'All', questionType: 'All', difficulty: 'All' });
    } else if (chip === 'hard') {
      setFilters((prev) => ({ ...prev, difficulty: 'Hard' }));
    }
  };

  const toggleSelected = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const openReview = async (mistake) => {
    setReviewTarget(mistake);
    setReviewDetail(null);
    setReviewLoading(true);
    try {
      const raw =
        mistake.origin === 'catalog'
          ? await fetchCatalogQuestionDetail(mistake.id)
          : await fetchUserQuestionDetail(mistake.id);
      if (raw) {
        const hydrated = await hydrateQuestionImagesForQuestion(raw);
        setReviewDetail(hydrated);
      }
    } finally {
      setReviewLoading(false);
    }
  };

  // Logged-tab reviews are tagged so analytics stay separate from official bank misses.
  const startReviewWithIds = async (ids) => {
    if (!onStartQuiz || !ids.length) return;
    setIsStartingReview(true);
    try {
      const ordered = ids
        .map((id) => filteredMistakes.find((m) => m.id === id) || mistakesList.find((m) => m.id === id))
        .filter(Boolean)
        .map((m) => ({
          id: m.id,
          origin: m.origin === 'catalog' ? 'catalog' : 'user',
        }));
      const full = await hydrateFullQuestionsInOrderForQuiz(ordered);
      if (!full.length) return;
      const fromLoggedTab = activeTab === 'logged';
      await onStartQuiz(full, fromLoggedTab
        ? { startedFrom: 'review_mistakes', quizType: 'mistake_review' }
        : { startedFrom: 'review_mistakes' });
    } finally {
      setIsStartingReview(false);
    }
  };

  const previewLine = useCallback((mistake) => {
    const preview = (mistake.previewText && String(mistake.previewText).trim()) || '';
    if (preview) {
      const words = preview.trim().split(/\s+/).slice(0, 18);
      return `${words.join(' ')}${preview.split(/\s+/).length > 18 ? '…' : ''}`;
    }
    return 'Question preview unavailable';
  }, []);

  return (
    <div className="relative h-full overflow-hidden flex flex-col" style={{ background: 'var(--paper)' }}>
      <div className="page-hero flex-shrink-0" style={{ margin: 0, padding: 'var(--shell-pad-y) var(--shell-pad-x)' }}>
        <div>
          <span className="eyebrow">Study · Review mistakes</span>
          <h1 className="headline-lg">
            Your <em>miss queue</em>.
          </h1>
          <p style={{ maxWidth: 520 }}>
            Review official practice questions you missed or mistakes you logged yourself.
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden px-4 sm:px-6 pb-6">
        <div className="review-mistakes-layout max-w-7xl mx-auto h-full min-h-0 lg:grid lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
          {/* Left — mistake list */}
          <section className="review-mistakes-layout__list app-panel min-h-0 flex flex-col overflow-hidden" aria-label="Mistake list">
            <div className="review-mistakes-header flex-shrink-0">
              <div className="review-mistakes-header__tabs">
                {[
                  { id: 'catalog', label: 'Missed from Question Bank', count: catalogCount },
                  { id: 'logged', label: 'Logged mistakes', count: displayLoggedCount },
                ].map(({ id, label, count }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setSelectedIds([]);
                      setListPage(1);
                    }}
                    className={`review-mistakes-tab${activeTab === id ? ' review-mistakes-tab--active' : ''}`}
                    aria-pressed={activeTab === id}
                  >
                    <span>{label}</span>
                    <span className="review-mistakes-tab__count">
                      {id === 'logged' && loggedCount == null && loading ? '…' : count}
                    </span>
                  </button>
                ))}
              </div>

              <div className="review-mistakes-header__toolbar">
                <div className="min-w-0">
                  <span className="app-card-header__title">
                    {activeTab === 'logged' ? 'Logged mistakes' : 'Missed from Question Bank'}
                  </span>
                  <span className="app-eyebrow block mt-0.5">
                    {loading && mistakesList.length === 0
                      ? 'Loading…'
                      : `${filteredMistakes.length} to review`}
                    {!loading && filteredMistakes.length > 0 && ` · Page ${currentPage}/${totalPages}`}
                  </span>
                  <p className="review-mistakes-header__helper">{tabHelperText}</p>
                </div>
                <div className="review-mistakes-header__actions">
                  <button type="button" className="app-btn-ghost" style={{ height: 28, fontSize: 11, padding: '0 8px' }} onClick={() => setSelectedIds(filteredMistakes.map((m) => m.id))}>
                    Select all
                  </button>
                  <button type="button" className="app-btn-ghost" style={{ height: 28, fontSize: 11, padding: '0 8px' }} onClick={() => setSelectedIds([])}>
                    Clear
                  </button>
                  <button
                    type="button"
                    className="app-btn-primary"
                    style={{ height: 32, padding: '0 14px', fontSize: 12 }}
                    disabled={isStartingReview || selectedIds.length === 0}
                    onClick={() => startReviewWithIds(selectedIds)}
                  >
                    {isStartingReview
                      ? 'Starting…'
                      : selectedIds.length > 0
                        ? `Start Review (${selectedIds.length})`
                        : 'Start Review'}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col p-3 pt-2">
              {loading ? (
                <div className="flex justify-center py-16 flex-1">
                  <NewtonsCradle size="md" text="Loading mistakes…" />
                </div>
              ) : error ? (
                <div className="app-empty-state flex-1">
                  <p>{error}</p>
                  <button type="button" className="app-btn-secondary mt-2" onClick={() => refreshData()}>Retry</button>
                </div>
              ) : filteredMistakes.length === 0 ? (
                <div className="app-empty-state flex-1" style={{ minHeight: 240 }}>
                  {activeTab === 'logged' && mistakesList.length === 0 && !hasActiveFilters ? (
                    <>
                      <span className="app-empty-state__eyebrow">Logged mistakes</span>
                      <h4>No logged mistakes yet</h4>
                      <p>Add your own mistakes in the Log Mistakes page, then review them here.</p>
                      <button
                        type="button"
                        className="app-btn-primary mt-4"
                        onClick={() => navigate(routes.questions)}
                      >
                        Go to Log Mistakes
                      </button>
                    </>
                  ) : hasActiveFilters && mistakesList.length > 0 ? (
                    <>
                      <span className="app-empty-state__eyebrow">Filters active</span>
                      <h4>
                        {activeTab === 'logged'
                          ? 'No logged mistakes match these filters'
                          : 'No missed questions match these filters'}
                      </h4>
                      <p>Clear filters to see all {activeTab === 'logged' ? 'logged mistakes' : 'missed questions'}.</p>
                      <button type="button" className="app-btn-secondary mt-4" onClick={clearAllFilters}>
                        Clear filters
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="app-empty-state__eyebrow">Clear for now</span>
                      <h4>
                        {activeTab === 'logged' ? 'No logged mistakes yet' : 'No missed questions yet'}
                      </h4>
                      <p>
                        {activeTab === 'logged'
                          ? 'Add your own mistakes in the Log Mistakes page, then review them here.'
                          : 'Missed official practice questions will appear here after you answer incorrectly in a quiz.'}
                      </p>
                      {activeTab === 'logged' ? (
                        <button
                          type="button"
                          className="app-btn-primary mt-4"
                          onClick={() => navigate(routes.questions)}
                        >
                          Go to Log Mistakes
                        </button>
                      ) : null}
                    </>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
                    {pagedMistakes.map((mistake, index) => (
                      <MistakeCard
                        key={mistake.id}
                        mistake={mistake}
                        index={(currentPage - 1) * PAGE_SIZE + index}
                        selected={selectedIds.includes(mistake.id)}
                        onToggleSelect={toggleSelected}
                        onPreview={openReview}
                        previewLine={previewLine}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-3 mt-2 flex-shrink-0 border-t border-[color:var(--line)]">
                    <button
                      type="button"
                      className="app-btn-secondary"
                      style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                      disabled={currentPage <= 1}
                      onClick={() => setListPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </button>
                    <span className="app-eyebrow" style={{ fontSize: 11 }}>
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      className="app-btn-secondary"
                      style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                      disabled={currentPage >= totalPages}
                      onClick={() => setListPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </button>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Right — filters */}
          <aside className="review-mistakes-layout__filters app-panel self-start lg:self-stretch" aria-label="Filters">
            <div className="app-card-header app-card-header--compact flex-shrink-0 flex items-center justify-between gap-2">
              <span className="app-card-header__title">Filter</span>
              <button
                type="button"
                className="app-btn-ghost lg:hidden"
                style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                onClick={() => setFiltersOpen((o) => !o)}
                aria-expanded={filtersOpen}
              >
                {filtersOpen ? 'Hide' : 'Show'}
              </button>
            </div>
            <div
              className={`p-3 space-y-2 review-mistakes-filters__body${filtersOpen ? '' : ' review-mistakes-filters__body--collapsed'}`}
            >
              <div>
                <span className="app-eyebrow">Quick filters</span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'recent', label: 'Recently missed' },
                    { id: 'hard', label: 'Hard only' },
                  ].map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => applyQuickChip(id)}
                      style={{
                        padding: '4px 9px',
                        fontSize: 10.5,
                        fontWeight: 600,
                        letterSpacing: '0.04em',
                        border: '1px solid',
                        borderColor: quickChip === id ? 'color-mix(in srgb, var(--accent) 22%, var(--line))' : 'var(--line)',
                        background: quickChip === id ? 'color-mix(in srgb, var(--accent) 7%, var(--surface-header))' : 'var(--surface-header)',
                        color: quickChip === id ? 'color-mix(in srgb, var(--accent) 30%, var(--muted-soft))' : 'var(--muted-soft)',
                        cursor: 'pointer',
                        fontFamily: 'var(--font-ui)',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="app-search app-search--compact">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M21 21l-4.35-4.35M4 10a6 6 0 1112 0 6 6 0 01-12 0z" />
                </svg>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search mistakes…"
                />
              </div>

              <div className="space-y-2">
                {[
                  { label: 'Section', key: 'section', options: sections },
                  { label: 'Domain', key: 'domain', options: domains },
                  { label: 'Type', key: 'questionType', options: questionTypes },
                  { label: 'Difficulty', key: 'difficulty', options: difficultyOptions },
                ].map(({ label, key, options }) => (
                  <div key={key}>
                    <label className="app-label app-label--tight">{label}</label>
                    <select
                      value={filters[key]}
                      onChange={(e) => handleFilterChange(key, e.target.value)}
                      className="app-select app-select--sm w-full mt-0.5"
                    >
                      {options.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {(searchQuery || quickChip !== 'all' || Object.values(filters).some((v) => v !== 'All')) && (
                <button
                  type="button"
                  className="app-btn-ghost w-full"
                  style={{ height: 32, fontSize: 12 }}
                  onClick={() => {
                    setSearchQuery('');
                    setQuickChip('all');
                    setFilters({ section: 'All', domain: 'All', questionType: 'All', difficulty: 'All' });
                  }}
                >
                  Reset filters
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>

      {reviewTarget && (
        <QuestionReviewWorkspaceModal
          context={reviewTarget}
          detail={reviewDetail}
          loading={reviewLoading}
          titleId="mistake-review-title"
          onClose={() => {
            setReviewTarget(null);
            setReviewDetail(null);
          }}
        />
      )}
    </div>
  );
};

export default ReviewMistakesPage;
