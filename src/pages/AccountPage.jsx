import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { routes } from '../app/routes';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import { supabase } from '../lib/supabaseClient';
import NewtonsCradle from '../components/ui/NewtonsCradle';
import { validatePasswordChange, MIN_PASSWORD_LENGTH } from '../lib/passwordValidation';
import { AccountToggle } from '../components/account/AccountToggle';
import {
  uploadProfileAvatar,
  removeProfileAvatar,
  resolveProfileAvatarUrl,
  notifyProfileAvatarUpdated,
  BIO_MAX,
} from '../lib/profileAvatarStorage';
import ChatAvatar from '../features/chat/ChatAvatar';
import ProfileAvatarPickerModal from '../components/account/ProfileAvatarPickerModal';

import {
  Save,
  Settings,
  Bell,
  Download,
  Upload,
  Eye,
  EyeOff,
  Lock,
  Database,
  FileText,
  ChevronRight,
  MessageCircle,
} from 'lucide-react';
import AccountChatSettings from '../components/account/AccountChatSettings';

const ACCOUNT_SLUG_TO_TAB = {
  preferences: 'settings',
  messages: 'chat',
  security: 'security',
  data: 'data',
  notifications: 'notifications',
};

const ACCOUNT_TAB_TO_SLUG = {
  settings: 'preferences',
  chat: 'messages',
  security: 'security',
  data: 'data',
  notifications: 'notifications',
};

const SUPPORT_LINKS = [
  { href: routes.contact, label: 'Contact' },
  { href: routes.help, label: 'Help' },
  { href: routes.terms, label: 'Terms' },
  { href: routes.privacyPolicy, label: 'Privacy' },
];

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

