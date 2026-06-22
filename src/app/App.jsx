// App shell: providers, router, and route tree. Heavy pages load via LazyPages.
import React, { lazy, useState, useEffect, useRef, useMemo, useCallback, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useLocation, useParams } from 'react-router-dom';
import Homepage from '../pages/Homepage';
// Lazy load heavy components
import { 
  QuestionLogger, 
  QuizPage, 
  AnalyticsPage, 
  CalendarPage 
} from './LazyPages';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import ChatProvider from '../features/chat/ChatProvider';
import NewtonsCradle from '../components/ui/NewtonsCradle';
import { DarkModeProvider } from '../contexts/DarkModeContext';
import { UndoProvider, useUndo } from '../contexts/UndoContext';
import { SoundSettingsProvider } from '../contexts/SoundSettingsContext';
import UndoToast from '../components/ui/UndoToast';
import { useCalendarEvents, useQuestionAnswers, useQuestionBankAnswerSummary } from '../hooks/useUserData';
import { useUserQuestions } from '../hooks/useUserQuestions';
import { useGlobalCatalogQuestions } from '../hooks/useCatalogGlobal';
import { useQuizManager, QUIZ_STATUS } from '../features/quiz/QuizManager';
import { fetchUserQuestionDetail, fetchUserQuestionDetails } from '../lib/questionDetailFetch';
import { supabase } from '../lib/supabaseClient';
import { syncProviderProfile } from '../lib/syncProviderProfile';
import { routes } from './routes';
import PageTitleSync from './PageTitleSync';
import { loadQuizDetailForStart, QUIZ_MISSING_QUESTIONS_MESSAGE } from '../lib/quizLifecycle';

/** Legal/marketing pages: honor `location.state.returnTo` when opened from in-app links. */
function PageWithReturnBack({ Page, fallback = routes.home }) {
  const location = useLocation();
  const navigate = useNavigate();
  const onBack = () => {
    const returnTo = location.state?.returnTo;
    if (typeof returnTo === 'string' && returnTo.startsWith('/')) {
      navigate(returnTo);
    } else {
      navigate(fallback);
    }
    setTimeout(() => window.scrollTo(0, 0), 50);
  };
  return <Page onBack={onBack} />;
}
import { CookieConsentBanner } from '../components/common/CookieConsentBanner';
import { useIsAdmin } from '../hooks/useCatalogGlobal';

const LoginPage = lazy(() => import('../pages/LoginPage'));
const SidebarLayout = lazy(() =>
  import('../components/layout/SidebarLayout').then((module) => ({ default: module.SidebarLayout }))
);
const SignupPage = lazy(() => import('../pages/SignupPage'));
const AccountPage = lazy(() => import('../pages/AccountPage'));
const Profile = lazy(() => import('../pages/Profile'));
const QuestionSelector = lazy(() => import('../pages/QuestionSelector'));
const ReviewMistakesPage = lazy(() => import('../pages/ReviewMistakesPage'));
const DrillsPage = lazy(() => import('../pages/DrillsPage'));
const QuizHistory = lazy(() => import('../pages/QuizHistory'));
const AboutPage = lazy(() => import('../pages/AboutPage'));
const CareersPage = lazy(() => import('../pages/CareersPage'));
const ContactPage = lazy(() => import('../pages/ContactPage'));
const PrivacyPolicyPage = lazy(() => import('../pages/PrivacyPolicyPage'));
const TermsPage = lazy(() => import('../pages/TermsPage'));
const HelpCenterPage = lazy(() => import('../pages/HelpCenterPage'));
const BlogPage = lazy(() => import('../pages/BlogPage'));
const CookiePolicyPage = lazy(() => import('../pages/CookiePolicyPage'));
const PressPage = lazy(() => import('../pages/PressPage'));
const DashboardPage = lazy(() => import('../pages/DashboardPage'));
const StudyPlansPage = lazy(() => import('../pages/StudyPlansPage'));
const PracticeTestsPage = lazy(() => import('../pages/PracticeTestsPage'));
const MobileAppPage = lazy(() => import('../pages/MobileAppPage'));
const GDPRPage = lazy(() => import('../pages/GDPRPage'));
const CommunityPage = lazy(() => import('../pages/CommunityPage'));
const TutorialsPage = lazy(() => import('../pages/TutorialsPage'));
const APIDocsPage = lazy(() => import('../pages/APIDocsPage'));
const StatusPage = lazy(() => import('../pages/StatusPage'));
const FeaturesPage = lazy(() => import('../pages/FeaturesPage'));
const PricingPage = lazy(() => import('../pages/PricingPage'));
const AdminPage = lazy(() => import('../pages/AdminPage'));
const SystemTestLab = lazy(() => import('../pages/SystemTestLab'));
const ResetPasswordPage = lazy(() => import('../pages/ResetPasswordPage'));

// Simple Coming Soon placeholder
const ComingSoonPage = ({ title }) => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-blue-50 dark:from-gray-900 dark:to-blue-900">
    <h1 className="text-4xl font-bold mb-4 text-blue-700 dark:text-blue-300">Coming Soon</h1>
    <p className="text-lg text-gray-700 dark:text-gray-300 mb-8">{title ? title : 'This page is under construction.'}</p>
    <Link to={routes.home} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors">Back to Home</Link>
  </div>
);

// Simple 404 Page
const NotFoundPage = () => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-gray-50 to-blue-50 dark:from-gray-900 dark:to-blue-900">
    <h1 className="text-5xl font-extrabold mb-2 text-gray-900 dark:text-white">404</h1>
    <p className="text-lg text-gray-700 dark:text-gray-300 mb-6">Page not found</p>
    <Link to={routes.home} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition-colors">Go Home</Link>
  </div>
);

// Scroll to top on route changes and on full reload (same pathname).
// Initializing prevPathRef to pathname skipped the first effect on refresh,
// so the browser could apply scroll restoration and leave the view mid-page.
function ScrollToTop() {
  const { pathname } = useLocation();
  const prevPathRef = useRef(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useEffect(() => {
    const goTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    };

    if (prevPathRef.current === null) {
      prevPathRef.current = pathname;
      if (window.location.hash) {
        const id = window.location.hash.slice(1);
        requestAnimationFrame(() => {
          goTop();
          const el = id ? document.getElementById(id) : null;
          if (el && "scrollIntoView" in el) {
            el.scrollIntoView({ behavior: "auto", block: "start" });
          }
        });
      } else {
        requestAnimationFrame(() => {
          goTop();
        });
      }
      return;
    }

    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      const timer = window.setTimeout(goTop, 100);
      return () => window.clearTimeout(timer);
    }
  }, [pathname]);

  return null;
}

