import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useDarkMode } from '../contexts/DarkModeContext';
import { getUserStats } from '../lib/userPoints';
import { motion } from 'framer-motion';
import CountUp from './ui/CountUp';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import rankingLoadedSound from '../assets/rankingLoadedPage.wav';
import NewtonsCradle from './ui/NewtonsCradle';

// Custom refined icons
const QuestionsIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M7 8h10M7 12h6M7 16h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

const QuizIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const TrophyIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M7 7H4a1 1 0 00-1 1v1a3 3 0 003 3M17 7h3a1 1 0 011 1v1a3 3 0 01-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const EditIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <path d="M16.474 5.408l2.118 2.117m-.756-3.982L12.109 9.27a2.118 2.118 0 00-.58 1.082L11 13l2.648-.53c.41-.082.786-.283 1.082-.579l5.727-5.727a1.853 1.853 0 10-2.621-2.621z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M19 15v3a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <rect x="3" y="4" width="18" height="17" rx="2" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M3 9h18M8 2v4M16 2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <circle cx="8" cy="14" r="1" fill="currentColor"/>
    <circle cx="12" cy="14" r="1" fill="currentColor"/>
    <circle cx="16" cy="14" r="1" fill="currentColor"/>
  </svg>
);

const FlameIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <path d="M12 22c4.418 0 8-3.134 8-7 0-2.5-1.5-4.5-3-6 0 2-1.5 3-3 3-1 0-2-.5-2-2 0-1 .5-2 1-3-2 0-5 2.5-5 6 0 1 .5 2 1 3-.5-1-1-2-1-3 0 3.866 1.582 9 4 9z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const Profile = () => {
  const { user } = useAuth();
  const { isDarkMode } = useDarkMode();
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
        try {
          const stats = await getUserStats(user.id);
          if (stats) {
            setUserStats(stats);
            if (rankingAudio && soundEnabled) {
              rankingAudio.currentTime = 0;
              rankingAudio.play().catch(() => {});
            }
            setTimeout(() => setAnimationStarted(true), 300);
          } else {
            setUserStats({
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
              nextRankPoints: 100
            });
            setTimeout(() => setAnimationStarted(true), 300);
          }
        } catch (error) {
          setUserStats({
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
            nextRankPoints: 100
          });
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

  const stats = [
    {
      label: 'Questions Logged',
      value: userStats?.questions_added || 0,
      icon: QuestionsIcon,
      description: 'In your question bank',
    },
    {
      label: 'Quizzes Completed',
      value: userStats?.quizzes_completed || 0,
      icon: QuizIcon,
      description: 'Practice sessions done',
    },
    {
      label: 'High Scores',
      value: userStats?.high_scores || 0,
      icon: TrophyIcon,
      description: 'Personal bests achieved',
    },
    {
      label: 'Edits Made',
      value: userStats?.edits || 0,
      icon: EditIcon,
      description: 'Questions improved',
    }
  ];

  if (loading) {
    return (
      <div className="relative h-full flex items-center justify-center">
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <div className={`absolute inset-0 ${isDarkMode ? 'bg-[#0b1120]' : 'bg-[#F9FAFB]'}`} />
          {!isDarkMode && (
            <>
              <div className="absolute -top-24 left-[12%] h-[500px] w-[500px] rounded-full bg-blue-100/50 blur-[120px]" />
              <div className="absolute top-[40%] right-[5%] h-[480px] w-[480px] rounded-full bg-indigo-100/40 blur-[110px]" />
            </>
          )}
          {isDarkMode ? (
            <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(circle, #334155 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
          ) : (
            <div className="absolute inset-0 opacity-[0.4] [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:28px_28px]" />
          )}
        </div>
        <div className="relative z-10 flex items-center justify-center w-full h-full">
          <NewtonsCradle size="lg" text="Loading your stats..." />
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full overflow-hidden flex flex-col">
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className={`absolute inset-0 ${isDarkMode ? 'bg-[#0b1120]' : 'bg-[#F9FAFB]'}`} />
        {!isDarkMode && (
          <>
            <div className="absolute -top-24 left-[12%] h-[500px] w-[500px] rounded-full bg-blue-100/50 blur-[120px]" />
            <div className="absolute top-[40%] right-[5%] h-[480px] w-[480px] rounded-full bg-indigo-100/40 blur-[110px]" />
            <div className="absolute top-[70%] left-[5%] h-[400px] w-[400px] rounded-full bg-sky-100/35 blur-[100px]" />
          </>
        )}
        {isDarkMode ? (
          <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(circle, #334155 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
        ) : (
          <div className="absolute inset-0 opacity-[0.4] [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:28px_28px]" />
        )}
      </div>
      <div className="relative z-10 h-full overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-6 sm:px-8 py-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 app-fade-up">
        <h1 className="text-[22px] font-bold text-slate-900 dark:text-white tracking-tight">
          My Rank
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Track your progress and achievements
        </p>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="max-w-4xl mx-auto space-y-4">
          
          {/* Profile Identity Card */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl shadow-sm overflow-hidden"
          >
            {/* Thin top accent — single blue only */}
            <div className="h-px bg-gradient-to-r from-transparent via-blue-500/40 to-transparent" />
            
            <div className="p-6 sm:p-7">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                {/* Avatar — neutral, clean */}
                <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center flex-shrink-0">
                  <span className="text-2xl sm:text-3xl font-bold text-slate-700 dark:text-slate-200">
                    {userStats?.avatar}
                  </span>
                </div>

                {/* User Info */}
                <div className="flex-1 text-center sm:text-left">
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mb-2">
                    {userStats?.name}
                  </h2>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600">
                      Level {userStats?.rank_position || 1}
                    </span>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-500/25">
                      {levelInfo.title}
                    </span>
                  </div>
                </div>

                {/* Points — clean, blue accent */}
                <div className="text-center sm:text-right">
                  <div className="text-4xl sm:text-5xl font-bold text-blue-600 dark:text-blue-400 tabular-nums tracking-tight">
                    <CountUp 
                      from={0} 
                      to={userStats?.points || 0} 
                      duration={1.5} 
                      delay={0.3}
                      startWhen={animationStarted}
                    />
                  </div>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1">Total Points</p>
                </div>
              </div>

              {/* Progress bar */}
              <div className="mt-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[13px] text-slate-500 dark:text-slate-400">
                    Progress to Level {(userStats?.rank_position || 1) + 1}
                  </span>
                  <span className="text-[13px] font-medium text-slate-700 dark:text-slate-300">
                    {userStats?.points || 0} / {userStats?.nextRankPoints || 100}
                  </span>
                </div>
                <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(userStats?.progressToNext || 0, 100)}%` }}
                    transition={{ duration: 1, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full bg-blue-500 rounded-full"
                  />
                </div>
              </div>
            </div>
          </motion.div>

          {/* Stats Grid — neutral cards, consistent */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {stats.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + index * 0.06, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl p-5"
              >
                <div className="text-slate-400 dark:text-slate-500 mb-3">
                  <stat.icon />
                </div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight mb-0.5">
                  <CountUp 
                    from={0} 
                    to={stat.value} 
                    duration={1.2} 
                    delay={0.4 + index * 0.08}
                    startWhen={animationStarted}
                  />
                </div>
                <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300 leading-tight">{stat.label}</p>
                <p className="text-[11.5px] text-slate-400 dark:text-slate-500 mt-0.5">{stat.description}</p>
              </motion.div>
            ))}
          </div>

          {/* Activity & Streak — consistent neutral cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl p-5"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400">
                  <CalendarIcon />
                </div>
                <div>
                  <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white">Daily Activity</h3>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">Total days active</p>
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-slate-900 dark:text-white tabular-nums">
                  <CountUp 
                    from={0} 
                    to={userStats?.daily_logins || 0} 
                    duration={1.2} 
                    delay={0.6}
                    startWhen={animationStarted}
                  />
                </span>
                <span className="text-[15px] text-slate-400 dark:text-slate-500 font-medium">days</span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl p-5"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400">
                  <FlameIcon />
                </div>
                <div>
                  <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white">Current Streak</h3>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">Consecutive days</p>
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-slate-900 dark:text-white tabular-nums">
                  <CountUp 
                    from={0} 
                    to={userStats?.streak_days || 0} 
                    duration={1.2} 
                    delay={0.7}
                    startWhen={animationStarted}
                  />
                </span>
                <span className="text-[15px] text-slate-400 dark:text-slate-500 font-medium">
                  {userStats?.streak_days === 1 ? 'day' : 'days'}
                </span>
              </div>
              {(userStats?.streak_days || 0) > 0 && (
                <p className="mt-2 text-[13px] text-slate-500 dark:text-slate-400">
                  Keep the momentum going
                </p>
              )}
            </motion.div>
          </div>

          {/* How Points Work */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl p-5"
          >
            <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white mb-4">How to Earn Points</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { action: 'Log a question', points: '+5' },
                { action: 'Complete a quiz', points: '+10' },
                { action: 'Get a high score', points: '+15' },
                { action: 'Edit a question', points: '+2' }
              ].map((item, index) => (
                <div 
                  key={index}
                  className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-700/40 border border-slate-100 dark:border-slate-700/60"
                >
                  <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-[12px] font-bold text-blue-600 dark:text-blue-400">{item.points}</span>
                  </div>
                  <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300">{item.action}</p>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Live stats note */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60"
          >
            <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0"></div>
            <p className="text-[13px] text-slate-500 dark:text-slate-400">
              Stats update in real-time from your question bank and quiz history
            </p>
          </motion.div>
        </div>
      </div>
      </div>
    </div>
  );
};

export default Profile;
