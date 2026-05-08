import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import { supabase } from '../lib/supabaseClient';
import NewtonsCradle from '../components/ui/NewtonsCradle';
import { validatePasswordChange, MIN_PASSWORD_LENGTH } from '../lib/passwordValidation';
import { AccountToggle } from '../components/account/AccountToggle';

import {
  Mail,
  Save,
  Settings,
  Bell,
  Download,
  Upload,
  Eye,
  EyeOff,
  Lock,
  Clock,
  Database,
  FileText,
  LayoutDashboard,
} from 'lucide-react';

const MS_PER_DAY = 86400000;

// Session-scoped caches to prevent refetch loops when switching pages.
const accountSettingsCache = new Map(); // userId -> { userDataPartial, settingsDraftName }
const accountOverviewStatsCache = new Map(); // userId -> stats

function startOfLocalDayMs(isoOrDate) {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function uniqueSortedStudyDays(completedRows) {
  const s = new Set();
  for (const q of completedRows) {
    const ms = startOfLocalDayMs(q.completed_at || q.created_at);
    if (ms != null) s.add(ms);
  }
  return Array.from(s).sort((a, b) => a - b);
}

/** @param {number[]} sortedDayMs */
function streakMetricsFromDays(sortedDayMs) {
  if (!sortedDayMs.length) return { currentStreak: 0, bestStreak: 0 };
  let run = 1;
  let best = 1;
  for (let i = 1; i < sortedDayMs.length; i++) {
    const diff = (sortedDayMs[i] - sortedDayMs[i - 1]) / MS_PER_DAY;
    if (diff === 1) run += 1;
    else {
      best = Math.max(best, run);
      run = 1;
    }
  }
  best = Math.max(best, run);

  const todayStart = startOfLocalDayMs(new Date());
  const yestStart = todayStart - MS_PER_DAY;
  const last = sortedDayMs[sortedDayMs.length - 1];
  let currentStreak = 0;
  if (last === todayStart || last === yestStart) {
    currentStreak = 1;
    for (let i = sortedDayMs.length - 2; i >= 0; i--) {
      if ((sortedDayMs[i + 1] - sortedDayMs[i]) / MS_PER_DAY === 1) currentStreak += 1;
      else break;
    }
  }
  return { currentStreak, bestStreak: best };
}

const AccountPage = ({ onBack }) => {
  const { user, signOut } = useAuth();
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
  const [settingsDraft, setSettingsDraft] = useState({
    name: '',
  });
  const [settingsSuccess, setSettingsSuccess] = useState('');
  const prevTabRef = useRef('overview');
  const [showPassword, setShowPassword] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  /** Overview metrics: `totalStudyTime` is total minutes in completed quizzes (matches Analytics). */
  const [stats, setStats] = useState({
    questionsLogged: 0,
    quizzesCompleted: 0,
    averageScore: 0,
    totalStudyTime: 0,
    currentStreak: 0,
    bestStreak: 0,
    accuracyRate: 0,
    improvementRate: 0,
    hasPerfectScore: false,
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

  const fetchAllRowsPaged = async (table, columns, userId, pageSize = 200) => {
    const rows = [];
    let offset = 0;
    while (true) {
      const end = offset + pageSize - 1;
      const { data, error } = await supabase
        .from(table)
        .select(columns)
        .eq('user_id', userId)
        .range(offset, end);
      if (error) throw error;
      const chunk = Array.isArray(data) ? data : [];
      rows.push(...chunk);
      if (chunk.length < pageSize) break;
      offset += pageSize;
    }
    return rows;
  };

  /** Writes profiles.settings + display_name. Does not manage settingsSaving (caller decides). */
  const persistAccountSettings = async (nextUserData) => {
    if (!user?.id) return false;
    setSettingsError('');
    try {
      const payload = {
        timezone: nextUserData.timezone,
        language: nextUserData.language,
        notifications: nextUserData.notifications,
        privacy: nextUserData.privacy,
      };
      const { error } = await supabase.from('profiles').upsert(
        [
          {
            user_id: user.id,
            display_name: nextUserData.name?.trim() || user.email?.split('@')[0] || 'User',
            settings: payload,
          },
        ],
        { onConflict: 'user_id' },
      );
      if (error) {
        setSettingsError(error.message || 'Failed to save account settings.');
        return false;
      }
      return true;
    } catch (e) {
      setSettingsError('Failed to save account settings.');
      return false;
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
      const cached = accountSettingsCache.get(user.id);
      if (cached) {
        setUserData((prev) => ({ ...prev, ...cached.userDataPartial }));
        setSettingsDraft((d) => ({ ...d, name: cached.settingsDraftName }));
        return;
      }
      try {
        const { data: row, error } = await supabase
          .from('profiles')
          .select('display_name, settings')
          .eq('user_id', user.id)
          .maybeSingle();
        if (error) return;
        const data = row?.settings && typeof row.settings === 'object' ? row.settings : {};
        const profileName =
          (typeof row?.display_name === 'string' && row.display_name.trim()) ||
          user.user_metadata?.name ||
          user.email?.split('@')[0] ||
          'User';
        setUserData((prev) => ({
          ...prev,
          name: profileName,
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
        setSettingsDraft((d) => ({ ...d, name: profileName }));
        accountSettingsCache.set(user.id, {
          userDataPartial: {
            name: profileName,
            timezone: data.timezone || undefined,
            language: data.language || undefined,
            notifications: data.notifications || undefined,
            privacy: data.privacy || undefined,
          },
          settingsDraftName: profileName,
        });
      } catch {
        // ignore load errors for account settings
      }
    };
    loadAccountSettings();
  }, [user?.id, user?.email, user?.user_metadata?.name]);

  // Overview stats from Supabase (same sources as Analytics: seconds → minutes for time).
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    const uid = user.id;

    (async () => {
      const cached = accountOverviewStatsCache.get(uid);
      if (cached) {
        setStats(cached);
        return;
      }
      const [
        uqCountRes,
        quizzesRes,
        gradedTotalRes,
        gradedCorrectRes,
      ] = await Promise.all([
        supabase.from('user_questions').select('id', { count: 'exact', head: true }).eq('user_id', uid),
        supabase
          .from('quizzes')
          .select('score,time_spent_seconds,status,completed_at,created_at')
          .eq('user_id', uid)
          .eq('status', 'completed'),
        supabase
          .from('quiz_responses')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', uid)
          .not('is_correct', 'is', null),
        supabase
          .from('quiz_responses')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', uid)
          .eq('is_correct', true)
          .not('is_correct', 'is', null),
      ]);

      if (cancelled) return;

      const completed = quizzesRes.data || [];
      const n = completed.length;
      const avgScore =
        n > 0
          ? Math.round(
              completed.reduce((sum, q) => sum + (Number(q.score) || 0), 0) / n
            )
          : 0;
      const totalStudyMinutes = Math.round(
        completed.reduce((sum, q) => sum + (Number(q.time_spent_seconds) || 0), 0) / 60
      );

      const totalGraded = gradedTotalRes.count ?? 0;
      const correctGraded = gradedCorrectRes.count ?? 0;
      const accuracyRate =
        totalGraded > 0 ? Math.round((correctGraded / totalGraded) * 100) : 0;

      const byDate = [...completed].sort(
        (a, b) =>
          new Date(a.completed_at || a.created_at).getTime() -
          new Date(b.completed_at || b.created_at).getTime()
      );
      const scores = byDate.map((q) => Number(q.score) || 0);
      const last5 = scores.slice(-5);
      const prev5 = scores.slice(-10, -5);
      const recentAvg = last5.length ? last5.reduce((a, b) => a + b, 0) / last5.length : 0;
      const olderAvg = prev5.length ? prev5.reduce((a, b) => a + b, 0) / prev5.length : 0;
      const improvementRate =
        olderAvg > 0 ? Math.round(((recentAvg - olderAvg) / olderAvg) * 100) : 0;

      const dayMs = uniqueSortedStudyDays(completed);
      const { currentStreak, bestStreak } = streakMetricsFromDays(dayMs);

      const hasPerfectScore = completed.some((q) => Number(q.score) === 100);

      const nextStats = {
        questionsLogged: uqCountRes.count ?? 0,
        quizzesCompleted: n,
        averageScore: avgScore,
        totalStudyTime: totalStudyMinutes,
        currentStreak,
        bestStreak,
        accuracyRate,
        improvementRate,
        hasPerfectScore,
      };
      setStats(nextStats);
      accountOverviewStatsCache.set(uid, nextStats);
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const getRealAchievements = () => {
    const achievements = [];

    if (stats.hasPerfectScore) {
      achievements.push({
        id: 'perfect-score',
        title: 'Perfect score',
        description: 'You have completed at least one quiz at 100%.',
        unlocked: true,
      });
    }

    if (stats.currentStreak >= 7) {
      achievements.push({
        id: 'week-streak',
        title: 'Week streak',
        description: `${stats.currentStreak} consecutive days with a completed quiz.`,
        unlocked: true,
      });
    }

    if (stats.bestStreak >= 30) {
      achievements.push({
        id: 'month-streak',
        title: 'Deep streak',
        description: `Best run: ${stats.bestStreak} days in a row.`,
        unlocked: true,
      });
    }

    if (stats.questionsLogged >= 100) {
      achievements.push({
        id: 'question-master',
        title: 'Question bank depth',
        description: `${stats.questionsLogged}+ questions saved in your bank.`,
        unlocked: true,
      });
    } else if (stats.questionsLogged >= 50) {
      achievements.push({
        id: 'question-apprentice',
        title: 'Growing bank',
        description: `${stats.questionsLogged} questions in your bank.`,
        unlocked: true,
      });
    }

    if (stats.quizzesCompleted >= 50) {
      achievements.push({
        id: 'quiz-master',
        title: 'Quiz regular',
        description: `${stats.quizzesCompleted} completed quizzes.`,
        unlocked: true,
      });
    } else if (stats.quizzesCompleted >= 10) {
      achievements.push({
        id: 'quiz-enthusiast',
        title: 'Quiz momentum',
        description: `${stats.quizzesCompleted} completed quizzes.`,
        unlocked: true,
      });
    }

    if (stats.accuracyRate >= 90) {
      achievements.push({
        id: 'accuracy-master',
        title: 'High accuracy',
        description: `${stats.accuracyRate}% correct on graded quiz responses.`,
        unlocked: true,
      });
    } else if (stats.accuracyRate >= 80) {
      achievements.push({
        id: 'accuracy-expert',
        title: 'Solid accuracy',
        description: `${stats.accuracyRate}% correct on graded quiz responses.`,
        unlocked: true,
      });
    }

    if (stats.improvementRate > 0) {
      achievements.push({
        id: 'improvement',
        title: 'Recent lift',
        description: `Recent quiz scores are about ${stats.improvementRate}% higher than the prior stretch.`,
        unlocked: true,
      });
    }

    if (achievements.length === 0) {
      achievements.push({
        id: 'first-quiz',
        title: 'First steps',
        description: 'Complete a quiz to start filling this list.',
        unlocked: false,
      });
    }

    return achievements.slice(0, 4);
  };

  useEffect(() => {
    if (activeTab === 'settings' && prevTabRef.current !== 'settings') {
      setSettingsDraft({
        name: userData.name,
      });
      setSettingsSuccess('');
    }
    prevTabRef.current = activeTab;
  }, [activeTab, userData.name]);

  const settingsDirty = settingsDraft.name.trim() !== (userData.name || '').trim();

  const handleSaveSettings = async () => {
    if (!user?.id) return;
    setSettingsError('');
    setSettingsSuccess('');
    setSettingsSaving(true);
    try {
      const displayName =
        settingsDraft.name?.trim() || user.email?.split('@')[0] || 'User';
      const merged = {
        ...userData,
        name: displayName,
      };

      const { error: authErr } = await supabase.auth.updateUser({
        data: {
          name: displayName,
          display_name: displayName,
          full_name: displayName,
        },
      });
      if (authErr) {
        setSettingsError(authErr.message || 'Could not update your display name.');
        return;
      }

      const ok = await persistAccountSettings(merged);
      if (!ok) return;

      setUserData(merged);
      setSettingsDraft({
        name: displayName,
      });
      setSettingsSuccess('Your profile settings were saved.');
    } catch (e) {
      setSettingsError('Something went wrong while saving. Please try again.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleResetSettingsForm = () => {
    setSettingsDraft({
      name: userData.name,
    });
    setSettingsError('');
    setSettingsSuccess('');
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

  const handleNotificationToggle = (type, nextVal) => {
    setUserData((prev) => {
      const next = {
        ...prev,
        notifications: {
          ...prev.notifications,
          [type]: nextVal,
        },
      };
      void persistAccountSettings(next);
      return next;
    });
  };

  const formatTime = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  if (!user) {
    return (
      <div
        className="relative flex h-full items-center justify-center"
        style={{ background: 'var(--cream)' }}
      >
        <NewtonsCradle size="lg" text="Loading account…" />
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'data', label: 'Data', icon: Database },
    { id: 'notifications', label: 'Notifications', icon: Bell }
  ];

  return (
    <div
      className="relative w-full min-w-0 max-md:h-auto max-md:min-h-0 max-md:overflow-visible md:flex md:h-full md:min-h-0 md:flex-col md:overflow-hidden"
      style={{ background: 'var(--cream)' }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[min(420px,55vh)] bg-gradient-to-b from-[color-mix(in_srgb,var(--accent)_10%,var(--cream))] to-transparent max-md:hidden"
        aria-hidden
      />
      <div className="relative z-10 mx-auto flex w-full min-w-0 max-w-[1120px] flex-col max-md:flex-none max-md:pb-10 md:h-full md:min-h-0 md:flex-1 px-[var(--shell-pad-x)] pb-3 pt-[var(--shell-pad-y)]">
        <header className="mb-4 shrink-0 border-b border-[var(--line)] pb-4 md:mb-3 md:pb-3">
          <p className="app-eyebrow text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">Workspace</p>
          <h1 className="font-[family-name:var(--font-display)] text-[clamp(24px,3vw,34px)] font-light tracking-tight text-[var(--ink)] md:text-[clamp(22px,2.4vw,30px)]">
            Account &amp; <em className="not-italic text-[var(--accent)]">preferences</em>
          </h1>
          <p className="mt-2 max-w-[60ch] text-[13px] leading-relaxed text-[var(--muted)] md:mt-1.5 md:max-w-[52ch] md:text-[12px]">
            Your profile, study data controls, and how Thinklytics keeps in touch — organized in one place.
          </p>
        </header>

        <section
          className="mb-4 shrink-0 overflow-hidden rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_22%,var(--cream))] shadow-[0_20px_50px_rgba(11,11,10,0.07)] md:mb-3"
          aria-label="Profile summary"
        >
          <div className="flex flex-col gap-4 p-5 md:gap-3 md:p-4 lg:px-6">
            <div className="flex w-full min-w-0 items-start gap-4 sm:gap-5">
              <div
                className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--paper-warm)] font-[family-name:var(--font-display)] text-[26px] font-light text-[var(--accent)] md:h-[56px] md:w-[56px] md:text-[22px]"
                aria-hidden
              >
                {userData.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5 md:space-y-1">
                <h2 className="font-[family-name:var(--font-display)] text-[20px] font-light tracking-tight text-[var(--ink)] md:text-[18px]">
                  {userData.name}
                </h2>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden />
                    <span className="truncate text-[var(--ink-soft)]">{userData.email}</span>
                  </span>
                  <span className="hidden text-[var(--line)] sm:inline" aria-hidden>
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden />
                    Member since <time dateTime={user?.created_at}>{userData.joinDate}</time>
                  </span>
                </div>
                <p className="text-[12.5px] leading-relaxed text-[var(--muted)] md:text-[12px]">
                  Signed-in learner · adjust your display name and preferences in the{' '}
                  <button
                    type="button"
                    className="font-medium text-[var(--accent)] underline decoration-[color-mix(in_srgb,var(--accent)_35%,transparent)] underline-offset-2 transition-colors hover:decoration-[var(--accent)]"
                    onClick={() => setActiveTab('settings')}
                  >
                    Settings
                  </button>{' '}
                  tab.
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--cream)] shadow-[0_16px_40px_rgba(11,11,10,0.05)] max-md:grow-0 max-md:overflow-visible md:min-h-0 md:flex-1">
          <nav
            className="flex shrink-0 overflow-x-auto overflow-y-hidden border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_65%,var(--cream))] px-0.5 sm:px-2 [scrollbar-width:thin]"
            aria-label="Account sections"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex min-h-[48px] min-w-0 flex-1 shrink-0 basis-0 flex-col items-center justify-center gap-0.5 px-2 py-2.5 text-center text-[11px] font-medium leading-tight transition-colors sm:flex-none sm:flex-row sm:gap-2 sm:px-5 sm:py-3 sm:text-[13px] ${
                    active
                      ? 'text-[var(--ink)]'
                      : 'text-[var(--muted)] hover:bg-[color-mix(in_srgb,var(--cream)_80%,transparent)] hover:text-[var(--ink)]'
                  }`}
                >
                  {active ? (
                    <span
                      className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--accent)] sm:inset-x-4"
                      aria-hidden
                    />
                  ) : null}
                  <Icon className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${active ? 'text-[var(--accent)]' : ''}`} aria-hidden />
                  <span className="max-w-[5.5rem] break-words sm:max-w-none sm:whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="w-full min-w-0 p-4 max-md:block max-md:overflow-visible sm:p-5 md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-contain md:p-5 lg:p-6">
            {activeTab === 'overview' && (
              <div className="space-y-8">
                <div>
                  <h2 className="font-[family-name:var(--font-display)] text-[20px] font-light tracking-tight text-[var(--ink)]">
                    Study snapshot
                  </h2>
                  <p className="mt-1 max-w-[56ch] text-[13px] text-[var(--muted)]">
                    Numbers below are read directly from your Thinklytics data (question bank, completed quizzes, and
                    graded responses).
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                  {[
                    { label: 'Questions in bank', value: stats.questionsLogged },
                    { label: 'Quizzes completed', value: stats.quizzesCompleted },
                    { label: 'Average score', value: `${stats.averageScore}%` },
                    { label: 'Time in quizzes', value: formatTime(stats.totalStudyTime) },
                  ].map(({ label, value }) => (
                    <div
                      key={label}
                      className="group relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_18%,var(--cream))] p-4 shadow-[0_10px_30px_rgba(11,11,10,0.04)] transition-shadow hover:shadow-[0_14px_36px_rgba(11,11,10,0.07)] md:rounded-xl md:p-3"
                    >
                      <div
                        className="absolute inset-y-0 left-0 w-1 bg-[var(--accent)] opacity-70 transition-opacity group-hover:opacity-100"
                        aria-hidden
                      />
                      <div className="pl-2.5 md:pl-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)] md:text-[9px]">
                          {label}
                        </span>
                        <p className="mt-2 font-[family-name:var(--font-display)] text-[26px] font-light tabular-nums tracking-tight text-[var(--ink)] sm:text-[28px] md:mt-1 md:text-[20px]">
                          {value}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 items-stretch gap-6 md:min-h-0 md:flex-1 md:grid md:grid-cols-12 md:gap-3 md:overflow-hidden">
                  <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_38%,var(--cream))] p-6 shadow-sm md:col-span-7 md:rounded-xl md:p-3.5">
                    <div className="mb-3 shrink-0 border-b border-[var(--line)] pb-3 md:mb-2 md:pb-2">
                      <h3 className="font-[family-name:var(--font-display)] text-[18px] font-light text-[var(--ink)] md:text-[15px]">
                        Performance
                      </h3>
                      <p className="mt-0.5 text-[12px] text-[var(--muted)] md:text-[10.5px]">
                        Same quiz rows as Analytics.
                      </p>
                    </div>
                    <div className="min-h-0 flex-1 divide-y divide-[var(--line)] overflow-hidden">
                      {[
                        { label: 'Accuracy (graded responses)', value: `${stats.accuracyRate}%`, tone: 'ink' },
                        {
                          label: 'Recent vs prior quizzes',
                          value: `${stats.improvementRate >= 0 ? '+' : ''}${stats.improvementRate}%`,
                          tone: stats.improvementRate >= 0 ? 'accent' : 'warn',
                        },
                        { label: 'Current streak', value: `${stats.currentStreak} days`, tone: 'ink' },
                        { label: 'Best streak', value: `${stats.bestStreak} days`, tone: 'ink' },
                      ].map(({ label, value, tone }) => (
                        <div key={label} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 md:py-2">
                          <span className="text-[13px] text-[var(--muted)] md:text-[11.5px]">{label}</span>
                          <span
                            className={`text-[13px] font-semibold tabular-nums md:text-[11.5px] ${
                              tone === 'accent'
                                ? 'text-[var(--accent)]'
                                : tone === 'warn'
                                  ? 'text-[color-mix(in_srgb,#9A3412_90%,var(--ink))]'
                                  : 'text-[var(--ink)]'
                            }`}
                          >
                            {value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_12%,var(--cream))] p-6 shadow-sm md:col-span-5 md:rounded-xl md:p-3.5">
                    <div className="mb-3 shrink-0 border-b border-[var(--line)] pb-3 md:mb-2 md:pb-2">
                      <h3 className="font-[family-name:var(--font-display)] text-[18px] font-light text-[var(--ink)] md:text-[15px]">
                        Highlights
                      </h3>
                      <p className="mt-0.5 text-[12px] text-[var(--muted)] md:text-[10.5px]">From your current stats.</p>
                    </div>
                    <ul className="min-h-0 flex-1 space-y-0 divide-y divide-[var(--line)] overflow-hidden">
                      {getRealAchievements().map((achievement) => (
                        <li
                          key={achievement.id}
                          className={`flex gap-2.5 py-2.5 first:pt-0 md:py-2 ${!achievement.unlocked ? 'opacity-55' : ''}`}
                        >
                          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--accent)] md:mt-1" aria-hidden />
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium leading-snug text-[var(--ink)] md:text-[11.5px]">
                              {achievement.title}
                            </p>
                            <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--muted)] md:text-[10.5px]">
                              {achievement.description}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-8 max-md:space-y-8 md:space-y-4 md:overflow-hidden md:pb-0">
                <div className="flex flex-col gap-2 border-b border-[var(--line)] pb-4 max-md:pb-6 md:flex-row md:items-end md:justify-between md:pb-3">
                  <div>
                    <h2 className="font-[family-name:var(--font-display)] text-[20px] font-light tracking-tight text-[var(--ink)] md:text-[17px]">
                      Settings
                    </h2>
                    <p className="mt-1 max-w-[52ch] text-[13px] text-[var(--muted)] md:text-[12px]">
                      Display name, email, sound, and password.
                    </p>
                  </div>
                  {settingsDirty ? (
                    <span className="inline-flex items-center rounded-full border border-[color-mix(in_srgb,var(--accent)_30%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_8%,var(--cream))] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent)]">
                      Unsaved changes
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 items-stretch gap-8 md:grid-cols-2 md:gap-5">
                  <div className="flex min-h-0 flex-col">
                    <div className="flex flex-1 flex-col rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_40%,var(--cream))] p-6 md:rounded-xl md:p-4">
                      <h3 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)] md:text-[11px]">
                        Identity
                      </h3>
                      <div className="mt-4 space-y-4 md:mt-3 md:space-y-3">
                        <div>
                          <label className="app-label" htmlFor="account-display-name">
                            Display name
                          </label>
                          <input
                            id="account-display-name"
                            type="text"
                            autoComplete="nickname"
                            value={settingsDraft.name}
                            onChange={(e) => setSettingsDraft((d) => ({ ...d, name: e.target.value }))}
                            className="app-input w-full"
                            placeholder="Your name as shown in Thinklytics"
                          />
                          <p className="mt-1 text-[11.5px] text-[var(--muted)] md:text-[11px]">
                            Saved to your profile and sign-in metadata.
                          </p>
                        </div>

                        <div>
                          <label className="app-label">Email</label>
                          <div className="flex min-h-[44px] items-center rounded-sm border border-[var(--line)] bg-[color-mix(in_srgb,var(--muted)_06%,var(--cream))] px-3.5 text-[14px] text-[var(--muted)] md:min-h-[40px] md:text-[13px]">
                            {userData.email}
                          </div>
                          <p className="mt-1 text-[11.5px] text-[var(--muted)] md:text-[11px]">Read-only.</p>
                        </div>

                        <div className="rounded-xl border border-[var(--line)] bg-[var(--cream)] p-3.5 md:p-3">
                          <div className="flex items-center justify-between gap-4">
                            <div className="min-w-0">
                              <p className="text-[14px] font-medium text-[var(--ink)] md:text-[13px]">Sound effects</p>
                              <p className="mt-0.5 text-[11.5px] text-[var(--muted)] md:text-[11px]">
                                Quiz feedback on this device.
                              </p>
                            </div>
                            <AccountToggle
                              checked={soundEnabled}
                              onChange={(v) => {
                                if (v !== soundEnabled) toggleSound();
                              }}
                              label="Toggle sound effects"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-col gap-2 border-t border-[var(--line)] pt-5 md:mt-4 md:flex-row md:items-center md:gap-2 md:pt-4">
                        <button
                          type="button"
                          className="app-btn-primary justify-center md:min-h-0 md:px-4 md:py-2 md:text-[13px]"
                          disabled={settingsSaving || !settingsDirty}
                          onClick={handleSaveSettings}
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden />
                          {settingsSaving ? 'Saving…' : 'Save changes'}
                        </button>
                        <button
                          type="button"
                          className="app-btn-secondary justify-center md:min-h-0 md:px-4 md:py-2 md:text-[13px]"
                          disabled={settingsSaving || !settingsDirty}
                          onClick={handleResetSettingsForm}
                        >
                          Reset
                        </button>
                      </div>
                      {settingsError ? (
                        <p className="mt-2 text-[13px] text-[color-mix(in_srgb,#9A3412_92%,var(--ink))]" role="alert">
                          {settingsError}
                        </p>
                      ) : null}
                      {settingsSuccess ? (
                        <p className="mt-2 text-[13px] text-[var(--accent)]" role="status">
                          {settingsSuccess}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex min-h-0 flex-col">
                    <div className="flex flex-1 flex-col rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_10%,var(--cream))] p-6 md:rounded-xl md:p-4">
                      <div className="mb-5 flex items-center gap-2 border-b border-[var(--line)] pb-4">
                        <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden />
                        <h3 className="font-[family-name:var(--font-display)] text-[18px] font-light text-[var(--ink)]">
                          Password
                        </h3>
                      </div>
                    <form className="flex flex-1 flex-col gap-4" onSubmit={handleChangePassword}>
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
                            className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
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

                      <div className="min-h-8 flex-1 max-md:min-h-[48px] md:min-h-0 md:flex-none" aria-hidden />

                      {passwordError && (
                        <p className="text-[12.5px] text-[color-mix(in_srgb,#9A3412_92%,var(--ink))]" role="alert">
                          {passwordError}
                        </p>
                      )}
                      {passwordSuccess && (
                        <p className="text-[12.5px] text-[var(--accent)]" role="status">
                          {passwordSuccess}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={passwordLoading}
                        className="app-btn-primary mt-auto h-10 w-full justify-center text-[13.5px] disabled:cursor-not-allowed disabled:opacity-60"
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
              </div>
            )}

            {activeTab === 'data' && (
              <div className="space-y-8 md:space-y-4 md:overflow-hidden">
                <div>
                  <h2 className="font-[family-name:var(--font-display)] text-[20px] font-light tracking-tight text-[var(--ink)] md:text-[17px]">
                    Data
                  </h2>
                  <p className="mt-1 max-w-[60ch] text-[13px] text-[var(--muted)] md:text-[12px]">
                    Export or import your workspace (questions, quizzes, calendar, analytics snapshot).
                  </p>
                </div>

                {exportError ? (
                  <p className="rounded-xl border border-[color-mix(in_srgb,var(--accent-red,#b42318)_35%,var(--line))] bg-[color-mix(in_srgb,var(--accent-red,#b42318)_08%,var(--cream))] px-4 py-3 text-[13px] text-[var(--accent-red,#8b1a1a)]" role="alert">
                    {exportError}
                  </p>
                ) : null}

                <div className="grid grid-cols-1 gap-6 md:gap-4 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--cream)] p-6 shadow-sm">
                    <div className="mb-4 flex items-center gap-2">
                      <Download className="h-4 w-4 text-[var(--accent)]" aria-hidden />
                      <h3 className="text-[15px] font-semibold text-[var(--ink)]">Export</h3>
                    </div>
                    <p className="mb-4 text-[13px] leading-relaxed text-[var(--muted)]">
                      Download a portable copy of your questions, quizzes, calendar, and analytics snapshot.
                    </p>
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
                            const { data: profileData } = await supabase
                              .from('profiles')
                              .select('user_id,display_name,avatar_url,settings,created_at,updated_at')
                              .eq('user_id', userId)
                              .maybeSingle();
                            const questionsData = await fetchAllRowsPaged(
                              'user_questions',
                              'id,user_id,origin,section,domain,questiontype,passagetext,questiontext,answerchoices,correctanswer,explanation,difficulty,hidden,createdat,lastupdated,passage_image_path,explanation_image_path',
                              userId,
                            );
                            const quizzesData = await fetchAllRowsPaged(
                              'quizzes',
                              'id,user_id,legacy_quiz_id,quiz_number,status,planned_for,started_at,completed_at,last_saved_at,score,total_questions,correct_count,time_spent_seconds,metadata,created_at,updated_at,ai_analysis_json',
                              userId,
                            );
                            const quizQuestionsData = await fetchAllRowsPaged(
                              'quiz_questions',
                              'id,quiz_id,user_id,question_id,question_source,position,question_snapshot,created_at',
                              userId,
                            );
                            const quizResponsesData = await fetchAllRowsPaged(
                              'quiz_responses',
                              'id,user_id,quiz_id,quiz_question_id,question_id,question_source,user_answer,correct_answer,is_correct,answered_at,time_spent_seconds,metadata',
                              userId,
                            );
                            const calendarData = await fetchAllRowsPaged(
                              'calendar_events',
                              'id,user_id,legacy_event_id,title,event_type,start_at,end_at,linked_quiz_id,metadata,created_at,updated_at',
                              userId,
                            );
                            const { data: statsData } = await supabase
                              .from('user_stats')
                              .select('user_id,points,rank,questions_added,quizzes_completed,edits,high_scores,daily_logins,streak_days,last_login,created_at')
                              .eq('user_id', userId)
                              .maybeSingle();

                            const payload = {
                              profile: profileData || null,
                              user_questions: questionsData,
                              quizzes: quizzesData,
                              quiz_questions: quizQuestionsData,
                              quiz_responses: quizResponsesData,
                              calendar_events: calendarData,
                              user_stats: statsData || null,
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
                              .select('id,section,domain,questiontext,correctanswer,difficulty,createdat,lastupdated')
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

                  <div className="rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--paper-warm)_35%,var(--cream))] p-6 shadow-sm">
                    <div className="mb-4 flex items-center gap-2">
                      <Upload className="h-4 w-4 text-[var(--accent)]" aria-hidden />
                      <h3 className="text-[15px] font-semibold text-[var(--ink)]">Import</h3>
                    </div>
                    <p className="mb-4 text-[13px] leading-relaxed text-[var(--muted)]">
                      Restore from CSV or JSON backups when you migrate devices or recover data.
                    </p>
                    <div className="space-y-2">
                      <button className="app-btn-secondary w-full justify-center text-[13px]"><Upload className="w-3.5 h-3.5" />Import Questions (CSV)</button>
                      <button className="app-btn-secondary w-full justify-center text-[13px]"><Database className="w-3.5 h-3.5" />Import Data (JSON)</button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-8 md:space-y-4">
                <div>
                  <h2 className="font-[family-name:var(--font-display)] text-[20px] font-light tracking-tight text-[var(--ink)]">
                    Notifications
                  </h2>
                  <p className="mt-1 max-w-[56ch] text-[13px] text-[var(--muted)]">
                    Choose what we may email you about. Preferences sync to your profile.
                  </p>
                </div>
                <div className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--cream)]">
                  {[
                    {
                      key: 'email',
                      label: 'Product & progress email',
                      desc: 'Occasional updates about your study activity and product news.',
                    },
                    {
                      key: 'weekly',
                      label: 'Weekly digest',
                      desc: 'A concise summary of quizzes completed and trends.',
                    },
                    {
                      key: 'achievements',
                      label: 'Achievements',
                      desc: 'Heads-up when you cross milestones or streaks.',
                    },
                    {
                      key: 'reminders',
                      label: 'Study reminders',
                      desc: 'Gentle nudges on days you usually practice.',
                    },
                  ].map(({ key, label, desc }) => (
                    <div
                      key={key}
                      className="flex flex-col gap-4 p-5 transition-colors hover:bg-[color-mix(in_srgb,var(--paper-warm)_40%,var(--cream))] sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-medium text-[var(--ink)]">{label}</p>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--muted)]">{desc}</p>
                      </div>
                      <div className="shrink-0 self-end sm:self-center">
                        <AccountToggle
                          checked={Boolean(userData.notifications[key])}
                          onChange={(v) => handleNotificationToggle(key, v)}
                          label={label}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AccountPage; 