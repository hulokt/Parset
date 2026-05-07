import React from 'react';
import { Play, Clock, CheckCircle2, Trash2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion } from 'framer-motion';

const ModernQuizCard = React.forwardRef(function ModernQuizCard({
  event, 
  onStart, 
  onDelete,
  className 
}, ref) {
  const getStatusConfig = () => {
    switch (event.status) {
      case 'completed':
        return {
          bg: 'bg-slate-50 dark:bg-slate-800/50',
          border: 'border-slate-200 dark:border-slate-700',
          icon: CheckCircle2,
          iconColor: 'text-emerald-500',
          badge: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300',
          label: 'Completed'
        };
      case 'in-progress':
        return {
          bg: 'bg-slate-50 dark:bg-slate-800/50',
          border: 'border-slate-200 dark:border-slate-700',
          icon: Clock,
          iconColor: 'text-amber-500',
          badge: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300',
          label: 'In Progress'
        };
      default:
        return {
          bg: 'bg-slate-50 dark:bg-slate-800/50',
          border: 'border-slate-200 dark:border-slate-700',
          icon: Clock,
          iconColor: 'text-blue-500',
          badge: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300',
          label: 'Planned'
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;

  const formatScore = (score) => {
    return typeof score === 'number' ? Math.round(score) : '--';
  };

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={cn(
        "group rounded-xl border p-4 transition-all duration-200 hover:shadow-md",
        config.bg,
        config.border,
        event.status !== 'completed' && "cursor-pointer",
        className
      )}
      onClick={() => event.status !== 'completed' && onStart?.(event)}
    >
      <div className="flex items-center justify-between">
        {/* Left side */}
        <div className="flex items-center gap-3">
          <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", config.badge)}>
            <Icon className={cn("w-4 h-4", config.iconColor)} />
          </div>
          <div>
            <h4 className="font-medium text-slate-900 dark:text-white text-sm">
              {event.title || `Quiz #${event.quizNumber || ''}`}
            </h4>
            <div className="flex items-center gap-2 mt-1">
              <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full", config.badge)}>
                {config.label}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {event.questions?.length || 0} questions
              </span>
              {event.status === 'completed' && event.score !== undefined && (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {formatScore(event.score)}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right side - Actions */}
        <div className="flex items-center gap-2">
          {event.status !== 'completed' && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={(e) => {
                e.stopPropagation();
                onStart?.(event);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <Play className="w-3 h-3" fill="currentColor" />
              {event.status === 'in-progress' ? 'Continue' : 'Start'}
            </motion.button>
          )}
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={(e) => {
              e.stopPropagation();
              onDelete?.(event);
            }}
            className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors opacity-0 group-hover:opacity-100"
          >
            <Trash2 className="w-4 h-4" />
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
});

ModernQuizCard.displayName = 'ModernQuizCard';

export default ModernQuizCard;
