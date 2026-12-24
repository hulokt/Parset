import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MoreHorizontal, Trash2 } from '../../../components/ui/icons';
import { routes } from '../../../app/routes';
import SessionRow, { SessionList } from '../../../components/quiz/SessionRow';
import { Button, EmptyState, IconButton, SearchInput, Skeleton, Tabs } from '../../../components/ui/controls';
import { Menu, MenuItem, Select } from '../../../components/ui/overlays';
import { groupRows, summarizeOutcomes } from '../../analytics/studyPerformance';
import { dateMs, quizDisplayDate } from '../../../lib/dataAccess/relationalMappers';
import { countAnsweredQuestions } from '../../../lib/quizSummary';
import { describeQuiz } from '../quizDisplay';
import '../../../styles/pages/history.css';

const TYPES = { drill: 'Practice drill', diagnostic: 'Starting check', checkpoint: 'Checkpoint', review: 'Mistake review', plan: 'Study plan', room_independent: 'Study room', room_together: 'Study room, together' };
const PAGE = 40;

export const modeLabel = quiz => TYPES[quiz.quizType ?? quiz.metadata?.quiz_type] ?? ((quiz.quizMode || quiz.mode || quiz.metadata?.quizMode) === 'testing' ? 'Timed test' : 'Practice');
const format = (date, options) => date.toLocaleDateString(undefined, options);
const answeredOf = quiz => typeof quiz.answeredCount === 'number' ? quiz.answeredCount : countAnsweredQuestions(quiz.userAnswers, quiz.questions);

function RowMenu({ title, onDelete }) {
  return <Menu trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${title}`} />}><MenuItem danger icon={Trash2} onSelect={onDelete}>Delete quiz</MenuItem></Menu>;
}

export default function HistoryList({ completed, inProgress, history, loading, resumingId, onResume, onDelete }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState('newest');
  const [month, setMonth] = useState('all');
  const [limit, setLimit] = useState(PAGE);
  // Another view starts from its top again.
  const show = change => value => { change(value); setLimit(PAGE); };
  const rowsByQuiz = useMemo(() => groupRows(history, row => String(row.quiz_id)), [history]);
  const describe = quiz => {
    const rows = rowsByQuiz.get(String(quiz.relationalId ?? quiz.id)) ?? [];
    return { quiz, rows, name: describeQuiz(quiz, rows.length ? rows : (quiz.questions ?? []).map(question => ({ ...question, skill: question.questionType })).filter(question => question.section)), when: dateMs(quizDisplayDate(quiz)) };
  };
  const needle = query.trim().toLowerCase();
  const matches = item => !needle || [item.name.title, item.name.detail, item.name.number, modeLabel(item.quiz), item.quiz.categories?.section, ...item.rows.flatMap(row => [row.skill, row.domain, row.section])].filter(Boolean).join(' ').toLowerCase().includes(needle);
  const sort = items => items.sort((a, b) => order === 'oldest' ? a.when - b.when : b.when - a.when);
  const started = quiz => dateMs(quiz.lastUpdated || quiz.startTime || quiz.date) || dateMs(quizDisplayDate(quiz));
  const monthOf = item => item.when ? format(new Date(item.when), { month: 'long', year: 'numeric' }) : 'Undated';
  const everything = sort([...(tab === 'progress' ? [] : completed.map(describe)), ...(tab === 'completed' ? [] : inProgress.map(quiz => ({ ...describe(quiz), when: started(quiz), open: true })))].filter(matches));
  const counts = groupRows(everything, monthOf), names = [...counts.keys()], chosen = counts.has(month) ? month : 'all';
  const shown = chosen === 'all' ? everything : counts.get(chosen), months = groupRows(shown.slice(0, limit), monthOf);
  const total = completed.length + inProgress.length;

  return <div className="ps-page history">
    <header className="ps-header"><h1 className="ps-title">Quiz History</h1></header>
    {loading && !total ? <div className="history-loading" role="status"><span className="ps-sr">Loading your quizzes</span>{Array.from({ length: 7 }, (_, index) => <Skeleton key={index} height={44} />)}</div>
      : !total ? <EmptyState title="No quizzes yet" actions={<><Button variant="primary" onClick={() => navigate(routes.drills)}>Start a drill</Button><Button onClick={() => navigate(routes.selector)}>Open Question Bank</Button></>}>Finished and unfinished quizzes are kept here, with your answers and explanations.</EmptyState> : <>
        <div className="history-bar"><Tabs label="Quiz status" value={tab} onChange={show(setTab)} tabs={[{ value: 'all', label: 'All', count: total }, { value: 'completed', label: 'Completed', count: completed.length }, { value: 'progress', label: 'In progress', count: inProgress.length }]} />
          <div className="history-bar__tools"><SearchInput label="Search quizzes" value={query} onChange={event => show(setQuery)(event.target.value)} />{names.length > 1 && <Select label="Month" value={chosen} onChange={show(setMonth)} options={[{ value: 'all', label: 'All months' }, ...names.map(value => ({ value, label: `${value} (${counts.get(value).length})` }))]} />}<Select label="Sort quizzes" value={order} onChange={show(setOrder)} options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }]} /></div></div>
        {[...months].map(([month, items]) => <section key={month} className="history-month"><h2>{month}<span>{counts.get(month).length} quiz{counts.get(month).length === 1 ? '' : 'zes'}</span></h2><SessionList label={month}>{items.map(({ quiz, rows, name, when, open }, index) => {
          const stats = rows.length ? summarizeOutcomes(rows) : null, count = Number(quiz.totalQuestions ?? quiz.questions?.length) || stats?.total || 0;
          const correct = stats?.correct ?? (Number(quiz.correctAnswers) || 0), blank = stats ? stats.unanswered + stats.ungraded : Number.isFinite(quiz.answeredCount) ? Math.max(0, count - quiz.answeredCount) : 0;
          const day = when ? new Date(when) : null;
          const shared = { sameDay: Boolean(day && index && items[index - 1].when && new Date(items[index - 1].when).toDateString() === day.toDateString()), date: day ? format(day, { month: 'short', day: 'numeric' }) : 'Undated', weekday: day ? format(day, { weekday: 'short' }) : '', title: name.title, number: name.number, detail: name.detail, mode: modeLabel(quiz), total: count, seconds: Number(quiz.timeSpent) || null, menu: <RowMenu title={name.title} onDelete={() => onDelete(quiz)} /> };
          if (open) return <SessionRow key={quiz.id} {...shared} answered={answeredOf(quiz)} busy={String(resumingId) === String(quiz.id)} onResume={() => onResume(quiz)} />;
          return <SessionRow key={quiz.id} {...shared} to={routes.historyById(quiz.id)} correct={correct} incorrect={Math.max(0, count - correct - blank)} unanswered={blank} score={quiz.score == null ? stats?.score ?? null : Math.round(Number(quiz.score))} />;
        })}</SessionList></section>)}
        {shown.length > limit && <div className="history-more"><Button onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, shown.length - limit)} more</Button><span>{limit} of {shown.length}</span></div>}
        {!shown.length && <EmptyState title="No quizzes match" actions={<Button onClick={() => { setTab('all'); setQuery(''); setMonth('all'); setLimit(PAGE); }}>Clear search</Button>}>Try a skill, a topic or a quiz number.</EmptyState>}
      </>}
  </div>;
}
