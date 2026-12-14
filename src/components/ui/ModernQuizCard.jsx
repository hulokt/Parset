// Calendar tile for a planned, in-progress, or completed quiz.
import React from 'react';
import { Play, Clock, CheckCircle2, Trash2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion } from 'framer-motion';

const ModernQuizCard = React.forwardRef(function ModernQuizCard(
  { event, onStart, onDelete, className },
  ref,
) {
  const getStatusConfig = () => {
    switch (event.status) {
      case 'completed':
        return {
          surface:
            'bg-[var(--paper)] dark:bg-[rgba(30,41,59,0.2)] border-[var(--line)] dark:border-slate-600/35',
          wellClass: 'modern-quiz-card__well modern-quiz-card__well--completed',
          pillClass: 'modern-quiz-card__pill modern-quiz-card__pill--completed',
          icon: CheckCircle2,
          iconClass: 'modern-quiz-card__icon modern-quiz-card__icon--completed',
          label: 'Completed',
        };
      case 'in-progress':
        return {
          surface:
            'bg-[var(--paper)] dark:bg-[rgba(30,41,59,0.2)] border-[var(--line)] dark:border-slate-600/35',
          wellClass: 'modern-quiz-card__well modern-quiz-card__well--progress',
          pillClass: 'modern-quiz-card__pill modern-quiz-card__pill--progress',
          icon: Clock,
          iconClass: 'modern-quiz-card__icon modern-quiz-card__icon--progress',
          label: 'In Progress',
        };
      default:
        return {
          surface:
            'bg-[var(--paper)] dark:bg-[rgba(30,41,59,0.2)] border-[var(--line)] dark:border-slate-600/35',
          wellClass: 'modern-quiz-card__well modern-quiz-card__well--planned',
          pillClass: 'modern-quiz-card__pill modern-quiz-card__pill--planned',
          icon: Clock,
          iconClass: 'modern-quiz-card__icon modern-quiz-card__icon--planned',
          label: 'Planned',
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;

  const formatScore = (score) => {
    return typeof score === 'number' ? Math.round(score) : '--';
  };

  const qCount = (() => {
    const fromArr = Array.isArray(event.questions) ? event.questions.length : 0;
    if (fromArr > 0) return fromArr;
    if (typeof event.totalQuestions === 'number' && event.totalQuestions > 0) return event.totalQuestions;
    const meta = event.metadata && typeof event.metadata === 'object' ? event.metadata : null;
    if (typeof meta?.totalQuestions === 'number' && meta.totalQuestions > 0) return meta.totalQuestions;
    if (typeof meta?.total_questions === 'number' && meta.total_questions > 0) return meta.total_questions;
    return 0;
  })();

  const questionLabel =
    qCount > 0
      ? `${qCount} questions`
      : event.status === 'planned' || event.status === 'in-progress'
        ? 'Missing questions'
        : '0 questions';

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={cn(
        'modern-quiz-card group rounded-xl border border-l-[3px] border-l-[color:var(--ink)] p-4 transition-colors duration-150',
        config.surface,
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className={config.wellClass}>
            <Icon className={cn('h-4 w-4', config.iconClass)} />
          </div>
          <div className="min-w-0">
            <h4 className="truncate text-sm font-medium text-slate-900 dark:text-white">
              {event.title || `Quiz #${event.quizNumber || ''}`}
            </h4>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className={config.pillClass}>{config.label}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">{questionLabel}</span>
              {event.status === 'completed' && event.score !== undefined && (
                <span className="modern-quiz-card__score">{formatScore(event.score)}%</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {event.status !== 'completed' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStart?.(event);
              }}
              className="modern-quiz-card__start inline-flex items-center gap-1.5 rounded-lg border border-[var(--ink)] bg-[var(--ink)] px-3 py-1.5 text-xs font-medium text-[var(--cream)] transition-opacity hover:opacity-90"
            >
              <Play className="h-3 w-3" fill="currentColor" />
              {event.status === 'in-progress' ? 'Continue' : 'Start'}
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete?.(event);
            }}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
            aria-label="Delete quiz from calendar"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.div>
  );
});

ModernQuizCard.displayName = 'ModernQuizCard';

export default ModernQuizCard;
