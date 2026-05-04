import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useDarkMode } from '../contexts/DarkModeContext';
import { useQuestionAnswers } from '../hooks/useUserData';
import { useQuizManager } from '../features/quiz/QuizManager';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import { supabase } from '../lib/supabaseClient';
import NewtonsCradle from '../components/ui/NewtonsCradle';
import { validatePasswordChange, MIN_PASSWORD_LENGTH } from '../lib/passwordValidation';

import { 
  User, 
  Mail, 
  Calendar, 
  Shield, 
  Edit2, 
  Save, 
  X, 
  Settings,
  Bell,
  Download,
  Upload,
  Trash2,
  Eye,
  EyeOff,
  Lock,
  Globe,
  Clock,
  Target,
  TrendingUp,
  Award,
  Activity,
  Database,
  FileText,
  CheckCircle,
  AlertCircle,
  Info
} from 'lucide-react';

const AccountPage = ({ onBack }) => {
  const { user, signOut } = useAuth();
  const { isDarkMode } = useDarkMode();
  const { completedQuizzes } = useQuizManager();
  const { data: questionAnswers } = useQuestionAnswers();
  const { soundEnabled, toggleSound } = useSoundSettings();
  
  const [userData, setUserData] = useState({
    name: '',
    email: '',
    joinDate: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: 'en',
    notifications: {
      email: true,
      weekly: true,
      achievements: true,
      reminders: true,
    },
    privacy: {
      dataAnalytics: true,
      publicProfile: false,
    },
  });
  const [isEditing, setIsEditing] = useState(false);
  const [tempData, setTempData] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState({
    questionsLogged: 0,
    quizzesCompleted: 0,
    averageScore: 0,
    totalStudyTime: 0,
    currentStreak: 0,
    bestStreak: 0,
    accuracyRate: 0,
    improvementRate: 0
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [exportLoading, setExportLoading] = useState({
    all: false,
    questions: false,
    analytics: false,
  });
  const [exportError, setExportError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const downloadJson = (filename, text) => {
    try {
      const blob = new Blob([text || ''], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {}
  };

  const persistAccountSettings = async (nextUserData) => {
    if (!user?.id) return;
    setSettingsError('');
    setSettingsSaving(true);
    try {
      const payload = {
        timezone: nextUserData.timezone,
        language: nextUserData.language,
        notifications: nextUserData.notifications,
        privacy: nextUserData.privacy,
      };
      const { error } = await supabase
        .from('profiles')
        .upsert(
          [
            {
              user_id: user.id,
              display_name: nextUserData.name,
              settings: payload,
            },
          ],
          { onConflict: 'user_id' }
        );
      if (error) {
        setSettingsError(error.message || 'Failed to save account settings.');
      }
    } catch (e) {
      setSettingsError('Failed to save account settings.');
    } finally {
      setSettingsSaving(false);
    }
  };

  useEffect(() => {
    if (user) {
      const joinDate = user.created_at ? new Date(user.created_at).toLocaleDateString() : 'Unknown';
      setUserData((prev) => ({
        name: user.user_metadata?.name || user.email?.split('@')[0] || 'User',
        email: user.email || '',
        joinDate,
        timezone: prev.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        language: prev.language || 'en',
        notifications: {
          email: prev.notifications?.email ?? true,
          weekly: prev.notifications?.weekly ?? true,
          achievements: prev.notifications?.achievements ?? true,
          reminders: prev.notifications?.reminders ?? true,
        },
        privacy: {
          dataAnalytics: prev.privacy?.dataAnalytics ?? true,
          publicProfile: prev.privacy?.publicProfile ?? false,
        },
      }));
    }
  }, [user]);

  useEffect(() => {
    const loadAccountSettings = async () => {
      if (!user?.id) return;
      try {
        const { data: row, error } = await supabase
          .from('profiles')
          .select('settings')
          .eq('user_id', user.id)
          .maybeSingle();
        if (error || !row?.settings) return;
        const data = row.settings;
        setUserData((prev) => ({
          ...prev,
          timezone: data.timezone || prev.timezone,
          language: data.language || prev.language,
          notifications: {
            ...prev.notifications,
            ...(data.notifications || {}),
          },
          privacy: {
            ...(prev.privacy || { dataAnalytics: true, publicProfile: false }),
            ...(data.privacy || {}),
          },
        }));
      } catch {
        // ignore load errors for account settings
      }
    };
    loadAccountSettings();
  }, [user?.id]);

  // Calculate comprehensive statistics
  useEffect(() => {
    if (completedQuizzes !== undefined && questionAnswers !== undefined) {
      const completedArray = Array.isArray(completedQuizzes) ? completedQuizzes : [];
      const questionAnswersObj = questionAnswers && typeof questionAnswers === 'object' ? questionAnswers : {};

      // Calculate average score from completed quizzes
      const avgScore = completedArray.length > 0
        ? Math.round(
            completedArray.reduce((sum, quiz) => sum + (quiz.score || 0), 0) / completedArray.length
          )
        : 0;

      // Count questions answered (unique questions)
      const questionsAnswered = Object.keys(questionAnswersObj).length;

      // Calculate total study time (sum of all quiz timeSpent values)
      const totalStudyTime = completedArray.reduce((total, quiz) => total + (quiz.timeSpent || 0), 0);

      // Calculate accuracy rate from question answers
      const allAnswers = Object.values(questionAnswersObj).flat();
      const totalAnswers = allAnswers.length;
      const correctAnswers = allAnswers.filter(answer => answer.isCorrect).length;
      const accuracyRate = totalAnswers > 0 ? Math.round((correctAnswers / totalAnswers) * 100) : 0;

      // Calculate improvement rate (compare recent vs older quizzes)
      const recentQuizzes = completedArray.slice(-5);
      const olderQuizzes = completedArray.slice(-10, -5);
      const recentAvg = recentQuizzes.length > 0 ? recentQuizzes.reduce((sum, quiz) => sum + (quiz.score || 0), 0) / recentQuizzes.length : 0;
      const olderAvg = olderQuizzes.length > 0 ? olderQuizzes.reduce((sum, quiz) => sum + (quiz.score || 0), 0) / olderQuizzes.length : 0;
      const improvementRate = olderAvg > 0 ? Math.round(((recentAvg - olderAvg) / olderAvg) * 100) : 0;

      // Calculate real streaks based on quiz completion dates
      const calculateStreaks = () => {
        if (completedArray.length === 0) return { currentStreak: 0, bestStreak: 0 };

        // Get unique dates when quizzes were completed
        const quizDates = completedArray
          .map(quiz => {
            const date = new Date(quiz.completedAt || quiz.createdAt || Date.now());
            return date.toDateString(); // Get just the date part
          })
          .filter((date, index, arr) => arr.indexOf(date) === index) // Remove duplicates
          .sort(); // Sort chronologically

        let currentStreak = 0;
        let bestStreak = 0;
        let tempStreak = 0;

        // Calculate streaks
        for (let i = 0; i < quizDates.length; i++) {
          const currentDate = new Date(quizDates[i]);
          const previousDate = i > 0 ? new Date(quizDates[i - 1]) : null;

          if (i === 0 || (previousDate && isConsecutiveDay(previousDate, currentDate))) {
            tempStreak++;
          } else {
            tempStreak = 1;
          }

          // Check if this is the current streak (last date is today or yesterday)
          const today = new Date();
          const yesterday = new Date(today);
          yesterday.setDate(yesterday.getDate() - 1);
          
          if (currentDate.toDateString() === today.toDateString() || 
              currentDate.toDateString() === yesterday.toDateString()) {
            currentStreak = tempStreak;
          }

          bestStreak = Math.max(bestStreak, tempStreak);
        }

        // If no recent activity, current streak is 0
        if (currentStreak === 0 && tempStreak > 0) {
          const lastQuizDate = new Date(quizDates[quizDates.length - 1]);
          const today = new Date();
          const daysSinceLastQuiz = Math.floor((today - lastQuizDate) / (1000 * 60 * 60 * 24));
          
          if (daysSinceLastQuiz <= 1) {
            currentStreak = tempStreak;
          }
        }

        return { currentStreak, bestStreak };
      };

      const { currentStreak, bestStreak } = calculateStreaks();

      setStats({
        questionsLogged: questionsAnswered,
        quizzesCompleted: completedArray.length,
        averageScore: avgScore,
        totalStudyTime,
        currentStreak,
        bestStreak,
        accuracyRate,
        improvementRate
      });
    }
  }, [completedQuizzes, questionAnswers]);

  // Helper function to check if two dates are consecutive days
  const isConsecutiveDay = (date1, date2) => {
    const diffTime = Math.abs(date2 - date1);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays === 1;
  };

  // Calculate real achievements based on user data
  const getRealAchievements = () => {
    const achievements = [];
    
    // Check for perfect score achievement
    const hasPerfectScore = completedQuizzes?.some(quiz => quiz.score === 100);
    if (hasPerfectScore) {
      achievements.push({
        id: 'perfect-score',
        title: 'First Perfect Score',
        description: 'Achieved 100% on a quiz',
        icon: CheckCircle,
        color: 'green',
        unlocked: true
      });
    }

    // Check for streak achievements
    if (stats.currentStreak >= 7) {
      achievements.push({
        id: 'week-streak',
        title: '7-Day Streak',
        description: `Studied for ${stats.currentStreak} consecutive days`,
        icon: Activity,
        color: 'blue',
        unlocked: true
      });
    }

    if (stats.bestStreak >= 30) {
      achievements.push({
        id: 'month-streak',
        title: '30-Day Streak',
        description: `Maintained a ${stats.bestStreak}-day study streak`,
        icon: Activity,
        color: 'purple',
        unlocked: true
      });
    }

    // Check for question master achievement
    if (stats.questionsLogged >= 100) {
      achievements.push({
        id: 'question-master',
        title: 'Question Master',
        description: `Answered ${stats.questionsLogged}+ questions`,
        icon: Target,
        color: 'purple',
        unlocked: true
      });
    } else if (stats.questionsLogged >= 50) {
      achievements.push({
        id: 'question-apprentice',
        title: 'Question Apprentice',
        description: `Answered ${stats.questionsLogged} questions`,
        icon: Target,
        color: 'blue',
        unlocked: true
      });
    }

    // Check for quiz completion achievements
    if (stats.quizzesCompleted >= 50) {
      achievements.push({
        id: 'quiz-master',
        title: 'Quiz Master',
        description: `Completed ${stats.quizzesCompleted} quizzes`,
        icon: CheckCircle,
        color: 'green',
        unlocked: true
      });
    } else if (stats.quizzesCompleted >= 10) {
      achievements.push({
        id: 'quiz-enthusiast',
        title: 'Quiz Enthusiast',
        description: `Completed ${stats.quizzesCompleted} quizzes`,
        icon: CheckCircle,
        color: 'blue',
        unlocked: true
      });
    }

    // Check for accuracy achievement
    if (stats.accuracyRate >= 90) {
      achievements.push({
        id: 'accuracy-master',
        title: 'Accuracy Master',
        description: `Maintained ${stats.accuracyRate}% accuracy`,
        icon: Target,
        color: 'green',
        unlocked: true
      });
    } else if (stats.accuracyRate >= 80) {
      achievements.push({
        id: 'accuracy-expert',
        title: 'Accuracy Expert',
        description: `Maintained ${stats.accuracyRate}% accuracy`,
        icon: Target,
        color: 'blue',
        unlocked: true
      });
    }

    // Check for improvement achievement
    if (stats.improvementRate > 0) {
      achievements.push({
        id: 'improvement',
        title: 'On the Rise',
        description: `Improved by ${stats.improvementRate}%`,
        icon: TrendingUp,
        color: 'green',
        unlocked: true
      });
    }

    // If no achievements unlocked yet, show motivational ones
    if (achievements.length === 0) {
      achievements.push({
        id: 'first-quiz',
        title: 'First Steps',
        description: 'Complete your first quiz to unlock achievements',
        icon: Target,
        color: 'gray',
        unlocked: false
      });
    }

    return achievements.slice(0, 3); // Show top 3 achievements
  };

  const handleEdit = () => {
    setTempData({ ...userData });
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!user) return;
    const merged = { ...userData, ...tempData };
    setUserData(merged);
    setIsEditing(false);
    setSettingsError('');

    const displayName = merged.name || userData.name || user.email?.split('@')[0] || 'User';

    try {
      await supabase.auth.updateUser({
        data: {
          name: displayName,
          display_name: displayName,
          full_name: displayName,
        },
      });
    } catch (e) {
      // non-fatal; keep going so local settings still persist
      console.error('Error updating display name:', e);
    }

    await persistAccountSettings(merged);
  };

  const handleCancel = () => {
    setTempData({});
    setIsEditing(false);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    const validation = validatePasswordChange(currentPassword, newPassword, confirmNewPassword);
    if (!validation.valid) {
      setPasswordError(validation.message);
      return;
    }

    if (!user?.email) {
      setPasswordError('You must be signed in to change your password.');
      return;
    }

    setPasswordLoading(true);
    try {
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });

      if (reauthError) {
        let message = reauthError.message || 'Current password is incorrect.';
        if (message.includes('Invalid login credentials')) {
          message = 'Current password is incorrect.';
        }
        setPasswordError(message);
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        let message = updateError.message || 'Failed to update password. Please try again.';
        if (message.includes('Password should be at least')) {
          message = `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
        }
        setPasswordError(message);
        return;
      }

      setPasswordSuccess('Your password has been updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err) {
      setPasswordError('Failed to update password. Please try again.');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const handleNotificationToggle = (type) => {
    setUserData(prev => {
      const next = {
        ...prev,
        notifications: {
          ...prev.notifications,
          [type]: !prev.notifications[type]
        }
      };
      void persistAccountSettings(next);
      return next;
    });
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatTime = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  if (!userData.name) {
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
          <NewtonsCradle size="lg" text="Loading account information..." />
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: User },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'data', label: 'Data & Privacy', icon: Database },
    { id: 'notifications', label: 'Notifications', icon: Bell }
  ];

  // Shared toggle component
  const Toggle = ({ checked, onChange }) => (
    <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
      <input type="checkbox" className="sr-only peer" checked={checked} onChange={onChange} />
      <div className="w-10 h-[22px] bg-slate-200 dark:bg-slate-600 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-[18px] peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-[18px] after:w-[18px] after:transition-all peer-checked:bg-blue-600 transition-colors"></div>
    </label>
  );

  return (
    <div className="relative h-full overflow-auto" style={{ background: 'var(--cream)' }}>
      <div className="relative z-10 h-full overflow-auto">
      <div style={{ padding: 'var(--shell-pad-y) var(--shell-pad-x) 0' }}>
        <span className="eyebrow">Account · Settings</span>
        <h1 className="headline-lg" style={{ marginTop: 8 }}>
          Your <em>account</em>, in detail.
        </h1>
        <p style={{ color: 'var(--muted)', marginTop: 10, maxWidth: '52ch' }}>
          Identity, preferences, and the small switches that change how
          everything else looks.
        </p>
        <hr className="divider" />
      </div>
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-4">
        {/* Clean header — no gradient */}
        <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-5 sm:p-6 app-fade-up">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center flex-shrink-0">
                <span className="text-2xl font-bold text-slate-600 dark:text-slate-300">
                  {userData.name?.charAt(0)?.toUpperCase() || 'U'}
                </span>
              </div>
              <div>
                <h1 className="text-[18px] font-bold text-slate-900 dark:text-white tracking-tight leading-tight">{userData.name}</h1>
                <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">{userData.email}</p>
                <p className="text-[12px] text-slate-400 dark:text-slate-500 mt-0.5">Member since {userData.joinDate}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {!isEditing ? (
                <button onClick={handleEdit} className="app-btn-secondary h-9 text-[13px]">
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit Profile
                </button>
              ) : (
                <div className="flex gap-2">
                  <button onClick={handleSave} className="app-btn-primary h-9 text-[13px]">
                    <Save className="w-3.5 h-3.5" />
                    Save
                  </button>
                  <button onClick={handleCancel} className="app-btn-secondary h-9 text-[13px]">
                    <X className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl overflow-hidden app-fade-up app-fade-up-1">
          <div className="flex border-b border-slate-200 dark:border-slate-700/60 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 py-3.5 px-5 text-[13.5px] font-medium whitespace-nowrap transition-all duration-150 border-b-2 ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-500/[0.07]'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div className="p-5 sm:p-6">
            {activeTab === 'overview' && (
              <div className="space-y-5">
                {/* Key Metrics — neutral cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { label: 'Total Questions', value: stats.questionsLogged, Icon: FileText },
                    { label: 'Quizzes Done', value: stats.quizzesCompleted, Icon: CheckCircle },
                    { label: 'Avg Score', value: `${stats.averageScore}%`, Icon: Target },
                    { label: 'Study Time', value: formatTime(stats.totalStudyTime), Icon: Clock },
                  ].map(({ label, value, Icon: Ic }) => (
                    <div key={label} className="bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[12px] text-slate-500 dark:text-slate-400 font-medium">{label}</span>
                        <Ic className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                      </div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight">{value}</p>
                    </div>
                  ))}
                </div>

                {/* Performance + Achievements */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4">
                    <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-slate-400" />
                      Performance
                    </h3>
                    <div className="space-y-2.5">
                      {[
                        { label: 'Accuracy Rate', value: `${stats.accuracyRate}%`, positive: true },
                        { label: 'Improvement', value: `${stats.improvementRate >= 0 ? '+' : ''}${stats.improvementRate}%`, positive: stats.improvementRate >= 0 },
                        { label: 'Current Streak', value: `${stats.currentStreak} days`, neutral: true },
                        { label: 'Best Streak', value: `${stats.bestStreak} days`, neutral: true },
                      ].map(({ label, value, positive, neutral }) => (
                        <div key={label} className="flex items-center justify-between py-2.5 border-b border-slate-200 dark:border-slate-700/60 last:border-0">
                          <span className="text-[13px] text-slate-600 dark:text-slate-400">{label}</span>
                          <span className={`text-[13px] font-semibold ${
                            neutral ? 'text-slate-700 dark:text-slate-300' :
                            positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                          }`}>{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4">
                    <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                      <Award className="w-4 h-4 text-slate-400" />
                      Achievements
                    </h3>
                    <div className="space-y-2">
                      {getRealAchievements().map((achievement) => {
                        const Icon = achievement.icon;
                        return (
                          <div key={achievement.id} className={`flex items-center gap-3 p-3 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-lg ${!achievement.unlocked ? 'opacity-50' : ''}`}>
                            <div className="w-8 h-8 bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                              <Icon className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[13px] font-medium text-slate-900 dark:text-white leading-tight">{achievement.title}</p>
                              <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{achievement.description}</p>
                            </div>
                            {achievement.unlocked && <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Profile Settings */}
                  <div className="space-y-4">
                    <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white">Profile Information</h3>
                    
                    <div>
                      <label className="app-label">Display Name</label>
                      {isEditing ? (
                        <input
                          type="text"
                          value={tempData.name || ''}
                          onChange={(e) => setTempData({ ...tempData, name: e.target.value })}
                          className="app-input"
                          placeholder="Enter your display name"
                        />
                      ) : (
                        <div className="h-11 px-3.5 bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-600 rounded-lg flex items-center text-[14px] text-slate-700 dark:text-slate-300">
                          {userData.name}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="app-label">Email Address</label>
                      <div className="h-11 px-3.5 bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-600 rounded-lg flex items-center text-[14px] text-slate-500 dark:text-slate-400">
                        {userData.email}
                      </div>
                      <p className="text-[11.5px] text-slate-400 dark:text-slate-500 mt-1">Email address cannot be changed</p>
                    </div>

                    <div>
                      <label className="app-label">Timezone</label>
                      <select
                        value={userData.timezone}
                        onChange={(e) => {
                          const next = { ...userData, timezone: e.target.value };
                          setUserData(next);
                          void persistAccountSettings(next);
                        }}
                        className="app-select w-full"
                      >
                        <option value="America/New_York">Eastern Time (ET)</option>
                        <option value="America/Chicago">Central Time (CT)</option>
                        <option value="America/Denver">Mountain Time (MT)</option>
                        <option value="America/Los_Angeles">Pacific Time (PT)</option>
                        <option value="Europe/London">London (GMT)</option>
                        <option value="Europe/Paris">Paris (CET)</option>
                        <option value="Asia/Tokyo">Tokyo (JST)</option>
                      </select>
                    </div>

                    <div>
                      <label className="app-label">Language</label>
                      <select
                        value={userData.language}
                        onChange={(e) => {
                          const next = { ...userData, language: e.target.value };
                          setUserData(next);
                          void persistAccountSettings(next);
                        }}
                        className="app-select w-full"
                      >
                        <option value="en">English</option>
                        <option value="es">Español</option>
                        <option value="fr">Français</option>
                        <option value="de">Deutsch</option>
                        <option value="zh">中文</option>
                      </select>
                    </div>

                    <div>
                      <label className="app-label">Sound Effects</label>
                      <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-600 rounded-lg">
                        <div>
                          <p className="text-[13.5px] font-medium text-slate-800 dark:text-slate-200">Enable Sound Effects</p>
                          <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">Plays sounds on interactions</p>
                        </div>
                        <Toggle checked={soundEnabled} onChange={toggleSound} />
                      </div>
                    </div>
                  </div>

                  {/* Security */}
                  <div className="space-y-4">
                    <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white">Security</h3>
                    
                    <form className="space-y-3.5" onSubmit={handleChangePassword}>
                      <div>
                        <label className="app-label">Current Password</label>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            className="app-input pr-11"
                            placeholder="Enter current password"
                            value={currentPassword}
                            onChange={(e) => {
                              setCurrentPassword(e.target.value);
                              if (passwordError) setPasswordError('');
                              if (passwordSuccess) setPasswordSuccess('');
                            }}
                            autoComplete="current-password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="app-label">New Password</label>
                        <input
                          type="password"
                          className="app-input"
                          placeholder="Enter new password"
                          value={newPassword}
                          onChange={(e) => {
                            setNewPassword(e.target.value);
                            if (passwordError) setPasswordError('');
                            if (passwordSuccess) setPasswordSuccess('');
                          }}
                          autoComplete="new-password"
                        />
                      </div>

                      <div>
                        <label className="app-label">Confirm New Password</label>
                        <input
                          type="password"
                          className="app-input"
                          placeholder="Confirm new password"
                          value={confirmNewPassword}
                          onChange={(e) => {
                            setConfirmNewPassword(e.target.value);
                            if (passwordError) setPasswordError('');
                            if (passwordSuccess) setPasswordSuccess('');
                          }}
                          autoComplete="new-password"
                        />
                      </div>

                      {passwordError && (
                        <p className="text-[12.5px] text-red-600 dark:text-red-400">{passwordError}</p>
                      )}
                      {passwordSuccess && (
                        <p className="text-[12.5px] text-emerald-600 dark:text-emerald-400">
                          {passwordSuccess}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={passwordLoading}
                        className="app-btn-primary w-full justify-center h-10 text-[13.5px] disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {passwordLoading ? (
                          'Updating password…'
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            Update Password
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'data' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4">
                    <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
                      <Download className="w-4 h-4 text-slate-400" />
                      Export Your Data
                    </h3>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-3">Download your questions, quiz results, and analytics.</p>
                    <div className="space-y-2">
                      <button
                        className="app-btn-secondary w-full justify-center text-[13px]"
                        disabled={exportLoading.all}
                        onClick={async () => {
                          if (!user?.id) return;
                          setExportError('');
                          setExportLoading(prev => ({ ...prev, all: true }));
                          try {
                            const userId = user.id;
                            const [profileRow, questionsRows, quizzesRows, quizQuestionsRows, quizResponsesRows, calendarRows, statsRow] = await Promise.all([
                              supabase
                                .from('profiles')
                                .select('*')
                                .eq('user_id', userId)
                                .maybeSingle(),
                              supabase
                                .from('user_questions')
                                .select('*')
                                .eq('user_id', userId),
                              supabase
                                .from('quizzes')
                                .select('*')
                                .eq('user_id', userId),
                              supabase
                                .from('quiz_questions')
                                .select('*')
                                .eq('user_id', userId),
                              supabase
                                .from('quiz_responses')
                                .select('*')
                                .eq('user_id', userId),
                              supabase
                                .from('calendar_events')
                                .select('*')
                                .eq('user_id', userId),
                              supabase
                                .from('user_stats')
                                .select('*')
                                .eq('user_id', userId)
                                .maybeSingle(),
                            ]);

                            const payload = {
                              profile: profileRow.data || null,
                              user_questions: questionsRows.data || [],
                              quizzes: quizzesRows.data || [],
                              quiz_questions: quizQuestionsRows.data || [],
                              quiz_responses: quizResponsesRows.data || [],
                              calendar_events: calendarRows.data || [],
                              user_stats: statsRow.data || null,
                            };

                            const filename = `thinklytics_export_${new Date()
                              .toISOString()
                              .slice(0, 10)}.json`;
                            downloadJson(filename, JSON.stringify(payload, null, 2));
                          } catch (e) {
                            setExportError('Failed to export data. Please try again.');
                          } finally {
                            setExportLoading(prev => ({ ...prev, all: false }));
                          }
                        }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        {exportLoading.all ? 'Exporting…' : 'Export All Data (JSON)'}
                      </button>
                      <button
                        className="app-btn-secondary w-full justify-center text-[13px]"
                        disabled={exportLoading.questions}
                        onClick={async () => {
                          if (!user?.id) return;
                          setExportError('');
                          setExportLoading(prev => ({ ...prev, questions: true }));
                          try {
                            const { data, error } = await supabase
                              .from('user_questions')
                              .select('*')
                              .eq('user_id', user.id);
                            if (error) throw error;
                            const rows = data || [];
                            const headers = [
                              'id',
                              'section',
                              'domain',
                              'questiontext',
                              'correctanswer',
                              'difficulty',
                              'createdat',
                              'lastupdated',
                            ];
                            const csv = [
                              headers.join(','),
                              ...rows.map(row =>
                                headers
                                  .map((key) => {
                                    const raw = row[key] ?? '';
                                    const str = typeof raw === 'string' ? raw : JSON.stringify(raw);
                                    const escaped = str.replace(/"/g, '""');
                                    return `"${escaped}"`;
                                  })
                                  .join(',')
                              ),
                            ].join('\n');
                            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `thinklytics_questions_${new Date()
                              .toISOString()
                              .slice(0, 10)}.csv`;
                            document.body.appendChild(a);
                            a.click();
                            a.remove();
                            URL.revokeObjectURL(url);
                          } catch (e) {
                            setExportError('Failed to export questions. Please try again.');
                          } finally {
                            setExportLoading(prev => ({ ...prev, questions: false }));
                          }
                        }}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {exportLoading.questions ? 'Exporting…' : 'Export Questions (CSV)'}
                      </button>
                      <button
                        className="app-btn-secondary w-full justify-center text-[13px]"
                        disabled={exportLoading.analytics}
                        onClick={() => {
                          setExportError('');
                          setExportLoading(prev => ({ ...prev, analytics: true }));
                          try {
                            const analytics = {
                              statsOverview: stats,
                            };
                            const filename = `thinklytics_analytics_${new Date()
                              .toISOString()
                              .slice(0, 10)}.json`;
                            downloadJson(filename, JSON.stringify(analytics, null, 2));
                          } catch (e) {
                            setExportError('Failed to export analytics. Please try again.');
                          } finally {
                            setExportLoading(prev => ({ ...prev, analytics: false }));
                          }
                        }}
                      >
                        <Database className="w-3.5 h-3.5" />
                        {exportLoading.analytics ? 'Exporting…' : 'Export Analytics (JSON)'}
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4">
                    <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
                      <Upload className="w-4 h-4 text-slate-400" />
                      Import Data
                    </h3>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-3">Import questions and data from exported files.</p>
                    <div className="space-y-2">
                      <button className="app-btn-secondary w-full justify-center text-[13px]"><Upload className="w-3.5 h-3.5" />Import Questions (CSV)</button>
                      <button className="app-btn-secondary w-full justify-center text-[13px]"><Database className="w-3.5 h-3.5" />Import Data (JSON)</button>
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4">
                    <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white mb-1 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-slate-400" />
                      Privacy Settings
                    </h3>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-3">Control how your data is used.</p>
                    <div className="space-y-2.5">
                      {[
                        {
                          key: 'dataAnalytics',
                          label: 'Data Analytics',
                          desc: 'Allow anonymous usage analytics',
                        },
                        {
                          key: 'publicProfile',
                          label: 'Public Profile',
                          desc: 'Show profile in leaderboards',
                        },
                      ].map(({ key, label, desc }) => (
                        <div
                          key={key}
                          className="flex items-center justify-between p-3 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-lg"
                        >
                          <div>
                            <p className="text-[13.5px] font-medium text-slate-800 dark:text-slate-200">
                              {label}
                            </p>
                            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                              {desc}
                            </p>
                          </div>
                          <Toggle
                            checked={userData.privacy?.[key]}
                            onChange={() =>
                              setUserData(prev => {
                                const next = {
                                  ...prev,
                                  privacy: {
                                    ...(prev.privacy || {
                                      dataAnalytics: true,
                                      publicProfile: false,
                                    }),
                                    [key]: !prev.privacy?.[key],
                                  },
                                };
                                void persistAccountSettings(next);
                                return next;
                              })
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Destructive actions — clearly isolated */}
                  <div className="bg-red-50/50 dark:bg-red-500/[0.05] border border-red-100 dark:border-red-500/[0.15] rounded-xl p-4">
                    <h3 className="text-[14px] font-semibold text-red-700 dark:text-red-400 mb-1 flex items-center gap-2">
                      <Trash2 className="w-4 h-4" />
                      Danger Zone
                    </h3>
                    <p className="text-[13px] text-red-600/70 dark:text-red-400/70 mb-3">These actions are permanent and cannot be undone.</p>
                    <div className="space-y-2">
                      <button
                        className="app-btn-danger w-full justify-center text-[13px]"
                        disabled={deleteLoading}
                        onClick={async () => {
                          if (!user?.id) return;
                          const confirmDelete = window.confirm(
                            'This will permanently delete all of your quiz history (logged questions). This cannot be undone. Continue?'
                          );
                          if (!confirmDelete) return;
                          setDeleteError('');
                          setDeleteLoading(true);
                          try {
                            const { error } = await supabase
                              .from('user_questions')
                              .delete()
                              .eq('user_id', user.id);
                            if (error) throw error;
                          } catch (e) {
                            setDeleteError('Failed to delete quiz history. Please try again.');
                          } finally {
                            setDeleteLoading(false);
                          }
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {deleteLoading ? 'Deleting…' : 'Delete All Quiz History'}
                      </button>
                      <button
                        className="app-btn-danger w-full justify-center text-[13px]"
                        disabled={deleteLoading}
                        onClick={async () => {
                          if (!user?.id) return;
                          const confirmDelete = window.confirm(
                            'This will permanently delete your Thinklytics data (questions, stats, settings). Your login account will remain, but this workspace will be reset. Continue?'
                          );
                          if (!confirmDelete) return;
                          setDeleteError('');
                          setDeleteLoading(true);
                          try {
                            const userId = user.id;
                            await Promise.all([
                              supabase.from('user_questions').delete().eq('user_id', userId),
                              supabase.from('quizzes').delete().eq('user_id', userId),
                              supabase.from('quiz_responses').delete().eq('user_id', userId),
                              supabase.from('calendar_events').delete().eq('user_id', userId),
                              supabase.from('profiles').delete().eq('user_id', userId),
                              supabase.from('user_stats').delete().eq('user_id', userId),
                              supabase.from('admins').delete().eq('user_id', userId).catch(() => {}),
                            ]);
                            await signOut();
                          } catch (e) {
                            setDeleteError('Failed to delete account data. Please try again.');
                          } finally {
                            setDeleteLoading(false);
                          }
                        }}
                      >
                        <AlertCircle className="w-3.5 h-3.5" />
                        {deleteLoading ? 'Deleting…' : 'Delete Account'}
                      </button>
                      {deleteError && (
                        <p className="text-[12.5px] text-red-600 dark:text-red-400">{deleteError}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-3">
                <div className="mb-4">
                  <h3 className="text-[14px] font-semibold text-slate-900 dark:text-white">Notification Preferences</h3>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">Choose which notifications you'd like to receive.</p>
                </div>
                {[
                  { key: 'email', label: 'Email Notifications', desc: 'Receive updates about your progress via email' },
                  { key: 'weekly', label: 'Weekly Progress Reports', desc: 'Get weekly summaries of your study progress' },
                  { key: 'achievements', label: 'Achievement Notifications', desc: 'Get notified when you unlock achievements' },
                  { key: 'reminders', label: 'Study Reminders', desc: 'Receive gentle reminders to study' },
                ].map(({ key, label, desc }) => (
                  <div key={key} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-700/60 rounded-xl">
                    <div>
                      <p className="text-[14px] font-medium text-slate-800 dark:text-slate-200">{label}</p>
                      <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">{desc}</p>
                    </div>
                    <Toggle checked={userData.notifications[key]} onChange={() => handleNotificationToggle(key)} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
      </div>
    </div>
  );
};

export default AccountPage; 