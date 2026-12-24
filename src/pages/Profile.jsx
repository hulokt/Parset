// The student's level, what earned it, and the goals coming next.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import rankingLoadedSound from '../assets/audio/rankingLoadedPage.wav';
import { routes } from '../app/routes';
import { ActivityGrid, CountUp } from '../components/charts';
import { useSeen } from '../components/charts/chartUtils';
import { Button, EmptyState, ProgressBar, Skeleton } from '../components/ui/controls';
import { Check, Exam, Flame, Repeat, Target, Trophy } from '../components/ui/icons';
import { useAuth } from '../contexts/AuthContext';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import { aggregateActivity, groupRows, makeDayKey, practiceProgress, streaks, summarizeOutcomes } from '../features/analytics/studyPerformance';
import { usePerformanceRows } from '../features/analytics/usePerformanceRows';
import ChatAvatar from '../features/chat/ChatAvatar';
import { EARNING, milestones, rankOf, TIERS } from '../features/rank/rankModel';
import { getUserStats } from '../lib/userPoints';
import '../styles/pages/rank.css';

const ICONS = { 'Questions answered': Target, 'Quizzes finished': Exam, 'Longest streak': Flame, 'Mistakes corrected': Repeat, 'Perfect scores': Trophy };
const plural = (count, word) => `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;

/** Points inside the level, drawn as a dial of 50 ticks. */
function LevelDial({ rank }) {
  const [ref, seen] = useSeen(), ticks = 60, filled = Math.round(rank.into / 100 * ticks);
  return <div className="rank-dial" ref={ref} role="img" aria-label={`Level ${rank.level}, ${rank.into} of 100 points to the next level`}>
    <svg viewBox="0 0 240 240" aria-hidden="true">{Array.from({ length: ticks }, (_, index) => <path key={index} d="M120 10v18" transform={`rotate(${index * 6} 120 120)`} data-on={seen && index < filled || undefined} style={{ transitionDelay: `${index * 14}ms` }} />)}</svg>
    <div aria-hidden="true"><small>Level</small><strong><CountUp value={rank.level} active={seen} /></strong></div></div>;
}

export default function Profile() {
  const { user, profile } = useAuth();
  const { soundEnabled } = useSoundSettings();
  const { rows, loading: rowsLoading } = usePerformanceRows(user?.id);
  const [state, setState] = useState({ loading: true, stats: null });
  const name = profile?.display_name || user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'You';

  useEffect(() => {
    if (!user?.id) return undefined;
    let active = true;
    getUserStats(user.id, { email: user.email }).then(stats => {
      if (!active) return;
      setState({ loading: false, stats });
      if (!soundEnabled) return;
      const audio = new Audio(rankingLoadedSound); audio.volume = .4; audio.play?.()?.catch(() => {});
    }, () => { if (active) setState({ loading: false, stats: null }); });
    return () => { active = false; };
    // The sound plays once, when the page opens.
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const zone = profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { days, today, run, goals } = useMemo(() => {
    const dayKey = makeDayKey(zone), days = aggregateActivity(rows, dayKey), today = dayKey(new Date()), run = streaks(days, today);
    const sessions = [...groupRows(rows, row => String(row.quiz_id)).values()].map(list => summarizeOutcomes(list));
    return { days, today, run, goals: milestones({ questions: rows.filter(row => row.outcome !== 'unanswered').length, quizzes: sessions.length, streak: run.longest, recovered: practiceProgress(rows).recovered, perfect: sessions.filter(item => item.total >= 5 && item.correct === item.total).length }) };
  }, [rows, zone]);
  const rank = rankOf(state.stats?.points);

  if (state.loading) return <div className="ps-page rank" role="status"><span className="ps-sr">Loading your rank</span><Skeleton height={44} width={200} /><div className="rank__loading"><Skeleton height={340} radius={28} /><Skeleton height={200} radius={20} /></div></div>;
  if (!state.stats) return <div className="ps-page rank"><h1 className="ps-title">My rank</h1><EmptyState title="Your rank could not be loaded" actions={<Button onClick={() => window.location.reload()}>Try again</Button>} /></div>;
  return <div className="ps-page rank">
    <header className="ps-header"><h1 className="ps-title">My rank</h1></header>
    <section className="rank-hero" aria-label="Your level">
      <LevelDial rank={rank} />
      <div className="rank-hero__copy"><div className="rank-hero__who"><ChatAvatar profile={{ display_name: name, avatar_url: profile?.avatarPreviewUrl || profile?.avatar_url }} size={36} /><span>{name}</span></div>
        <h2>{rank.tier.title}</h2>
        <p>{plural(rank.toNext, 'point')} to level {rank.level + 1}{rank.nextTier && <>, {plural(rank.levelsToTier, 'level')} to {rank.nextTier.title}</>}.</p>
        <dl><div><dt>Total points</dt><dd><CountUp value={rank.points} format={value => Math.round(value).toLocaleString()} /></dd></div><div><dt>Current streak</dt><dd>{rowsLoading ? '…' : plural(run.current, 'day')}</dd></div><div><dt>Days practiced</dt><dd>{rowsLoading ? '…' : run.active.toLocaleString()}</dd></div></dl></div>
    </section>

    <section className="ps-section" aria-label="Ranks"><ol className="rank-path" style={{ '--at': rank.tierIndex, '--part': rank.nextTier ? (rank.level - rank.tier.level + rank.into / 100) / (rank.nextTier.level - rank.tier.level) : 0, '--steps': TIERS.length }}>{TIERS.map((tier, index) => <li key={tier.title} data-state={index < rank.tierIndex ? 'done' : index === rank.tierIndex ? 'now' : undefined} aria-current={index === rank.tierIndex ? 'step' : undefined}>
      <i aria-hidden="true">{index < rank.tierIndex ? <Check /> : null}</i><strong>{tier.title}</strong><small>Level {tier.level}</small></li>)}</ol></section>

    <section className="ps-section"><h2 className="ps-h2">Milestones</h2><ul className="rank-goals">{goals.map(goal => { const Icon = ICONS[goal.name]; return <li key={goal.name} data-done={goal.done || undefined}>
      <span className="rank-goals__icon"><Icon weight="fill" aria-hidden="true" /></span><strong>{rowsLoading ? '…' : goal.value.toLocaleString()}</strong><span>{goal.name}</span>
      <ProgressBar label={goal.name} value={goal.progress} /><small>{goal.done ? 'All goals reached' : `Next goal: ${goal.goal.toLocaleString()}`}</small></li>; })}</ul></section>

    <div className="rank-pair">
      <section><h2 className="ps-h2">Practice days</h2><div className="rank-activity"><ActivityGrid days={days} today={today} months={3} loading={rowsLoading} /></div></section>
      <section><h2 className="ps-h2">How to earn points</h2><ul className="rank-earn">{EARNING.map(([action, points]) => <li key={action}><span>{action}</span><strong>+{points}</strong></li>)}</ul><Button as={Link} to={routes.drills} variant="primary" size="lg">Start a drill</Button></section>
    </div>
  </div>;
}
