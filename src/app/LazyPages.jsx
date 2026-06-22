// Code-split page imports with a shared loading spinner and error boundary.
import React, { Suspense, lazy } from 'react';
import NewtonsCradle from '../components/ui/NewtonsCradle';

// Loading fallback component
const LoadingFallback = ({ text = "Loading..." }) => (
  <div className="flex items-center justify-center h-64 homepage-bg">
    <NewtonsCradle size="md" text={text} />
  </div>
);

// Error boundary for lazy components
class LazyComponentError extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {

  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center h-64 homepage-bg">
          <div className="text-center">
            <p className="homepage-text-primary mb-2">Failed to load component</p>
            <button 
              onClick={() => window.location.reload()} 
              className="homepage-cta-primary px-4 py-2 rounded text-white"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Lazy-loaded components — use explicit .jsx paths so Vite always resolves the same module URL
// (avoids dev/HMR edge cases from ambiguous or stale chunk paths).
export const LazyAnalyticsPage = lazy(() => import('../pages/AnalyticsPage.jsx'));
export const LazyQuestionLogger = lazy(() => import('../pages/QuestionLogger.jsx'));
export const LazyQuizPage = lazy(() => import('../pages/QuizPage.jsx'));
export const LazyCalendarPage = lazy(() => import('../pages/CalendarPage.jsx'));

// HOC for wrapping lazy components
export const withLazyLoading = (LazyComponent, loadingText) => (props) => (
  <LazyComponentError>
    <Suspense fallback={<LoadingFallback text={loadingText} />}>
      <LazyComponent {...props} />
    </Suspense>
  </LazyComponentError>
);

// Pre-wrapped components ready to use
export const AnalyticsPage = withLazyLoading(LazyAnalyticsPage, "Loading analytics...");
export const QuestionLogger = withLazyLoading(LazyQuestionLogger, "Loading question editor...");
export const QuizPage = withLazyLoading(LazyQuizPage, "Loading quiz...");
export const CalendarPage = withLazyLoading(LazyCalendarPage, "Loading calendar..."); 