// Main App Component wrapped with Auth Provider and Dark Mode Provider
function App() {
  const basename = "/";
  

  
  return (
    <Router basename={basename}>
      <PageTitleSync />
      <AuthProvider>
        <DarkModeProvider>
          <SoundSettingsProvider>
            <UndoProvider>
              <Suspense fallback={<div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-slate-900"><NewtonsCradle size="lg" text="Loading..." /></div>}>
                <AppContent />
              </Suspense>
            </UndoProvider>
          </SoundSettingsProvider>
        </DarkModeProvider>
      </AuthProvider>
    </Router>
  );
}

// Auth Callback Handler Component
function AuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const [status, setStatus] = useState('Processing...');
  const [error, setError] = useState(null);

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // Get the URL parameters
        const urlParams = new URLSearchParams(location.search);
        const code = urlParams.get('code');
        const error = urlParams.get('error');
        const errorDescription = urlParams.get('error_description');

        if (error) {
          setError(errorDescription || error);
          setStatus('Authentication failed');
          return;
        }

        if (code) {
          setStatus('Finalizing authentication...');

          // 1) Check if Supabase already stored a session (magic-link auto-loads tokens)
          const {
            data: { session: existingSession },
          } = await supabase.auth.getSession();

          if (existingSession?.user) {
            await syncProviderProfile(existingSession.user);
            setStatus('Email confirmed! Redirecting...');
            setTimeout(() => navigate(routes.selector, { replace: true }), 1500);
            return;
          }

          // 2) Try exchanging the code for a session (OAuth/PKCE)
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

          // Some email confirmations return an error "invalid request: both auth code and code verifier should be non-empty"
          // even though a session is silently created. So if we get that specific error, attempt to fetch session again.
          if (exchangeError) {
    

            const {
              data: { session: retrySession },
            } = await supabase.auth.getSession();

            if (retrySession?.user) {
              await syncProviderProfile(retrySession.user);
              setStatus('Email confirmed! Redirecting...');
              setTimeout(() => navigate(routes.selector, { replace: true }), 1500);
              return;
            }

            setError(exchangeError.message);
            setStatus('Authentication failed');
            return;
          }

          if (data?.user) {
            await syncProviderProfile(data.user);
            setStatus('Email confirmed! Redirecting...');
            setTimeout(() => navigate(routes.selector, { replace: true }), 1500);
          }
        } else {
          setError('No authentication code found');
          setStatus('Authentication failed');
        }
      } catch (err) {
  
        setError(err.message);
        setStatus('Authentication failed');
      }
    };

    handleAuthCallback();
  }, [location, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 dark:from-gray-900 dark:to-blue-900 flex items-center justify-center">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 border border-gray-200 dark:border-gray-700 max-w-md w-full mx-4">
        <div className="text-center">
          {error ? (
            <>
              <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Authentication Failed</h2>
              <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
            </>
          ) : (
            <>
              <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Processing Authentication</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-4">{status}</p>
            </>
          )}
          
          <button
            onClick={() => navigate(routes.home)}
            className="w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors duration-200"
          >
            Go to Home
          </button>
        </div>
      </div>
    </div>
  );
}

// Protected Route Component
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-slate-900">
        <NewtonsCradle size="lg" text="Loading..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={routes.login} replace />;
  }

  return <ChatProvider>{children}</ChatProvider>;
}

function ProtectedAdminRoute({ children }) {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: adminLoading } = useIsAdmin();

  if (authLoading || adminLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-slate-900">
        <NewtonsCradle size="lg" text="Checking access..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={routes.login} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-blue-50 dark:from-gray-900 dark:to-blue-900">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 border border-gray-200 dark:border-gray-700 max-w-md w-full mx-4 text-center">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Not authorized</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            You don’t have permission to view this page.
          </p>
          <button
            onClick={() => window.history.length > 1 ? window.history.back() : window.location.assign(routes.selector)}
            className="w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors duration-200"
            type="button"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  return children;
}

