// Points and rank summary for the signed-in user.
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
      <div className="relative flex h-full items-center justify-center" style={{ background: 'var(--paper)' }}>
        <NewtonsCradle size="lg" text="Loading your stats…" />
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden" style={{ background: 'var(--paper)' }}>
      <div
        className="page-hero flex-shrink-0"
        style={{ margin: 0, padding: 'var(--shell-pad-y) var(--shell-pad-x)' }}
      >
        <div>
          <span className="eyebrow">Progress · My rank</span>
          <h1 className="headline-lg">
            Your <em>progress</em>.
          </h1>
          <p style={{ maxWidth: 520, margin: 0 }}>
            Points, level, and activity from your Pesco profile.
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-2 sm:px-6">
        <div className="mx-auto max-w-[880px]">
          <section className="border-b border-[var(--line)] pb-8">
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div className="min-w-0">
                <p className="app-eyebrow">Learner</p>
                <h2 className="mt-1 font-[family-name:var(--font-display)] text-[clamp(26px,3.5vw,38px)] font-light leading-tight tracking-tight text-[var(--ink)]">
                  {userStats?.name}
                </h2>
                {email ? (
                  <p className="mt-2 truncate text-[13px] text-[var(--muted)]" title={email}>
                    {email}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="app-badge">Level {userStats?.rank_position || 1}</span>
                  <span className="app-badge">{levelInfo.title}</span>
                </div>
              </div>
              <div className="text-right">
                <p className="app-eyebrow">Total points</p>
                <p className="mt-1 font-[family-name:var(--font-display)] text-[clamp(36px,5vw,48px)] font-light tabular-nums leading-none text-[var(--ink)]">
                  <CountUp
                    from={0}
                    to={userStats?.points || 0}
                    duration={1.2}
                    delay={0.15}
                    startWhen={animationStarted}
                  />
                </p>
              </div>
            </div>

            <div className="mt-8 max-w-lg">
              <div className="mb-2 flex justify-between text-[12px] text-[var(--muted)]">
                <span>Progress to next level</span>
                <span className="tabular-nums">
                  {userStats?.points || 0} / {userStats?.nextRankPoints || 100}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden bg-[var(--line)]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(userStats?.progressToNext || 0, 100)}%` }}
                  transition={{ duration: 1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full bg-[var(--accent)]"
                />
              </div>
            </div>

            <dl className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {[
                { label: 'Streak', value: userStats?.streak_days || 0, delay: 0.35 },
                { label: 'Active days', value: userStats?.daily_logins || 0, delay: 0.4 },
              ].map(({ label, value, delay }) => (
                <div key={label}>
                  <dt className="app-eyebrow">{label}</dt>
                  <dd className="mt-1 font-[family-name:var(--font-display)] text-[28px] font-light tabular-nums text-[var(--ink)]">
                    <CountUp from={0} to={value} duration={1} delay={delay} startWhen={animationStarted} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-12">
            <div>
              <h3 className="app-card-header__title">Activity totals</h3>
              <p className="mt-1 text-[13px] text-[var(--muted)]">From your saved rank profile.</p>
              <dl className="mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
                {statRows.map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-4 py-3.5">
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

            <div>
              <h3 className="app-card-header__title">Point economy</h3>
              <p className="mt-1 text-[13px] text-[var(--muted)]">How actions translate into points.</p>
              <dl className="mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
                {pointRules.map((item) => (
                  <div key={item.action} className="flex items-center justify-between gap-4 py-3.5">
                    <dt className="text-[13px] text-[var(--ink-soft)]">{item.action}</dt>
                    <dd className="text-[13px] font-semibold tabular-nums text-[var(--ink)]">{item.points}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <p className="mt-10 max-w-[56ch] text-[12px] leading-relaxed text-[var(--muted)]">
            Rank totals follow your workspace point rules; live counts on other pages may update before this view
            refreshes.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Profile;
