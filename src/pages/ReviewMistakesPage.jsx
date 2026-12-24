// Missed official questions and self-logged mistakes, ready to practice again.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { routes } from '../app/routes';
import QuestionPreview from '../components/quiz/QuestionPreview';
import QuestionTable from '../components/quiz/QuestionTable';
import { Button, EmptyState, SearchInput, Skeleton, Tabs } from '../components/ui/controls';
import { Play } from '../components/ui/icons';
import { Select } from '../components/ui/overlays';
import { groupRows, sectionLabel } from '../features/analytics/studyPerformance';
import { useReviewMistakes } from '../hooks/useReviewMistakes';
import { filterPreviewsByLocalNeedle } from '../lib/previewText';
import { fetchCatalogQuestionDetail, fetchUserQuestionDetail, hydrateFullQuestionsInOrderForQuiz, hydrateQuestionImagesForQuestion } from '../lib/questionDetailFetch';
import { formatRelativeTime } from '../lib/utils';
import { WatchLink } from '../features/tutorials/Watch';
import '../styles/pages/mistakes.css';

const PAGE = 25, QUICK = 10, WEEK = 7 * 864e5;
const NO_FILTERS = { section: '', domain: '', questionType: '', difficulty: '', recent: '' };
const plural = (count, word) => `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;

function Breakdown({ mistakes, active, onPick }) {
  const topics = [...groupRows(mistakes.filter(item => item.domain), item => item.domain)].map(([domain, list]) => ({ domain, count: list.length })).sort((a, b) => b.count - a.count).slice(0, 4);
  if (topics.length < 2) return null;
  return <ul className="mistake-topics" aria-label="Mistakes by topic">{topics.map(({ domain, count }) => <li key={domain}><button type="button" aria-pressed={active === domain} onClick={() => onPick(active === domain ? '' : domain)}>
    <span>{domain}</span><b>{count}</b><i style={{ '--v': `${100 * count / topics[0].count}%` }} aria-hidden="true" /></button></li>)}</ul>;
}

export default function ReviewMistakesPage({ onStartQuiz }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState('catalog');
  const { catalogMisses, loggedMistakes, loggedCount, loading, error, refreshData } = useReviewMistakes({ loadLoggedMistakes: tab === 'logged' });
  const [filters, setFilters] = useState(NO_FILTERS);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState([]);
  const [page, setPage] = useState(1);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const [preview, setPreview] = useState(null);

  const mistakes = (tab === 'logged' ? loggedMistakes : catalogMisses) ?? [];
  const waiting = loading && !mistakes.length;
  const filtered = useMemo(() => {
    const after = Date.now() - WEEK;
    return filterPreviewsByLocalNeedle(mistakes, query).filter(item => (!filters.section || sectionLabel(item.section) === filters.section) && (!filters.domain || item.domain === filters.domain)
      && (!filters.questionType || item.questionType === filters.questionType) && (!filters.difficulty || item.difficulty === filters.difficulty) && (!filters.recent || new Date(item.lastWrongAt).getTime() >= after));
  }, [mistakes, query, filters]);
  const filtering = Boolean(query.trim() || Object.values(filters).some(Boolean));

  const change = (key, value) => { setPage(1); setFilters(old => ({ ...old, [key]: value, ...(key === 'section' ? { domain: '', questionType: '' } : key === 'domain' ? { questionType: '' } : {}) })); };
  const clear = () => { setFilters(NO_FILTERS); setQuery(''); setPage(1); };
  const switchTab = value => { setTab(value); setSelected([]); clear(); };
  const toggle = id => setSelected(old => old.includes(id) ? old.filter(item => item !== id) : [...old, id]);
  const choices = (key, label) => [{ value: '', label }, ...[...new Set(mistakes.filter(item => (key === 'section' || !filters.section || sectionLabel(item.section) === filters.section) && (key !== 'questionType' || !filters.domain || item.domain === filters.domain))
    .map(item => key === 'section' ? sectionLabel(item.section) : item[key]).filter(Boolean))].sort().map(value => ({ value, label: value }))];

  const open = async mistake => {
    setPreview({ mistake, loading: true, detail: null });
    let detail = null;
    try {
      const raw = await (mistake.origin === 'catalog' ? fetchCatalogQuestionDetail : fetchUserQuestionDetail)(mistake.id);
      if (raw) detail = await hydrateQuestionImagesForQuestion(raw);
    } catch { /* the panel offers another try */ }
    setPreview(current => current?.mistake.id === mistake.id ? { mistake, loading: false, detail } : current);
  };

  // Logged mistakes are tagged so analytics stay separate from official questions.
  const start = async ids => {
    if (!onStartQuiz || !ids.length || starting) return;
    setStarting(true); setStartError('');
    try {
      const chosen = ids.map(id => mistakes.find(item => item.id === id)).filter(Boolean).map(item => ({ id: item.id, origin: item.origin === 'catalog' ? 'catalog' : 'user' }));
      const full = await hydrateFullQuestionsInOrderForQuiz(chosen);
      if (!full.length) throw new Error('No questions');
      await onStartQuiz(full, { startedFrom: 'review_mistakes', ...(tab === 'logged' ? { quizType: 'mistake_review' } : {}) });
    } catch { setStartError('The review could not start. Try again.'); }
    finally { setStarting(false); }
  };

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE)), current = Math.min(page, pages), onPage = filtered.slice((current - 1) * PAGE, current * PAGE);
  const togglePage = on => { const ids = onPage.map(item => item.id); setSelected(old => on ? [...new Set([...old, ...ids])] : old.filter(id => !ids.includes(id))); };
  const columns = [
    ...(tab === 'catalog' ? [{ head: 'Missed', width: '92px', cell: item => <span className="mistake-count" data-often={item.timesMissed > 1 || undefined}>{item.timesMissed > 1 ? `${item.timesMissed} times` : 'Once'}</span> }] : []),
    { head: tab === 'logged' ? 'Logged' : 'Last missed', width: '116px', cell: item => formatRelativeTime(item.lastWrongAt) || 'No date' },
  ];
  const quick = filtered.slice(0, QUICK).map(item => item.id);
  return <div className="ps-page mistakes">
    <header className="ps-header"><div><div className="watch-title"><h1 className="ps-title">Review Mistakes</h1><WatchLink id="review-mistakes" /></div>{!waiting && mistakes.length > 0 && <p className="ps-body">{plural(mistakes.length, 'question')} to review</p>}</div>
      {quick.length > 0 && <Button busy={starting} onClick={() => start(quick)}>{quick.length === 1 ? 'Review it now' : `Review ${quick.length} now`}</Button>}</header>
    {startError && <p className="ps-notice ps-notice--error mistakes__error" role="alert">{startError}</p>}
    <Tabs label="Kind of mistake" value={tab} onChange={switchTab} tabs={[{ value: 'catalog', label: 'Missed', count: catalogMisses?.length }, { value: 'logged', label: 'Logged by you', count: loggedCount ?? loggedMistakes?.length }]} />

    {waiting ? <div className="mistakes__loading" role="status"><span className="ps-sr">Loading your mistakes</span>{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} height={52} />)}</div>
      : error ? <EmptyState title="Your mistakes could not be loaded" actions={<Button onClick={() => refreshData()}>Try again</Button>} />
        : !mistakes.length ? (tab === 'logged' ? <EmptyState title="Nothing logged yet" actions={<Button variant="primary" onClick={() => navigate(routes.questions)}>Log a mistake</Button>}>Save questions you missed in books or practice tests, then review them here.</EmptyState>
          : <EmptyState title="No mistakes to review" actions={<Button variant="primary" onClick={() => navigate(routes.drills)}>Start a drill</Button>}>Questions you miss in a quiz are kept here until you get them right.</EmptyState>)
          : <>
            <Breakdown mistakes={mistakes} active={filters.domain} onPick={domain => change('domain', domain)} />
            <div className="mistakes__filters">
              <SearchInput label="Search mistakes" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
              <Select label="Section" active={Boolean(filters.section)} value={filters.section} options={choices('section', 'All sections')} onChange={value => change('section', value)} />
              <Select label="Topic" active={Boolean(filters.domain)} value={filters.domain} options={choices('domain', 'All topics')} onChange={value => change('domain', value)} />
              <Select label="Skill" active={Boolean(filters.questionType)} value={filters.questionType} options={choices('questionType', 'All skills')} onChange={value => change('questionType', value)} />
              <Select label="Difficulty" active={Boolean(filters.difficulty)} value={filters.difficulty} options={[{ value: '', label: 'All levels' }, 'Easy', 'Medium', 'Hard'].map(item => item.label ? item : { value: item, label: item })} onChange={value => change('difficulty', value)} />
              <Select label="When" active={Boolean(filters.recent)} value={filters.recent} options={[{ value: '', label: 'Any time' }, { value: 'week', label: 'Last 7 days' }]} onChange={value => change('recent', value)} />
              {filtering && <Button variant="ghost" onClick={clear}>Clear</Button>}
            </div>
            {filtered.length ? <QuestionTable label="Mistakes" questions={onPage} selected={selected} onToggle={toggle} onTogglePage={togglePage} onPreview={open} columns={columns} page={current} pages={pages} pageSize={PAGE} total={filtered.length} onPage={setPage}
              toolbar={<><span role="status">{selected.length} selected</span>
                <Button size="sm" variant="ghost" disabled={selected.length >= filtered.length} onClick={() => setSelected(filtered.map(item => item.id))}><span className="q-table__wide">Select all</span> {filtered.length}</Button>
                {selected.length > 0 && <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>}
                <span className="q-table__actions"><Button variant="primary" icon={Play} busy={starting} disabled={!selected.length} onClick={() => start(selected)}>Review selected</Button></span></>} />
              : <EmptyState title="No mistakes match" actions={<Button onClick={clear}>Clear filters</Button>} />}
          </>}
    {preview && <QuestionPreview key={preview.mistake.id} context={preview.mistake} detail={preview.detail} loading={preview.loading} earlierAnswer={preview.mistake.userAnswer} onClose={() => setPreview(null)} onRetry={() => open(preview.mistake)} />}
  </div>;
}