// Redirect authenticated users away from login/signup.
function RedirectIfAuthed({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return children;
  if (user) {
    return <Navigate to={routes.selector} replace state={{ from: location }} />;
  }
  return children;
}

// Public Route Component (allows both authenticated and unauthenticated users)
function PublicRoute({ children }) {
  // Public pages should paint immediately; auth can finish in the background.
  return children;
}

/** Stable route component — must not be defined inside AppContent (remount loop on parent re-render). */
function QuizRouteContent({
  resumingQuizData,
  findQuizByRouteId,
  allQuizzes,
  inProgressQuizzes,
  allQuizzesLoading,
  quizManager,
  onBack,
}) {
  const { quizId } = useParams();
  const stateQuiz =
    quizId && resumingQuizData && String(resumingQuizData.id) === String(quizId)
      ? resumingQuizData
      : null;
  const listQuiz = useMemo(
    () => (quizId ? findQuizByRouteId(quizId) : null),
    [quizId, findQuizByRouteId, allQuizzes, inProgressQuizzes],
  );
  const [routeQuiz, setRouteQuiz] = useState(null);
  const [routeQuizLoading, setRouteQuizLoading] = useState(false);
  const [routeQuizError, setRouteQuizError] = useState(null);
  const stateQuizRef = useRef(stateQuiz);
  const listQuizRef = useRef(listQuiz);
  const routeQuizRef = useRef(routeQuiz);
  const detailRequestQuizIdRef = useRef(null);
  stateQuizRef.current = stateQuiz;
  listQuizRef.current = listQuiz;
  routeQuizRef.current = routeQuiz;

  const stateQuizQuestionCount = Array.isArray(stateQuiz?.questions) ? stateQuiz.questions.length : 0;
  const listQuizQuestionCount = Array.isArray(listQuiz?.questions) ? listQuiz.questions.length : 0;
  const listQuizId = listQuiz?.id != null ? String(listQuiz.id) : null;

  useEffect(() => {
    let cancelled = false;
    const quizIdStr = quizId != null && quizId !== '' ? String(quizId) : null;

    const applyQuiz = (next) => {
      if (!next) {
        setRouteQuiz(null);
        return;
      }
      setRouteQuiz((prev) => {
        if (!prev) return next;
        if (String(prev.id) !== String(next.id)) return next;
        const prevLen = Array.isArray(prev.questions) ? prev.questions.length : 0;
        const nextLen = Array.isArray(next.questions) ? next.questions.length : 0;
        const merged = {
          ...prev,
          ...next,
          quizNumber:
            Number.isFinite(Number(next.quizNumber ?? next.quiz_number)) &&
            Number(next.quizNumber ?? next.quiz_number) >= 1
              ? Number(next.quizNumber ?? next.quiz_number)
              : prev.quizNumber,
          questions: nextLen > 0 ? next.questions : prev.questions,
        };
        if (
          prevLen === nextLen &&
          prevLen > 0 &&
          prev.quizNumber === merged.quizNumber &&
          prev.status === merged.status
        ) {
          return prev;
        }
        return merged;
      });
    };

    if (!quizIdStr) {
      detailRequestQuizIdRef.current = null;
      setRouteQuiz(null);
      setRouteQuizLoading(false);
      setRouteQuizError(null);
      return undefined;
    }

    setRouteQuizError(null);

    if (detailRequestQuizIdRef.current !== quizIdStr) {
      detailRequestQuizIdRef.current = null;
    }

    const stateQ = stateQuizRef.current;
    const stateCount = Array.isArray(stateQ?.questions) ? stateQ.questions.length : 0;
    if (stateCount > 0) {
      detailRequestQuizIdRef.current = quizIdStr;
      applyQuiz(stateQ);
      setRouteQuizLoading(false);
      return undefined;
    }

    const listQ = listQuizRef.current;
    const listCount = Array.isArray(listQ?.questions) ? listQ.questions.length : 0;
    if (listCount > 0) {
      detailRequestQuizIdRef.current = quizIdStr;
      applyQuiz(listQ);
      setRouteQuizLoading(false);
      return undefined;
    }

    const existing = routeQuizRef.current;
    if (
      existing &&
      String(existing.id) === quizIdStr &&
      (Array.isArray(existing.questions) ? existing.questions.length : 0) > 0
    ) {
      setRouteQuizLoading(false);
      return undefined;
    }

    if (detailRequestQuizIdRef.current === quizIdStr) {
      return undefined;
    }

    if (typeof quizManager?.ensureQuizDetail !== 'function') {
      detailRequestQuizIdRef.current = quizIdStr;
      applyQuiz(listQ || stateQ || null);
      setRouteQuizLoading(false);
      return undefined;
    }

    detailRequestQuizIdRef.current = quizIdStr;
    setRouteQuizLoading(true);
    void quizManager
      .ensureQuizDetail(quizId)
      .then((detailed) => {
        if (cancelled) return;
        const resolved = detailed || listQuizRef.current || stateQuizRef.current || null;
        const qLen = Array.isArray(resolved?.questions) ? resolved.questions.length : 0;
        const total = Number(resolved?.totalQuestions) || qLen;
        if (!resolved || total === 0 || qLen === 0) {
          setRouteQuizError(QUIZ_MISSING_QUESTIONS_MESSAGE);
          setRouteQuiz(null);
          return;
        }
        applyQuiz(resolved);
      })
      .catch(() => {
        if (!cancelled) {
          setRouteQuizError('Failed to load this quiz. Please try again from Quiz History.');
          setRouteQuiz(null);
        }
      })
      .finally(() => {
        if (!cancelled) setRouteQuizLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [quizId, stateQuizQuestionCount, listQuizQuestionCount, listQuizId, quizManager]);

  const activeQuiz = routeQuiz || stateQuiz || listQuiz || null;
  const activeQuizQuestionCount = Array.isArray(activeQuiz?.questions) ? activeQuiz.questions.length : 0;
  const initialQuizData = useMemo(
    () => activeQuiz,
    [activeQuiz?.id, activeQuizQuestionCount],
  );
  const handleBack = useCallback(() => {
    onBack();
  }, [onBack]);

  if ((allQuizzesLoading && !listQuiz && !stateQuiz) || routeQuizLoading) {
    return (
      <div className="flex items-center justify-center h-full min-h-0">
        <NewtonsCradle size="lg" text="Loading quiz..." />
      </div>
    );
  }

  if (routeQuizError) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-0 gap-4 px-6 text-center">
        <p className="text-sm text-gray-700 dark:text-gray-300 max-w-md">{routeQuizError}</p>
        <button type="button" className="app-btn-primary" onClick={handleBack}>
          Back to Question Bank
        </button>
      </div>
    );
  }

  if (!activeQuiz) {
    return <Navigate to={routes.selector} replace />;
  }

  const activeQuestionCount = Array.isArray(activeQuiz?.questions) ? activeQuiz.questions.length : 0;
  const activeTotal = Number(activeQuiz?.totalQuestions) || activeQuestionCount;
  if (activeTotal === 0 || activeQuestionCount === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-0 gap-4 px-6 text-center">
        <p className="text-sm text-gray-700 dark:text-gray-300 max-w-md">{QUIZ_MISSING_QUESTIONS_MESSAGE}</p>
        <button type="button" className="app-btn-primary" onClick={handleBack}>
          Back to Question Bank
        </button>
      </div>
    );
  }

  return (
    <QuizPage
      questions={activeQuiz.questions}
      onBack={handleBack}
      isResuming={true}
      initialQuizData={initialQuizData}
      quizManager={quizManager}
      allQuizzesLoading={allQuizzesLoading}
    />
  );
}

// App Content Component that uses Auth Context
function AppContent() {
  const { user, signIn, signUp, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [currentQuiz, setCurrentQuiz] = useState(null);
  const [isResumingQuiz, setIsResumingQuiz] = useState(false);
  const [resumingQuizData, setResumingQuizData] = useState(null);

  
  // Prevent page reload when switching tabs
  useEffect(() => {
    const handleVisibilityChange = () => {
      // Don't do anything when the page becomes visible again
      // This prevents any automatic reloads or state resets
    };

    const handleFocus = () => {
      // Don't do anything when the window gains focus
      // This prevents any automatic reloads or state resets
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);
  
  const isAuthedArea =
    Boolean(user) &&
    (
      location.pathname === routes.questions ||
      location.pathname === routes.selector ||
      location.pathname === routes.analytics ||
      location.pathname === routes.calendar ||
      location.pathname === routes.history ||
      location.pathname.startsWith(`${routes.quiz}/`) ||
      location.pathname === routes.quiz ||
      location.pathname === routes.profile ||
      location.pathname === routes.account ||
      location.pathname.startsWith(`${routes.account}/`) ||
      location.pathname === routes.admin ||
      location.pathname === routes.systemTestLab
    );

  const needsUserQuestionsData = Boolean(user) && location.pathname === routes.questions;

  const needsCatalogPreviewCaches =
    Boolean(user) &&
    (
      location.pathname === routes.selector ||
      location.pathname === routes.analytics ||
      location.pathname === routes.reviewMistakes ||
      location.pathname === routes.drills
    );

  const needsActiveQuizData =
    Boolean(user) &&
    (
      location.pathname === routes.selector ||
      location.pathname === routes.drills ||
      location.pathname.startsWith(`${routes.quiz}/`) ||
      location.pathname === routes.quiz
    );

  const needsFullQuizData =
    Boolean(user) &&
    (
      location.pathname === routes.history ||
      location.pathname.startsWith(`${routes.history}/`) ||
      location.pathname === routes.analytics ||
      location.pathname === routes.calendar
    );

  const needsQuizData = needsActiveQuizData || needsFullQuizData;
  const quizListScope = needsFullQuizData ? 'all' : 'active';

  const needsCalendarData = isAuthedArea && location.pathname === routes.calendar;

  const needsQuestionBankAnswerSummary =
    needsCatalogPreviewCaches &&
    (
      location.pathname === routes.selector ||
      location.pathname === routes.reviewMistakes ||
      location.pathname === routes.drills
    );

  // User-logged mistakes — Mistake Log and Review Mistakes only.
  const { 
    data: questions, 
    addQuestion, 
    bulkAddQuestions,
    updateQuestion, 
    deleteQuestion, 
    bulkDeleteQuestions,
    deleteAllQuestions,
    loading: questionsLoading
  } = useUserQuestions({ enabled: needsUserQuestionsData });

  const {
    data: questionBankAnswerSummary,
    latestAttempts: questionBankLatestAttempts,
    loading: questionBankAnswerSummaryLoading,
  } = useQuestionBankAnswerSummary({ enabled: needsQuestionBankAnswerSummary });

  // Quiz list load never batch-fetches question_snapshot; use ensureQuizDetail per quiz when needed.
  const { 
    quizManager, 
    allQuizzes,
    allQuizzesLoading,
    inProgressQuizzes,
    completedQuizzes,
  } = useQuizManager({ enabled: needsQuizData, activeHydration: 'none', listScope: quizListScope });

  const findQuizByRouteId = (id) => {
    if (id == null || id === '') return null;
    const raw = String(id);
    const numeric = Number(raw);
    const direct =
      quizManager?.findQuizById(Number.isFinite(numeric) ? numeric : raw) ||
      quizManager?.findQuizById(raw);
    if (direct) return direct;
    const allInProgress = Array.isArray(inProgressQuizzes) ? inProgressQuizzes : [];
    return allInProgress.find((quiz) => String(quiz?.id) === raw) || null;
  };

  const resumeRouteStorageKey = (id) =>
    id != null && id !== '' ? `satlog:quiz:${id}:resumeRoute` : null;

  const getSavedResumeQuizId = () => {
    try {
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const key = sessionStorage.key(i);
        const match = key?.match(/^satlog:quiz:(.+):resumeRoute$/);
        if (match?.[1]) return match[1];
      }
    } catch {
      return null;
    }
    return null;
  };

  const setSavedResumeQuizId = (id) => {
    try {
      const key = resumeRouteStorageKey(id);
      if (key) sessionStorage.setItem(key, 'true');
    } catch {
      // ignore storage failures
    }
  };

  const clearSavedResumeQuizId = (id = null) => {
    try {
      if (id != null && id !== '') {
        const key = resumeRouteStorageKey(id);
        if (key) sessionStorage.removeItem(key);
        return;
      }
      const keysToRemove = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const key = sessionStorage.key(i);
        if (key?.match(/^satlog:quiz:.+:resumeRoute$/)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => sessionStorage.removeItem(key));
    } catch {
      // ignore storage failures
    }
  };

  // Calendar data (for planned quizzes) — only load when Calendar page is opened.
  const {
    data: calendarEvents,
    upsertData: upsertCalendarEvents,
    upsertOne: upsertCalendarEvent,
    deleteOne: deleteCalendarEvent,
  } = useCalendarEvents({ enabled: needsCalendarData });

  // Global catalog questions available to all users
  const { data: catalog, loading: catalogLoading } = useGlobalCatalogQuestions({
    enabled: needsCatalogPreviewCaches,
    catalogMode: 'preview',
  });

  // Analytics-only graded response history. Quiz History list/detail uses `quizzes` + `ensureQuizDetail`.
  const needsAnalyticsResponsesData =
    isAuthedArea && location.pathname === routes.analytics;

  const { data: questionAnswers } = useQuestionAnswers({
    enabled: needsAnalyticsResponsesData,
  });

  // Use the optimized questions data directly
  const questionsArray = Array.isArray(questions) ? questions : [];
  

  


  // No seeding here; Admin will populate catalog globally



  // Handle authentication state changes
  useEffect(() => {
    const savedResumeId = getSavedResumeQuizId();

    // Only attempt auto-resume if we are on the public home page (fresh load) or root
    const atHome = location.pathname === routes.home || location.pathname === '/';

    if (user && savedResumeId && atHome) {
      const existing = findQuizByRouteId(savedResumeId);
      if (existing) {
        setCurrentQuiz(existing.questions);
        setIsResumingQuiz(true);
        setResumingQuizData(existing);
        navigate(routes.quizById(existing.id));
        return;
      } else {
        clearSavedResumeQuizId(savedResumeId);
      }
    }
  }, [user, quizManager, inProgressQuizzes, location.pathname, navigate]);

  // Log data loading status
  useEffect(() => {
    // Data loading tracking for debugging if needed
  }, [user, questionsArray, inProgressQuizzes, questionsLoading, allQuizzesLoading]);

  // Navigation helper with scroll to top
  const navigateWithScroll = (path) => {
    navigate(path);
    // Use a small delay to ensure navigation is complete before scrolling
    setTimeout(() => {
      window.scrollTo(0, 0);
    }, 50);
  };

  const handleLogin = async (formData = null) => {
    try {
      // If the user is already authenticated, don't create another session.
      if (user) {
        navigateWithScroll(routes.selector);
        return { success: true, reusedSession: true };
      }
  
      
      const email = formData?.email || 'demo@thinklytics.com';
      const password = formData?.password || 'demo123';
      
      const { error } = await signIn(email, password);
      
      if (error) {

        throw new Error(error.message || 'Invalid email or password. Please check your credentials and try again.');
      }
      

      // After login we always land in Question Bank (not Mistake Log).
      navigateWithScroll(routes.selector);
      return { success: true };
    } catch (error) {

      throw new Error(error.message || 'Invalid email or password. Please check your credentials and try again.');
    }
  };

  const handleSignup = async (formData) => {
    try {
      const email = formData?.email || 'user@thinklytics.com';
      const password = formData?.password || 'user123';
      
      // Combine firstName and lastName into full name
      const firstName = formData?.firstName || '';
      const lastName = formData?.lastName || '';
      const fullName = [firstName, lastName].filter(Boolean).join(' ').trim() || 'New User';
      
      const { user: newUser, error } = await signUp(email, password, {
        data: {
          name: fullName,
          display_name: fullName,
          full_name: fullName,
          first_name: firstName,
          last_name: lastName,
          account_type: 'Standard'
        }
      });

      // Persist intended display name for post-confirmation metadata sync
      try {
        localStorage.setItem('satlog:pendingDisplayName', fullName);
      } catch {}
      
      if (error) {

        throw new Error(error.message || 'Signup failed. Please try again.');
      }
      
      
      
      // Check if user was created but needs email confirmation
      if (newUser && !newUser.email_confirmed_at) {

        return { success: true, requiresConfirmation: true };
      }
      
      // For development, auto-confirm and sign in if email is already confirmed
      if (newUser && newUser.email_confirmed_at) {
        await handleLogin({ email, password });
      }
      
      return { success: true };
    } catch (error) {

      throw new Error(error.message || 'Signup failed. Please try again.');
    }
  };

  const handleLogout = async () => {
    try {
  
      
      // Clear local state first
      setCurrentQuiz(null);
      setIsResumingQuiz(false);
      setResumingQuizData(null);
      
      const { error } = await signOut();
      
      if (error) {

      }
      
      // Navigate to home after logout is complete
      navigateWithScroll(routes.home);
      

    } catch (error) {

      // Clear local state regardless of error
      setCurrentQuiz(null);
      setIsResumingQuiz(false);
      setResumingQuizData(null);
      navigateWithScroll(routes.home);
    }
  };

  const handleAddQuestion = async (newQuestion) => {
    // Handle both single question and array of questions
    const incoming = Array.isArray(newQuestion) ? newQuestion : [newQuestion];
    
    if (incoming.length === 1) {
      // Single question - use the regular addQuestion function
      try {
        // Auto-detect if question should be hidden
        const isHiddenQuestion = (q) => {
          if (!q.section || !q.domain || !q.questionType) return false;
          const passageTextEmpty = !q.passageText || q.passageText.trim() === '';
          const passageImageEmpty = !q.passageImage;
          const questionTextEmpty = !q.questionText || q.questionText.trim() === '';
          const explanationEmpty = !q.explanation || q.explanation.trim() === '';
          const answerChoicesEmpty = !q.answerChoices || 
            Object.values(q.answerChoices).every(choice => !choice || choice.trim() === '');
          return passageTextEmpty && passageImageEmpty && questionTextEmpty && 
                 explanationEmpty && answerChoicesEmpty;
        };

        const questionToAdd = {
          ...incoming[0],
          hidden: isHiddenQuestion(incoming[0])
        };

        const success = await addQuestion(questionToAdd);
        if (!success) {
          alert('Failed to add question. Please check your connection and try again.');
        }
      } catch {
        alert('Failed to add question. Please check your connection and try again.');
      }
    } else {
      // Multiple questions - use bulk add
      try {
        // Auto-detect if questions should be hidden
        const isHiddenQuestion = (q) => {
          if (!q.section || !q.domain || !q.questionType) return false;
          const passageTextEmpty = !q.passageText || q.passageText.trim() === '';
          const passageImageEmpty = !q.passageImage;
          const questionTextEmpty = !q.questionText || q.questionText.trim() === '';
          const explanationEmpty = !q.explanation || q.explanation.trim() === '';
          const answerChoicesEmpty = !q.answerChoices || 
            Object.values(q.answerChoices).every(choice => !choice || choice.trim() === '');
          return passageTextEmpty && passageImageEmpty && questionTextEmpty && 
                 explanationEmpty && answerChoicesEmpty;
        };

        const questionsToAdd = incoming.map(question => ({
          ...question,
          hidden: isHiddenQuestion(question)
        }));

        const success = await bulkAddQuestions(questionsToAdd);
        if (!success) {
          alert('Failed to add questions. Please check your connection and try again.');
        }
      } catch {
        alert('Failed to add questions. Please check your connection and try again.');
      }
    }
  };

  const handleUpdateQuestion = async (questionId, updatedQuestion) => {
    try {
      // Auto-detect if question should be hidden
      const isHiddenQuestion = (q) => {
        if (!q.section || !q.domain || !q.questionType) return false;
        const passageTextEmpty = !q.passageText || q.passageText.trim() === '';
        const passageImageEmpty = !q.passageImage;
        const questionTextEmpty = !q.questionText || q.questionText.trim() === '';
        const explanationEmpty = !q.explanation || q.explanation.trim() === '';
        const answerChoicesEmpty = !q.answerChoices || 
          Object.values(q.answerChoices).every(choice => !choice || choice.trim() === '');
        return passageTextEmpty && passageImageEmpty && questionTextEmpty && 
               explanationEmpty && answerChoicesEmpty;
      };

      const updates = {
        ...updatedQuestion,
        hidden: isHiddenQuestion({ ...questionsArray.find(q => q.id === questionId), ...updatedQuestion })
      };

      const success = await updateQuestion(questionId, updates);
      if (!success) {
        alert('Failed to update question. Please check your connection and try again.');
      }
    } catch {
      alert('Failed to update question. Please check your connection and try again.');
    }
  };

  const { addUndoAction } = useUndo();

  const handleDeleteQuestion = async (questionId) => {
    const questionPreview = questionsArray.find(q => q.id === questionId);
    if (!questionPreview) return;

    let snapshotForUndo = null;
    try {
      snapshotForUndo = await fetchUserQuestionDetail(questionId, { userId: user?.id });
    } catch {
      snapshotForUndo = null;
    }
    const questionToDelete = snapshotForUndo ?? questionPreview;

    try {
      const success = await deleteQuestion(questionId);
      if (!success) {
        alert('Failed to delete question. Please check your connection and try again.');
        return;
      }

      // Add to undo stack
      addUndoAction({
        id: `question-${questionId}-${Date.now()}`,
        type: 'question',
        data: { question: questionToDelete },
        onUndo: async (data) => {
          // Restore the deleted question
          await addQuestion(data.question);
        },
        onConfirm: () => {
          // The deletion is already persisted, nothing to do
        }
      });
    } catch {
      alert('Failed to delete question. Please check your connection and try again.');
    }
  };

  const handleBulkDeleteQuestions = async (questionIds) => {
    if (!Array.isArray(questionIds) || questionIds.length === 0) return;

    let detailMap;
    try {
      detailMap = await fetchUserQuestionDetails(questionIds, { userId: user?.id });
    } catch {
      detailMap = new Map();
    }
    const questionsToDelete = questionIds
      .map((id) => detailMap.get(String(id)) ?? questionsArray.find(q => q.id === id))
      .filter(Boolean);

    try {
      const success = await bulkDeleteQuestions(questionIds);
      if (!success) {
        alert('Failed to delete questions. Please check your connection and try again.');
        return;
      }
      
      // Add to undo stack
      addUndoAction({
        id: `questions-${questionIds.join('-')}-${Date.now()}`,
        type: 'questions',
        data: { questions: questionsToDelete },
        onUndo: async (data) => {
          // Restore the deleted questions
          for (const question of data.questions) {
            await addQuestion(question);
          }
        },
        onConfirm: () => {
          // The deletion is already persisted, nothing to do
        }
      });
    } catch {
      alert('Failed to delete questions. Please check your connection and try again.');
    }
  };

  const handleDeleteAllQuestions = async () => {
    if (!questionsArray || questionsArray.length === 0) return;

    const allIds = questionsArray.map(q => q.id);
    let detailMap;
    try {
      detailMap = await fetchUserQuestionDetails(allIds, { userId: user?.id });
    } catch {
      detailMap = new Map();
    }
    const snapshotsForUndo = allIds.map(id => detailMap.get(String(id)) ?? questionsArray.find(q => q.id === id)).filter(Boolean);

    try {
      const success = await deleteAllQuestions();
      if (!success) {
        alert('Failed to delete all questions. Please check your connection and try again.');
        return;
      }
      
      // Add to undo stack
      addUndoAction({
        id: `delete-all-questions-${Date.now()}`,
        type: 'questions',
        data: { questions: snapshotsForUndo },
        onUndo: async (data) => {
          // Restore all the deleted questions
          await bulkAddQuestions(data.questions);
        },
        onConfirm: () => {
          // The deletion is already persisted, nothing to do
        }
      });
    } catch {
      alert('Failed to delete all questions. Please check your connection and try again.');
    }
  };

  const handleStartQuiz = async (selectedQuestions, options = {}) => {
    if (!quizManager || !Array.isArray(selectedQuestions) || selectedQuestions.length === 0) {
      return;
    }
    const newQuiz = quizManager.createNewQuiz(selectedQuestions, undefined, options);
    const savedQuiz = await quizManager.addQuiz(newQuiz);
    setCurrentQuiz(savedQuiz.questions);
    setIsResumingQuiz(true);
    setResumingQuizData(savedQuiz);
    navigateWithScroll(routes.quizById(savedQuiz.id));
  };

  const handleStartDrill = async (selectedQuestions, options = {}) => {
    await handleStartQuiz(selectedQuestions, options);
  };

  const handleStartQuizFromCalendar = async (event) => {
    try {
      if (!event || !quizManager) return;

      const eventQuizNumber = event.quizNumber ?? event.metadata?.quizNumber;

      if (event.status === 'planned') {
        const plannedDate = event.plannedDate || event.metadata?.plannedDate;
        if (plannedDate) {
          const todayStr = new Date().toISOString().split('T')[0];
          const plannedStr = new Date(plannedDate).toISOString().split('T')[0];
          if (todayStr !== plannedStr) {
            alert(`This quiz is scheduled for ${new Date(plannedDate).toLocaleDateString()}. You can only start it on that date.`);
            return;
          }
        }

        if (!event.quizId) {
          alert('This scheduled quiz is not linked to a quiz record. Please recreate it from the Question Bank.');
          return;
        }

        const loaded = await loadQuizDetailForStart(quizManager, event.quizId, {
          force: true,
          quizNumber: eventQuizNumber,
        });
        if (!loaded.ok || !loaded.record) {
          alert(QUIZ_MISSING_QUESTIONS_MESSAGE);
          return;
        }

        const plannedRecord = loaded.record;
        const inProgressQuiz = {
          ...plannedRecord,
          status: QUIZ_STATUS.IN_PROGRESS,
          startTime:
            plannedRecord.startTime && plannedRecord.startTime !== 'No date'
              ? plannedRecord.startTime
              : new Date().toISOString(),
          plannedDate: plannedDate || plannedRecord.plannedDate || null,
          lastUpdated: new Date().toISOString(),
        };

        await quizManager.updateQuiz(plannedRecord.id, inProgressQuiz);

        const calEv =
          (calendarEvents || []).find((ev) => String(ev.id) === String(event.id)) ||
          (event.quizId != null
            ? (calendarEvents || []).find((ev) => String(ev.quizId) === String(event.quizId))
            : null);
        if (calEv && typeof upsertCalendarEvent === 'function') {
          await upsertCalendarEvent({
            ...calEv,
            status: 'in-progress',
            quizId: inProgressQuiz.id,
            quizNumber: inProgressQuiz.quizNumber,
            totalQuestions: inProgressQuiz.totalQuestions ?? inProgressQuiz.questions?.length ?? null,
          });
        }

        setCurrentQuiz(inProgressQuiz.questions);
        setIsResumingQuiz(true);
        setResumingQuizData(inProgressQuiz);
        navigateWithScroll(routes.quizById(inProgressQuiz.id));
        return;
      }

      if (event.status === 'in-progress') {
        if (!event.quizId) {
          alert(QUIZ_MISSING_QUESTIONS_MESSAGE);
          return;
        }

        const loaded = await loadQuizDetailForStart(quizManager, event.quizId, {
          force: true,
          quizNumber: eventQuizNumber,
        });
        if (!loaded.ok || !loaded.record) {
          alert(QUIZ_MISSING_QUESTIONS_MESSAGE);
          return;
        }

        const existingQuiz = loaded.record;
        setCurrentQuiz(existingQuiz.questions);
        setIsResumingQuiz(true);
        setResumingQuizData(existingQuiz);
        navigateWithScroll(routes.quizById(existingQuiz.id));
        return;
      }

      const adHocQuestions = event.questions || [];
      if (adHocQuestions.length > 0) {
        const adHocQuiz = quizManager.createNewQuiz(adHocQuestions);
        await quizManager.addQuiz(adHocQuiz);
        setCurrentQuiz(adHocQuiz.questions);
        setIsResumingQuiz(true);
        setResumingQuizData(adHocQuiz);
        navigateWithScroll(routes.quizById(adHocQuiz.id));
      }
    } catch (err) {
      const msg = err?.message || 'Failed to start quiz from calendar.';
      alert(msg);
    }
  };

  const handleResumeQuiz = async (quizData) => {
    if (!handleResumeQuiz._inFlight) handleResumeQuiz._inFlight = { quizId: null };
    const inflight = handleResumeQuiz._inFlight;
    const quizId = quizData?.id != null ? String(quizData.id) : null;
    if (quizId && inflight.quizId === quizId) return;
    inflight.quizId = quizId;

    try {
      const loaded = await loadQuizDetailForStart(quizManager, quizData?.id, {
        quizNumber: quizData?.quizNumber,
      });
      if (!loaded.ok || !loaded.record) {
        alert(QUIZ_MISSING_QUESTIONS_MESSAGE);
        return;
      }
      const hydrated = loaded.record;
      setCurrentQuiz(hydrated.questions || []);
      setIsResumingQuiz(true);
      setResumingQuizData(hydrated);
      navigateWithScroll(routes.quizById(hydrated.id));
    } finally {
      inflight.quizId = null;
    }
  };

  // Clear quiz state after completion
  const clearQuizState = () => {
    setCurrentQuiz(null);
    setIsResumingQuiz(false);
    setResumingQuizData(null);
    clearSavedResumeQuizId();
  };

  // Navigation helpers
  const handlePageChange = (page) => {
    navigateWithScroll(page);
    clearQuizState();
  };

  const handleLogoClick = () => {

    
    // Clear quiz state
    
    setCurrentQuiz(null);
    setIsResumingQuiz(false);
    setResumingQuizData(null);
    clearSavedResumeQuizId();
    
    
    // Always allow the user to visit the public Home page without
    // ending their session. The Home page "Login" button will route
    // signed-in users back into the app using the same session.
    navigateWithScroll(routes.home);
    

  };

  // When entering quiz page store resume id, clear on leave/finish
  useEffect(() => {
    if (location.pathname.startsWith(routes.quiz) && resumingQuizData) {
      setSavedResumeQuizId(resumingQuizData.id);
    } else if (!location.pathname.startsWith(routes.quiz)) {
      clearSavedResumeQuizId();
    }
  }, [location.pathname, resumingQuizData]);

  const QuizIndexRedirect = () => {
    const savedResumeId = getSavedResumeQuizId();
    const existing = savedResumeId ? findQuizByRouteId(savedResumeId) : null;
    const fallbackActiveQuiz = existing || (Array.isArray(inProgressQuizzes) ? inProgressQuizzes[0] : null);
    if (fallbackActiveQuiz) {
      return <Navigate to={routes.quizById(fallbackActiveQuiz.id)} replace />;
    }
    return <Navigate to={routes.selector} replace />;
  };

  const handleQuizRouteBack = useCallback(() => {
    clearQuizState();
    navigateWithScroll(routes.selector);
  }, [navigate]);

  return (
    <>
      <ScrollToTop />
      <CookieConsentBanner />
      <Routes>
        {/* Public Routes */}
         <Route path={routes.root} element={<Navigate to={routes.home} replace />} />
        
        <Route path={routes.home} element={
          <PublicRoute>
            <Homepage 
              onGetStarted={() => navigateWithScroll(user ? routes.selector : routes.signup)} 
              onLogin={() => navigateWithScroll(user ? routes.selector : routes.login)} 
            />
          </PublicRoute>
        } />
        
        <Route path={routes.login} element={
          <PublicRoute>
            <RedirectIfAuthed>
              <LoginPage 
                onLogin={handleLogin} 
                onSwitchToSignup={() => navigateWithScroll(routes.signup)}
                onBack={() => navigateWithScroll(routes.home)} 
              />
            </RedirectIfAuthed>
          </PublicRoute>
        } />
        
        <Route path={routes.signup} element={
          <PublicRoute>
            <RedirectIfAuthed>
              <SignupPage 
                onSignup={handleSignup} 
                onSwitchToLogin={() => navigateWithScroll(routes.login)}
                onBack={() => navigateWithScroll(routes.home)} 
              />
            </RedirectIfAuthed>
          </PublicRoute>
        } />

        {/* Auth Callback Route */}
        <Route path={routes.authCallback} element={<AuthCallback />} />
        <Route path={routes.resetPassword} element={<ResetPasswordPage />} />
        <Route path={routes.notFoundPage} element={<NotFoundPage />} />

        {/* Protected Routes */}
        <Route path={routes.questions} element={
          <ProtectedRoute>
            <SidebarLayout 
              currentPage="questions" 
              onPageChange={handlePageChange} 
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection())}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              {((questionsLoading && (!questionsArray || questionsArray.length === 0)) ||
                (allQuizzesLoading && !inProgressQuizzes)) ? (
                <div className="flex items-center justify-center h-full min-h-0">
                  <NewtonsCradle size="lg" text="Loading questions..." />
                </div>
              ) : (
                <QuestionLogger
                  questions={questionsArray || []}
                  loading={questionsLoading}
                  onAddQuestion={handleAddQuestion}
                  onUpdateQuestion={handleUpdateQuestion}
                  onDeleteQuestion={handleDeleteQuestion}
                  onBulkDeleteQuestions={handleBulkDeleteQuestions}
                  onDeleteAllQuestions={handleDeleteAllQuestions}
                  enableCopyId={true}
                />
              )}
            </SidebarLayout>
          </ProtectedRoute>
        } />

        <Route path={routes.selector} element={
          <ProtectedRoute>
            <SidebarLayout 
              currentPage="selector" 
              onPageChange={handlePageChange} 
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection())}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              {(((allQuizzesLoading && !inProgressQuizzes) ||
                 (catalogLoading && (!catalog || catalog.length === 0)) ||
                 questionBankAnswerSummaryLoading)) ? (
                <div className="flex items-center justify-center h-full min-h-0">
                  <NewtonsCradle size="lg" text="Loading questions..." />
                </div>
              ) : (
                (() => {
                  const catalogList = Array.isArray(catalog) ? catalog : [];
                  return (
                    <QuestionSelector
                      questions={catalogList}
                      onStartQuiz={handleStartQuiz}
                      onResumeQuiz={handleResumeQuiz}
                      inProgressQuizzes={inProgressQuizzes || []}
                      quizManager={quizManager}
                      completedQuizzes={completedQuizzes}
                      useQuestionBankSummary
                      questionBankAnswerSummary={questionBankAnswerSummary ?? {}}
                      questionBankLatestAttempts={questionBankLatestAttempts}
                    />
                  );
                })()
              )}
            </SidebarLayout>
          </ProtectedRoute>
        } />

        <Route path={routes.reviewMistakes} element={
          <ProtectedRoute>
            <SidebarLayout 
              currentPage="reviewMistakes" 
              onPageChange={handlePageChange} 
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection())}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              <Suspense fallback={
                <div className="flex items-center justify-center h-full min-h-0">
                  <NewtonsCradle size="lg" text="Loading review mistakes..." />
                </div>
              }>
                <ReviewMistakesPage
                  onStartQuiz={handleStartQuiz}
                />
              </Suspense>
            </SidebarLayout>
          </ProtectedRoute>
        } />

        <Route path={routes.drills} element={
          <ProtectedRoute>
            <SidebarLayout 
              currentPage="drills" 
              onPageChange={handlePageChange} 
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection())}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              {((catalogLoading && (!catalog || catalog.length === 0)) ||
                 questionBankAnswerSummaryLoading) ? (
                <div className="flex items-center justify-center h-full min-h-0">
                  <NewtonsCradle size="lg" text="Loading question bank..." />
                </div>
              ) : (
                (() => {
                  const catalogList = Array.isArray(catalog) ? catalog : [];
                  return (
                    <Suspense fallback={
                      <div className="flex items-center justify-center h-full min-h-0">
                        <NewtonsCradle size="lg" text="Loading drills..." />
                      </div>
                    }>
                      <DrillsPage
                        questions={catalogList}
                        questionBankAnswerSummary={questionBankAnswerSummary ?? {}}
                        onStartDrill={handleStartDrill}
                      />
                    </Suspense>
                  );
                })()
              )}
            </SidebarLayout>
          </ProtectedRoute>
        } />

        <Route path={routes.quiz} element={
          <ProtectedRoute>
            <QuizIndexRedirect />
          </ProtectedRoute>
        } />

        <Route path={routes.quizById(':quizId')} element={
          <ProtectedRoute>
            <div className="h-screen w-full overflow-hidden">
              <QuizRouteContent
                resumingQuizData={resumingQuizData}
                findQuizByRouteId={findQuizByRouteId}
                allQuizzes={allQuizzes}
                inProgressQuizzes={inProgressQuizzes}
                allQuizzesLoading={allQuizzesLoading}
                quizManager={quizManager}
                onBack={handleQuizRouteBack}
              />
            </div>
          </ProtectedRoute>
        } />

        <Route path={routes.historyWithOptionalQuizId} element={
          <ProtectedRoute>
            <SidebarLayout
              currentPage="history"
              onPageChange={handlePageChange}
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection())}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              <QuizHistory
                onBack={() => navigateWithScroll(routes.selector)}
                onResumeQuiz={handleResumeQuiz}
                quizManager={quizManager}
                allQuizzes={allQuizzes}
                allQuizzesLoading={allQuizzesLoading}
                inProgressQuizzes={inProgressQuizzes}
                completedQuizzes={completedQuizzes}
              />
            </SidebarLayout>
          </ProtectedRoute>
        } />

        <Route path={routes.analytics} element={
          <ProtectedRoute>
            <SidebarLayout 
              currentPage="analytics" 
              onPageChange={handlePageChange} 
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection())}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              {(catalogLoading && (!catalog || catalog.length === 0)) ? (
                <div className="flex items-center justify-center h-full min-h-0">
                  <NewtonsCradle size="lg" text="Loading..." />
                </div>
              ) : (
                (() => {
                  const catalogList = Array.isArray(catalog) ? catalog : [];

                  const catalogQuestionsAttempted = catalogList.filter((catalogQuestion) => {
                    if (!questionAnswers || !questionAnswers[catalogQuestion.id]) {
                      return false;
                    }
                    const answers = questionAnswers[catalogQuestion.id];
                    if (!Array.isArray(answers) || answers.length === 0) {
                      return false;
                    }
                    return answers.some(
                      (answer) => answer && (answer.isCorrect === true || answer.isCorrect === false),
                    );
                  });
                  const reportDisplayName =
                    (typeof user?.user_metadata?.full_name === 'string' &&
                      user.user_metadata.full_name.trim()) ||
                    (typeof user?.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
                    '';
                  const reportEmail = typeof user?.email === 'string' ? user.email.trim() : undefined;
                  const reportMemberSince = user?.created_at
                    ? new Date(user.created_at).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : undefined;
                  return (
                    <AnalyticsPage
                      questions={catalogQuestionsAttempted}
                      questionAnswers={questionAnswers}
                      completedQuizzes={completedQuizzes}
                      inProgressQuizzes={inProgressQuizzes}
                      allQuizzes={allQuizzes}
                      allQuizzesLoading={allQuizzesLoading}
                      reportUser={
                        reportDisplayName || reportEmail || reportMemberSince
                          ? {
                              displayName: reportDisplayName || undefined,
                              name: reportDisplayName || undefined,
                              email: reportEmail,
                              memberSince: reportMemberSince,
                            }
                          : undefined
                      }
                    />
                  );
                })()
              )}
            </SidebarLayout>
          </ProtectedRoute>
        } />

        <Route path={routes.calendar} element={
          <ProtectedRoute>
            <SidebarLayout 
              currentPage="calendar" 
              onPageChange={handlePageChange} 
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection())}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              <CalendarPage
                onStartQuiz={handleStartQuizFromCalendar}
                calendarEvents={calendarEvents}
                upsertCalendarEvents={upsertCalendarEvents}
                upsertCalendarEvent={upsertCalendarEvent}
                deleteCalendarEvent={deleteCalendarEvent}
                quizManager={quizManager}
                completedQuizzes={completedQuizzes}
                inProgressQuizzes={inProgressQuizzes}
                allQuizzesLoading={allQuizzesLoading}
              />
            </SidebarLayout>
          </ProtectedRoute>
        } />

        <Route path={routes.profile} element={
          <ProtectedRoute>
            <SidebarLayout 
              currentPage="profile" 
              onPageChange={handlePageChange} 
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection())}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              <Profile onBack={() => navigateWithScroll(routes.questions)} />
            </SidebarLayout>
          </ProtectedRoute>
        } />

        <Route path={routes.account} element={<Navigate to={routes.accountSection('preferences')} replace />} />
        <Route path={routes.accountSectionPath} element={
          <ProtectedRoute>
            <SidebarLayout 
              currentPage="account" 
              onPageChange={handlePageChange} 
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection('preferences'))}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              <AccountPage />
            </SidebarLayout>
          </ProtectedRoute>
        } />

        {/* Footer/Legal/Company pages */}
        <Route path={routes.about} element={<AboutPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.careers} element={<CareersPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.contact} element={<PageWithReturnBack Page={ContactPage} fallback={routes.home} />} />
        <Route path={routes.privacyPolicy} element={<PageWithReturnBack Page={PrivacyPolicyPage} fallback={routes.home} />} />
        <Route path={routes.terms} element={<PageWithReturnBack Page={TermsPage} fallback={routes.home} />} />
        <Route path={routes.help} element={<PageWithReturnBack Page={HelpCenterPage} fallback={routes.home} />} />
        <Route path={routes.blog} element={<BlogPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.cookies} element={<CookiePolicyPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.press} element={<PressPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.dashboard} element={<DashboardPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.studyPlans} element={<StudyPlansPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.practiceTests} element={<PracticeTestsPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.mobile} element={<MobileAppPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.gdpr} element={<GDPRPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.community} element={<CommunityPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.tutorials} element={<TutorialsPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.apiDocs} element={<APIDocsPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.status} element={<StatusPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.features} element={<FeaturesPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.pricing} element={<PricingPage onBack={() => navigateWithScroll(routes.home)} />} />
        <Route path={routes.admin} element={
          <ProtectedAdminRoute>
            <SidebarLayout 
              currentPage="admin" 
              onPageChange={handlePageChange} 
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection())}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              <AdminPage />
            </SidebarLayout>
          </ProtectedAdminRoute>
        } />
        <Route path={routes.systemTestLab} element={
          <ProtectedAdminRoute>
            <SidebarLayout 
              currentPage="system-test-lab" 
              onPageChange={handlePageChange} 
              onLogout={handleLogout}
              onAccountClick={() => navigateWithScroll(routes.accountSection())}
              onProfileClick={() => navigateWithScroll(routes.profile)}
              onHomeClick={handleLogoClick}
            >
              <SystemTestLab />
            </SidebarLayout>
          </ProtectedAdminRoute>
        } />
        {/* Placeholder for remaining /coming-soon/:slug */}
        <Route path={routes.comingSoonBySlug(':slug')} element={<ComingSoonPage title={null} />} />

        {/* Redirect any unknown routes */}
         <Route path={routes.notFound} element={<Navigate to={user ? routes.selector : routes.home} replace />} />
      </Routes>
      
      {/* Undo Toast */}
      <UndoToast />
    </>
  );
}



export default App; 