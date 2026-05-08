import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getUserStats } from '../lib/userPoints';
import { motion } from 'framer-motion';
import CountUp from '../components/ui/CountUp';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import rankingLoadedSound from '../assets/audio/rankingLoadedPage.wav';
import NewtonsCradle from '../components/ui/NewtonsCradle';

const Profile = () => {
  const { user } = useAuth();
  const { soundEnabled } = useSoundSettings();
  const [userStats, setUserStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rankingAudio, setRankingAudio] = useState(null);
  const [animationStarted, setAnimationStarted] = useState(false);

  useEffect(() => {
    const audio = new Audio(rankingLoadedSound);
    audio.volume = 0.4;
    setRankingAudio(audio);
    return () => audio?.pause();
  }, []);

  useEffect(() => {
    const loadUserStats = async () => {
      if (user?.id) {
        setLoading(true);
        const fallback = {
          name: user.user_metadata?.name || user.email?.split('@')[0] || 'User',
          avatar: user.email?.charAt(0).toUpperCase() || 'U',
          rank: 1,
          rank_position: 1,
          points: 0,
          questions_added: 0,
          quizzes_completed: 0,
          edits: 0,
          high_scores: 0,
          daily_logins: 0,
          streak_days: 0,
          progressToNext: 0,
          nextRankPoints: 100,
        };
        try {
          const stats = await getUserStats(user.id, {
            userName: user.user_metadata?.name || user.email?.split('@')[0] || 'User',
            email: user.email,
          });
          if (stats) {
            setUserStats(stats);
            if (rankingAudio && soundEnabled) {
              rankingAudio.currentTime = 0;
              rankingAudio.play().catch(() => {});
            }
            setTimeout(() => setAnimationStarted(true), 300);
          } else {
            setUserStats(fallback);
            setTimeout(() => setAnimationStarted(true), 300);
          }
        } catch {
          setUserStats(fallback);
          setTimeout(() => setAnimationStarted(true), 300);
        } finally {
          setLoading(false);
        }
      }
    };
    loadUserStats();
  }, [user, rankingAudio, soundEnabled]);

  const getLevelInfo = (level) => {
    if (level >= 50) return { title: 'Legend' };
    if (level >= 40) return { title: 'Master' };
    if (level >= 30) return { title: 'Expert' };
    if (level >= 20) return { title: 'Advanced' };
    if (level >= 10) return { title: 'Intermediate' };
    if (level >= 5) return { title: 'Beginner' };
    return { title: 'Rookie' };
  };

  const levelInfo = getLevelInfo(userStats?.rank_position || 1);
  const email = user?.email || '';

  const statRows = [
    { label: 'Questions logged', value: userStats?.questions_added ?? 0 },
    { label: 'Quizzes completed', value: userStats?.quizzes_completed ?? 0 },
    { label: 'High scores', value: userStats?.high_scores ?? 0 },
    { label: 'Edits made', value: userStats?.edits ?? 0 },
  ];

  const pointRules = [
    { action: 'Log a question', points: '+5' },
    { action: 'Complete a quiz', points: '+10' },
    { action: 'High score', points: '+15' },
    { action: 'Edit a question', points: '+2' },
  ];

  if (loading) {
    return (
      <div className="relative flex h-full items-center justify-center" style={{ background: 'var(--cream)' }}>
        <NewtonsCradle size="lg" text="Loading your stats…" />
      </div>
    );
  }

  return (
    <div
      className="relative max-md:h-auto max-md:min-h-0 max-md:overflow-visible md:flex md:h-full md:min-h-0 md:flex-col md:overflow-hidden"
      style={{ background: 'var(--cream)' }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[min(360px,48vh)] bg-gradient-to-b from-[color-mix(in_srgb,var(--accent)_07%,var(--cream))] to-transparent max-md:hidden"
        aria-hidden
      />
      <div className="relative z-10 flex min-h-0 flex-1 flex-col md:min-h-0 md:overflow-hidden">
        <header
          className="shrink-0 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_12%,var(--cream))]"
          style={{ padding: 'var(--shell-pad-y) var(--shell-pad-x)' }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--muted)]">My rank</p>
          <h1 className="mt-2 font-[family-name:var(--font-display)] text-[clamp(26px,3.5vw,40px)] font-light tracking-tight text-[var(--ink)]">
            Performance <em className="not-italic text-[var(--accent)]">overview</em>
          </h1>
          <p className="mt-2 max-w-[54ch] text-[13px] leading-relaxed text-[var(--muted)]">
            Points and activity in a single view — tuned for wide screens, still readable on a phone.
          </p>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto max-md:overflow-visible md:overscroll-contain">
          <div
            className="mx-auto max-w-[1100px] px-[var(--shell-pad-x)] py-8 md:py-6 lg:py-8"
            style={{ paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }}
          >
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch lg:gap-8">
              <div className="flex flex-col rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_28%,var(--cream))] p-6 shadow-[0_16px_40px_rgba(11,11,10,0.05)] sm:p-8 lg:col-span-7">
                <div className="flex flex-wrap items-start justify-between gap-6">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">Learner</p>
                    <h2 className="mt-2 font-[family-name:var(--font-display)] text-[clamp(28px,4vw,44px)] font-light leading-[1.05] tracking-tight text-[var(--ink)]">
                      {userStats?.name}
                    </h2>
                    {email ? (
                      <p className="mt-2 truncate text-[13px] text-[var(--muted)]" title={email}>
                        {email}
                      </p>
                    ) : null}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="inline-flex items-center rounded-sm border border-[var(--line)] bg-[var(--cream)] px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--muted)]">
                        Level {userStats?.rank_position || 1}
                      </span>
                      <span className="inline-flex items-center rounded-sm border border-[color-mix(in_srgb,var(--accent)_32%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_08%,var(--cream))] px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--accent)]">
                        {levelInfo.title}
                      </span>
                    </div>
                  </div>
                  <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--cream)] font-[family-name:var(--font-display)] text-[26px] font-light text-[var(--accent)] sm:h-[72px] sm:w-[72px] sm:text-[30px]"
                    aria-hidden
                  >
                    {userStats?.avatar}
                  </div>
                </div>

                <div className="mt-8 border-t border-[var(--line)] pt-6 sm:mt-10 sm:pt-8">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
                        Progress to next level
                      </p>
                      <p className="mt-1 font-[family-name:var(--font-display)] text-[22px] font-light tabular-nums text-[var(--ink)]">
                        {userStats?.points || 0}
                        <span className="text-[15px] font-light text-[var(--muted)]">
                          {' '}
                          / {userStats?.nextRankPoints || 100}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--muted)_10%,var(--line))]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(userStats?.progressToNext || 0, 100)}%` }}
                      transition={{ duration: 1, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full bg-[var(--accent)]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4 lg:col-span-5">
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--cream)] p-6 shadow-[0_12px_32px_rgba(11,11,10,0.04)] sm:p-7">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">Total points</p>
                  <div className="mt-2 font-[family-name:var(--font-display)] text-[clamp(40px,6vw,56px)] font-light tabular-nums leading-none tracking-tight text-[var(--accent)]">
                    <CountUp
                      from={0}
                      to={userStats?.points || 0}
                      duration={1.4}
                      delay={0.25}
                      startWhen={animationStarted}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_22%,var(--cream))] p-4 sm:p-5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">Streak</p>
                    <p className="mt-2 font-[family-name:var(--font-display)] text-[28px] font-light tabular-nums text-[var(--ink)] sm:text-[32px]">
                      <CountUp
                        from={0}
                        to={userStats?.streak_days || 0}
                        duration={1.1}
                        delay={0.45}
                        startWhen={animationStarted}
                      />
                    </p>
                    <p className="mt-1 text-[12px] text-[var(--muted)]">Consecutive days</p>
                  </div>
                  <div className="rounded-xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_22%,var(--cream))] p-4 sm:p-5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">Active days</p>
                    <p className="mt-2 font-[family-name:var(--font-display)] text-[28px] font-light tabular-nums text-[var(--ink)] sm:text-[32px]">
                      <CountUp
                        from={0}
                        to={userStats?.daily_logins || 0}
                        duration={1.1}
                        delay={0.5}
                        startWhen={animationStarted}
                      />
                    </p>
                    <p className="mt-1 text-[12px] text-[var(--muted)]">All-time</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-10 grid grid-cols-1 gap-8 border-t border-[var(--line)] pt-10 lg:mt-12 lg:grid-cols-12 lg:gap-10 lg:pt-12">
              <div className="lg:col-span-5">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">Activity totals</h3>
                <p className="mt-1 text-[12px] text-[var(--muted)]">Figures from your saved rank profile.</p>
                <dl className="mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
                  {statRows.map((row) => (
                    <div key={row.label} className="flex items-baseline justify-between gap-4 py-3.5 first:pt-4 last:pb-4">
                      <dt className="text-[13px] text-[var(--muted)]">{row.label}</dt>
                      <dd className="font-[family-name:var(--font-display)] text-[20px] font-light tabular-nums text-[var(--ink)]">
                        <CountUp
                          from={0}
                          to={row.value}
                          duration={1}
                          delay={0.35}
                          startWhen={animationStarted}
                        />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="lg:col-span-7">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">Point economy</h3>
                <p className="mt-1 text-[12px] text-[var(--muted)]">How actions translate into points.</p>
                <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {pointRules.map((item) => (
                    <div
                      key={item.action}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--cream)] px-4 py-3.5"
                    >
                      <span className="text-[13px] text-[var(--ink-soft)]">{item.action}</span>
                      <span className="shrink-0 rounded-sm border border-[color-mix(in_srgb,var(--accent)_28%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_06%,var(--cream))] px-2.5 py-1 text-[12px] font-semibold tabular-nums text-[var(--accent)]">
                        {item.points}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <p className="mt-10 max-w-[62ch] border-t border-[var(--line)] pt-6 text-[12px] leading-relaxed text-[var(--muted)] lg:mt-12 lg:pt-8">
              Rank totals follow your workspace point rules; live counts on other pages may move before this view
              refreshes.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