const AccountPage = () => {
  const { user } = useAuth();
  const { section: sectionSlug } = useParams();
  const activeTab = ACCOUNT_SLUG_TO_TAB[sectionSlug] ?? null;
  const { soundEnabled, toggleSound } = useSoundSettings();
  
  const [userData, setUserData] = useState({
    name: '',
    email: '',
    bio: '',
    avatarPath: null,
    avatarPreviewUrl: null,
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
    bio: '',
  });
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarPickFile, setAvatarPickFile] = useState(null);
  const [settingsSuccess, setSettingsSuccess] = useState('');
  const prevTabRef = useRef('settings');
  const [showPassword, setShowPassword] = useState(false);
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
            bio: (nextUserData.bio ?? '').trim().slice(0, BIO_MAX) || null,
            settings: payload,
            updated_at: new Date().toISOString(),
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

  const applyProfileAvatarFromRow = (row) => {
    const avatarPath = row?.avatar_url ?? null;
    const avatarPreviewUrl = avatarPath
      ? resolveProfileAvatarUrl(avatarPath, row?.updated_at ?? null)
      : null;
    return { avatarPath, avatarPreviewUrl };
  };

  useEffect(() => {
    const loadAccountSettings = async () => {
      if (!user?.id) return;

      const refreshAvatarOnly = async () => {
        try {
          const { data: row } = await supabase
            .from('profiles')
            .select('avatar_url, updated_at')
            .eq('user_id', user.id)
            .maybeSingle();
          if (!row) return;
          const { avatarPath, avatarPreviewUrl } = applyProfileAvatarFromRow(row, {});
          setUserData((prev) => ({ ...prev, avatarPath, avatarPreviewUrl }));
        } catch {
          /* ignore */
        }
      };

      const cached = accountSettingsCache.get(user.id);
      if (cached) {
        setUserData((prev) => ({ ...prev, ...cached.userDataPartial }));
        setSettingsDraft((d) => ({
          ...d,
          name: cached.settingsDraftName,
          bio: cached.userDataPartial?.bio ?? '',
        }));
        await refreshAvatarOnly();
        return;
      }
      try {
        const { data: row, error } = await supabase
          .from('profiles')
          .select('display_name, settings, bio, avatar_url, updated_at')
          .eq('user_id', user.id)
          .maybeSingle();
        if (error) return;
        const data = row?.settings && typeof row.settings === 'object' ? row.settings : {};
        const profileName =
          (typeof row?.display_name === 'string' && row.display_name.trim()) ||
          user.user_metadata?.name ||
          user.email?.split('@')[0] ||
          'User';
        const { avatarPath, avatarPreviewUrl } = applyProfileAvatarFromRow(row, {});
        setUserData((prev) => ({
          ...prev,
          name: profileName,
          bio: row?.bio ?? '',
          avatarPath,
          avatarPreviewUrl,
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
        setSettingsDraft((d) => ({ ...d, name: profileName, bio: row?.bio ?? '' }));
        accountSettingsCache.set(user.id, {
          userDataPartial: {
            name: profileName,
            bio: row?.bio ?? '',
            avatarPath,
            avatarPreviewUrl,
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
        bio: userData.bio ?? '',
      });
      setSettingsSuccess('');
    }
    prevTabRef.current = activeTab;
  }, [activeTab, userData.name, userData.bio]);

  const settingsDirty =
    settingsDraft.name.trim() !== (userData.name || '').trim()
    || (settingsDraft.bio ?? '').trim() !== (userData.bio ?? '').trim();

  const handleSaveSettings = async () => {
    if (!user?.id) return;
    setSettingsError('');
    setSettingsSuccess('');
    setSettingsSaving(true);
    try {
      const displayName =
        settingsDraft.name?.trim() || user.email?.split('@')[0] || 'User';
      const bio = (settingsDraft.bio ?? '').trim().slice(0, BIO_MAX);
      const merged = {
        ...userData,
        name: displayName,
        bio,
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
        bio,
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
      bio: userData.bio ?? '',
    });
    setSettingsError('');
    setSettingsSuccess('');
  };

  const handleAvatarFileSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user?.id) return;
    setSettingsError('');
    setAvatarPickFile(file);
  };

  const handleAvatarConfirm = async (croppedFile) => {
    if (!user?.id) return;
    setAvatarUploading(true);
    setSettingsError('');
    try {
      const path = await uploadProfileAvatar(user.id, croppedFile);
      const updatedAt = new Date().toISOString();
      const preview = resolveProfileAvatarUrl(path, updatedAt);
      setUserData((prev) => ({ ...prev, avatarPath: path, avatarPreviewUrl: preview }));
      await supabase.from('profiles').upsert(
        [{ user_id: user.id, avatar_url: path, updated_at: updatedAt }],
        { onConflict: 'user_id' },
      );
      accountSettingsCache.delete(user.id);
      notifyProfileAvatarUpdated({
        userId: user.id,
        avatarPath: path,
        avatarPreviewUrl: preview,
      });
      setAvatarPickFile(null);
      setSettingsSuccess('Profile photo updated.');
    } catch (err) {
      setSettingsError(err.message);
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!user?.id) return;
    setAvatarUploading(true);
    setSettingsError('');
    try {
      await removeProfileAvatar(user.id);
      const updatedAt = new Date().toISOString();
      setUserData((prev) => ({ ...prev, avatarPath: null, avatarPreviewUrl: null }));
      await supabase.from('profiles').upsert(
        [{ user_id: user.id, avatar_url: null, updated_at: updatedAt }],
        { onConflict: 'user_id' },
      );
      accountSettingsCache.delete(user.id);
      notifyProfileAvatarUpdated({
        userId: user.id,
        avatarPath: null,
        avatarPreviewUrl: null,
      });
      setSettingsSuccess('Profile photo removed.');
    } catch (err) {
      setSettingsError(err.message);
    } finally {
      setAvatarUploading(false);
    }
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
        style={{ background: 'var(--paper)' }}
      >
        <NewtonsCradle size="lg" text="Loading account…" />
      </div>
    );
  }

  if (!activeTab) {
    return <Navigate to={routes.accountSection('preferences')} replace />;
  }

  const accountSections = [
    { id: 'settings', label: 'Preferences', icon: Settings },
    { id: 'chat', label: 'Messages', icon: MessageCircle },
    { id: 'security', label: 'Security', icon: Lock },
    { id: 'data', label: 'Data', icon: Database },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="account-page relative flex h-full min-h-0 flex-col overflow-hidden" style={{ background: 'var(--paper)' }}>
      <div
        className="page-hero page-hero--account flex-shrink-0"
        style={{ margin: 0, padding: 'var(--shell-pad-y) var(--shell-pad-x)' }}
      >
        <div>
          <span className="eyebrow">Workspace · Account</span>
          <h1 className="headline-lg">
            Your <em>account</em>.
          </h1>
          <p style={{ maxWidth: 480, margin: 0 }}>
            Profile, messages, security, data export, and notification controls.
          </p>
        </div>
      </div>

      <div className="account-page__main flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <nav
          className="account-page__nav tl-account-nav shrink-0 border-b border-[var(--line)] bg-[var(--paper)] md:border-b-0 md:border-r"
          aria-label="Account sections"
        >
          <div
            className="tl-account-profile-in-nav flex items-center gap-3 border-b border-[var(--line)]"
            aria-label="Signed-in profile"
          >
            <ChatAvatar
              profile={{
                display_name: userData.name,
                avatar_url: userData.avatarPreviewUrl ?? userData.avatarPath,
              }}
              size={44}
            />
            <div className="min-w-0">
              <p className="truncate font-[family-name:var(--font-display)] text-[17px] font-light leading-tight text-[var(--ink)]">
                {userData.name}
              </p>
              <p className="truncate text-[13px] text-[var(--muted)]">{userData.email}</p>
              <p className="text-[12px] text-[var(--muted-soft)]">
                Member since <time dateTime={user?.created_at}>{userData.joinDate}</time>
              </p>
            </div>
          </div>
          {accountSections.map((item) => {
            const Icon = item.icon;
            const slug = ACCOUNT_TAB_TO_SLUG[item.id];
            return (
              <NavLink
                key={item.id}
                to={routes.accountSection(slug)}
                className={({ isActive }) =>
                  `tl-account-nav__item${isActive ? ' is-active' : ''}`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <span>{item.label}</span>
                <ChevronRight aria-hidden />
              </NavLink>
            );
          })}
          <div className="border-t border-[var(--line)] px-[var(--shell-pad-x)] py-4 md:px-5">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
              Support &amp; legal
            </p>
            <div className="flex flex-col">
              {SUPPORT_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 text-[13px] text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        </nav>

        <div className="account-page__content tl-account-content min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="account-page__content-inner tl-account-content__frame">
            {activeTab === 'settings' && (
              <div className="w-full max-w-[960px]">
                {settingsDirty ? (
                  <p className="mb-4 text-[12px] font-medium text-[var(--muted)]">You have unsaved changes.</p>
                ) : null}

                <section className="max-w-xl">
                  <h2 className="font-[family-name:var(--font-display)] text-[18px] font-light text-[var(--ink)]">
                    Profile
                  </h2>
                  <p className="mt-1 mb-4 text-[13px] text-[var(--muted)]">Photo, bio, display name, and sound.</p>
                  <div className="account-profile-photo-row mb-4">
                    <ChatAvatar
                      profile={{
                        display_name: userData.name,
                        avatar_url: userData.avatarPreviewUrl ?? userData.avatarPath,
                      }}
                      size={72}
                    />
                    <div className="account-profile-photo-actions">
                      <label className="app-btn-secondary inline-flex cursor-pointer">
                        {avatarUploading ? 'Saving…' : 'Upload photo'}
                        <input
                          type="file"
                          className="hidden"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={avatarUploading}
                          onChange={handleAvatarFileSelect}
                        />
                      </label>
                      {userData.avatarPath && (
                        <button
                          type="button"
                          className="app-btn-secondary"
                          disabled={avatarUploading}
                          onClick={handleRemoveAvatar}
                        >
                          Remove photo
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mb-4">
                    <label className="app-label" htmlFor="account-bio">
                      Bio
                    </label>
                    <textarea
                      id="account-bio"
                      className="app-input w-full min-h-[88px] resize-y"
                      maxLength={BIO_MAX}
                      value={settingsDraft.bio}
                      onChange={(e) => setSettingsDraft((d) => ({ ...d, bio: e.target.value }))}
                      placeholder="A short line about you"
                    />
                    <p className="mt-1 text-[12px] text-[var(--muted)]">
                      {(settingsDraft.bio ?? '').length}/{BIO_MAX}
                    </p>
                  </div>
                  <div className="mb-4">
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
                  </div>
                  <div className="mb-4">
                    <label className="app-label">Email</label>
                    <div className="flex min-h-[42px] items-center border border-[var(--line)] bg-[var(--surface-header)] px-3.5 text-[14px] text-[var(--muted)]">
                      {userData.email}
                    </div>
                    <p className="mt-1 text-[12px] text-[var(--muted)]">Read-only.</p>
                  </div>
                  <div className="tl-settings-row">
                    <div>
                      <p className="tl-settings-row__label">Sound effects</p>
                      <p className="tl-settings-row__hint">Quiz feedback on this device.</p>
                    </div>
                    <AccountToggle
                      checked={soundEnabled}
                      onChange={(v) => {
                        if (v !== soundEnabled) toggleSound();
                      }}
                      label="Toggle sound effects"
                    />
                  </div>
                  <div className="tl-settings-actions">
                    <button
                      type="button"
                      className="app-btn-primary"
                      disabled={settingsSaving || !settingsDirty}
                      onClick={handleSaveSettings}
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden />
                      {settingsSaving ? 'Saving…' : 'Save changes'}
                    </button>
                    <button
                      type="button"
                      className="app-btn-secondary"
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
                    <p className="mt-2 text-[13px] text-[var(--ink)]" role="status">
                      {settingsSuccess}
                    </p>
                  ) : null}
                </section>
              </div>
            )}

            {activeTab === 'chat' && (
              <div className="w-full max-w-[640px]">
                <h2 className="font-[family-name:var(--font-display)] text-[20px] font-light text-[var(--ink)]">
                  Messages
                </h2>
                <p className="mt-1 mb-6 text-[13px] text-[var(--muted)]">
                  Privacy, notifications, and presence for Thinklytics chat.
                </p>
                <AccountChatSettings />
              </div>
            )}

            {activeTab === 'security' && (
              <div className="w-full max-w-xl">
                <h2 className="font-[family-name:var(--font-display)] text-[20px] font-light text-[var(--ink)]">
                  Password
                </h2>
                <p className="mt-1 mb-4 text-[13px] text-[var(--muted)]">Update your sign-in password.</p>
                    <form className="flex flex-col gap-4" onSubmit={handleChangePassword}>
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

                      {passwordError && (
                        <p className="text-[12.5px] text-[color-mix(in_srgb,#9A3412_92%,var(--ink))]" role="alert">
                          {passwordError}
                        </p>
                      )}
                      {passwordSuccess && (
                        <p className="text-[12.5px] text-[var(--ink)]" role="status">
                          {passwordSuccess}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={passwordLoading}
                        className="app-btn-primary h-10 w-full max-w-xs justify-center text-[13.5px] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {passwordLoading ? (
                          'Updating password…'
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            Update password
                          </>
                        )}
                      </button>
                    </form>
              </div>
            )}

            {activeTab === 'data' && (
              <div className="w-full max-w-[960px]">
                {exportError ? (
                  <p className="mb-4 text-[13px] text-[color-mix(in_srgb,#9A3412_92%,var(--ink))]" role="alert">
                    {exportError}
                  </p>
                ) : null}

                <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2 lg:gap-10">
                <section>
                  <h2 className="font-[family-name:var(--font-display)] text-[18px] font-light text-[var(--ink)]">
                    Export
                  </h2>
                  <p className="mt-1 mb-4 text-[13px] text-[var(--muted)]">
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
                </section>

                <section>
                  <h2 className="font-[family-name:var(--font-display)] text-[18px] font-light text-[var(--ink)]">
                    Import
                  </h2>
                  <p className="mt-1 mb-4 text-[13px] text-[var(--muted)]">
                    Restore from CSV or JSON backups when you migrate devices or recover data.
                  </p>
                    <div className="space-y-2">
                      <button type="button" className="app-btn-secondary w-full justify-center text-[13px]"><Upload className="w-3.5 h-3.5" />Import Questions (CSV)</button>
                      <button type="button" className="app-btn-secondary w-full justify-center text-[13px]"><Database className="w-3.5 h-3.5" />Import Data (JSON)</button>
                    </div>
                </section>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="w-full max-w-[640px]">
                <h2 className="font-[family-name:var(--font-display)] text-[20px] font-light text-[var(--ink)]">
                  Notifications
                </h2>
                <p className="mt-1 mb-6 text-[13px] text-[var(--muted)]">
                  Choose what we may email you about. Preferences sync to your profile.
                </p>
                <div className="tl-account-card max-w-lg">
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
                    <div key={key} className="tl-settings-row" style={{ padding: '14px 16px' }}>
                      <div className="min-w-0 flex-1">
                        <p className="tl-settings-row__label">{label}</p>
                        <p className="tl-settings-row__hint">{desc}</p>
                      </div>
                      <AccountToggle
                        checked={Boolean(userData.notifications[key])}
                        onChange={(v) => handleNotificationToggle(key, v)}
                        label={label}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ProfileAvatarPickerModal
        open={Boolean(avatarPickFile)}
        file={avatarPickFile}
        busy={avatarUploading}
        onClose={() => {
          if (!avatarUploading) setAvatarPickFile(null);
        }}
        onConfirm={handleAvatarConfirm}
      />
    </div>
  );
};

export default AccountPage; 