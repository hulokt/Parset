import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useDarkMode } from '../contexts/DarkModeContext';
import { getUserStats } from '../lib/userPoints';
import { motion } from 'framer-motion';
import CountUp from './ui/CountUp';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import rankingLoadedSound from '../assets/rankingLoadedPage.wav';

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
    if (level >= 50) return { title: 'Legend', color: 'from-amber-500 to-orange-600', text: 'text-amber-600 dark:text-amber-400' };
    if (level >= 40) return { title: 'Master', color: 'from-violet-500 to-purple-600', text: 'text-violet-600 dark:text-violet-400' };
    if (level >= 30) return { title: 'Expert', color: 'from-cyan-500 to-blue-600', text: 'text-cyan-600 dark:text-cyan-400' };
    if (level >= 20) return { title: 'Advanced', color: 'from-emerald-500 to-teal-600', text: 'text-emerald-600 dark:text-emerald-400' };
    if (level >= 10) return { title: 'Intermediate', color: 'from-blue-500 to-indigo-600', text: 'text-blue-600 dark:text-blue-400' };
    if (level >= 5) return { title: 'Beginner', color: 'from-indigo-500 to-purple-600', text: 'text-indigo-600 dark:text-indigo-400' };
    return { title: 'Rookie', color: 'from-slate-500 to-slate-600', text: 'text-slate-600 dark:text-slate-400' };
  };

  const levelInfo = getLevelInfo(userStats?.rank_position || 1);

  const stats = [
    {
      label: 'Questions Logged',
      value: userStats?.questions_added || 0,
      icon: QuestionsIcon,
      description: 'In your question bank',
      iconColor: 'text-blue-500',
      bgColor: 'bg-blue-50 dark:bg-blue-500/10',
      borderColor: 'border-blue-100 dark:border-blue-500/20'
    },
    {
      label: 'Quizzes Completed',
      value: userStats?.quizzes_completed || 0,
      icon: QuizIcon,
      description: 'Practice sessions done',
      iconColor: 'text-emerald-500',
      bgColor: 'bg-emerald-50 dark:bg-emerald-500/10',
      borderColor: 'border-emerald-100 dark:border-emerald-500/20'
    },
    {
      label: 'High Scores',
      value: userStats?.high_scores || 0,
      icon: TrophyIcon,
      description: 'Personal bests achieved',
      iconColor: 'text-amber-500',
      bgColor: 'bg-amber-50 dark:bg-amber-500/10',
      borderColor: 'border-amber-100 dark:border-amber-500/20'
    },
    {
      label: 'Edits Made',
      value: userStats?.edits || 0,
      icon: EditIcon,
      description: 'Questions improved',
      iconColor: 'text-violet-500',
      bgColor: 'bg-violet-50 dark:bg-violet-500/10',
      borderColor: 'border-violet-100 dark:border-violet-500/20'
    }
  ];

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-blue-200 dark:border-blue-800 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400">Loading your stats...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-900">
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="px-4 sm:px-8 py-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tracking-tight">
          My Rank
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Track your progress and achievements
        </p>
      </motion.div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-8">
        <div className="max-w-5xl mx-auto space-y-6">
          
          {/* Profile Hero Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm"
          >
            {/* Gradient accent bar */}
            <div className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${levelInfo.color}`}></div>
            
            <div className="p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                {/* Avatar */}
                <motion.div 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br ${levelInfo.color} flex items-center justify-center flex-shrink-0 shadow-lg`}
                >
                  <span className="text-3xl sm:text-4xl font-bold text-white">
                    {userStats?.avatar}
                  </span>
                </motion.div>

                {/* User Info */}
                <div className="flex-1 text-center sm:text-left">
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-3">
                    {userStats?.name}
                  </h2>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-sm font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      Level {userStats?.rank_position || 1}
                    </span>
                    <span className={`inline-flex items-center px-3 py-1.5 rounded-lg text-sm font-semibold bg-gradient-to-r ${levelInfo.color} text-white shadow-sm`}>
                      {levelInfo.title}
                    </span>
                  </div>
                </div>

                {/* Points Display */}
                <div className="text-center sm:text-right">
                  <div className={`text-4xl sm:text-5xl font-bold bg-gradient-to-r ${levelInfo.color} bg-clip-text text-transparent`}>
                    <CountUp 
                      from={0} 
                      to={userStats?.points || 0} 
                      duration={1.5} 
                      delay={0.5}
                      startWhen={animationStarted}
                    />
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">Total Points</p>
                </div>
              </div>

              {/* Level Progress */}
              <div className="mt-8">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    Progress to Level {(userStats?.rank_position || 1) + 1}
                  </span>
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {userStats?.points || 0} / {userStats?.nextRankPoints || 100}
                  </span>
                </div>
                <div className="h-3 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(userStats?.progressToNext || 0, 100)}%` }}
                    transition={{ duration: 1, delay: 0.8, ease: "easeOut" }}
                    className={`h-full bg-gradient-to-r ${levelInfo.color} rounded-full`}
                  />
                </div>
              </div>
            </div>
          </motion.div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + index * 0.1 }}
                className={`rounded-2xl p-5 ${stat.bgColor} border ${stat.borderColor}`}
              >
                <div className={`${stat.iconColor} mb-4`}>
                  <stat.icon />
                </div>
                <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">
                  <CountUp 
                    from={0} 
                    to={stat.value} 
                    duration={1.2} 
                    delay={0.5 + index * 0.1}
                    startWhen={animationStarted}
                  />
                </div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">{stat.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{stat.description}</p>
              </motion.div>
            ))}
          </div>

          {/* Activity & Streak */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Daily Activity */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-6"
            >
              <div className="flex items-center gap-3 mb-5">
                <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center text-blue-500">
                  <CalendarIcon />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">Daily Activity</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Total days active</p>
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-bold text-slate-900 dark:text-white">
                  <CountUp 
                    from={0} 
                    to={userStats?.daily_logins || 0} 
                    duration={1.2} 
                    delay={0.8}
                    startWhen={animationStarted}
                  />
                </span>
                <span className="text-lg text-slate-500 dark:text-slate-400 font-medium">days</span>
              </div>
            </motion.div>

            {/* Current Streak */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="rounded-2xl bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-500/10 dark:to-amber-500/10 border border-orange-100 dark:border-orange-500/20 p-6"
            >
              <div className="flex items-center gap-3 mb-5">
                <div className="w-11 h-11 rounded-xl bg-orange-100 dark:bg-orange-500/20 flex items-center justify-center text-orange-500">
                  <FlameIcon />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">Current Streak</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Consecutive days</p>
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-bold text-orange-600 dark:text-orange-400">
                  <CountUp 
                    from={0} 
                    to={userStats?.streak_days || 0} 
                    duration={1.2} 
                    delay={0.9}
                    startWhen={animationStarted}
                  />
                </span>
                <span className="text-lg text-orange-500/70 dark:text-orange-400/70 font-medium">
                  {userStats?.streak_days === 1 ? 'day' : 'days'}
                </span>
              </div>
              {(userStats?.streak_days || 0) > 0 && (
                <p className="mt-3 text-sm text-orange-600 dark:text-orange-400 font-medium">
                  🔥 Keep the momentum going!
                </p>
              )}
            </motion.div>
          </div>

          {/* How Points Work */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-6"
          >
            <h3 className="font-semibold text-slate-900 dark:text-white mb-5">How to Earn Points</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { action: 'Log a question', points: '+5', color: 'from-blue-500 to-blue-600' },
                { action: 'Complete a quiz', points: '+10', color: 'from-emerald-500 to-emerald-600' },
                { action: 'Get a high score', points: '+15', color: 'from-amber-500 to-amber-600' },
                { action: 'Edit a question', points: '+2', color: 'from-violet-500 to-violet-600' }
              ].map((item, index) => (
                <div 
                  key={index}
                  className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-700/50"
                >
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center flex-shrink-0 shadow-sm`}>
                    <span className="text-sm font-bold text-white">{item.points}</span>
                  </div>
                  <p className="font-medium text-slate-700 dark:text-slate-300 text-sm">{item.action}</p>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Live Stats Notice */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9 }}
            className="flex items-center gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20"
          >
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
            <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">
              Stats are calculated in real-time from your question bank and quiz history
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
