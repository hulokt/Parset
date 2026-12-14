// Quiz lifecycle: create, auto-save, and persist user quizzes to Supabase.
import { useAllQuizzes, useQuestionAnswers } from '../../hooks/useUserData';
import React from 'react';
import { dbLogStart, dbLogSuccess, dbLogError } from '../../lib/dbLogger';
import { fetchNextQuizNumber } from '../../lib/quizNumbering';
import { buildQuizSummaryFromRuntimeState } from '../../lib/quizSummary';
import { getQuizDeleteErrorMessage } from '../../lib/quizDeleteErrors';

// Quiz status constants
export const QUIZ_STATUS = {
  PLANNED: 'planned',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed'
};

const BASE64_RASTER_IMAGE_PREFIX = /^data:image\/(png|jpeg|jpg|webp);base64,/i;

// Strip base64 blobs and signed URLs from saved quiz rows; keep stable storage paths only.
function sanitizeQuestionForStorage(question) {
  const cleaned = { ...question };

  const shouldKeepImage = (value) => {
    if (typeof value !== 'string') return false;
    if (BASE64_RASTER_IMAGE_PREFIX.test(value)) return false;
    if (value.includes('/object/sign/question-images/')) return false;
    if (/^https?:\/\//i.test(value)) return true;
    if (/^(users|catalog)\//i.test(value)) return true;
    if (/^data:image\/svg\+xml/i.test(value)) return true;
    return false;
  };

  const heavyKeys = [
    'image', 'imageData', 'passageImageData',
    'solutionImage', 'solutionImageData', 'figureImage', 'figureImageData',
    'images', 'screenshots',
  ];
  for (const key of heavyKeys) {
    if (key in cleaned) delete cleaned[key];
  }

  if ('passageImage' in cleaned && !shouldKeepImage(cleaned.passageImage)) {
    delete cleaned.passageImage;
  }
  if ('explanationImage' in cleaned && !shouldKeepImage(cleaned.explanationImage)) {
    delete cleaned.explanationImage;
  }

  if ('passageImagePath' in cleaned) {
    const path = cleaned.passageImagePath;
    if (
      typeof path !== 'string' ||
      BASE64_RASTER_IMAGE_PREFIX.test(path) ||
      path.includes('/object/sign/question-images/') ||
      /^https?:\/\//i.test(path)
    ) {
      cleaned.passageImagePath = null;
    }
  }
  if ('explanationImagePath' in cleaned) {
    const path = cleaned.explanationImagePath;
    if (
      typeof path !== 'string' ||
      BASE64_RASTER_IMAGE_PREFIX.test(path) ||
      path.includes('/object/sign/question-images/') ||
      /^https?:\/\//i.test(path)
    ) {
      cleaned.explanationImagePath = null;
    }
  }

  for (const [key, value] of Object.entries(cleaned)) {
    if (
      typeof value === 'string' &&
      value.length > 50_000 &&
      key !== 'passageImage' &&
      key !== 'explanationImage'
    ) {
      delete cleaned[key];
    }
  }
  return cleaned;
}

// QuizManager class to handle unified quiz operations
export class QuizManager {
  constructor(
    allQuizzes,
    upsertAllQuizzes,
    refreshAllQuizzes,
    ensureQuizDetail = null,
    updateAllQuizzesRef = null,
    deleteOneQuiz = null,
    deleteAllQuizzesData = null,
  ) {
    this.allQuizzes = Array.isArray(allQuizzes) ? allQuizzes : [];
    this.upsertAllQuizzes = upsertAllQuizzes;
    this.refreshAllQuizzes = refreshAllQuizzes;
    this.ensureQuizDetailFn = ensureQuizDetail;
    this.updateAllQuizzesRef = updateAllQuizzesRef;
    this.deleteOneQuizFn = deleteOneQuiz;
    this.deleteAllQuizzesDataFn = deleteAllQuizzesData;
  }

  // Update the internal allQuizzes reference
  updateAllQuizzes(newAllQuizzes) {
    this.allQuizzes = Array.isArray(newAllQuizzes) ? newAllQuizzes : [];
  }

  async ensureQuizDetail(quizId, opts) {
    if (typeof this.ensureQuizDetailFn !== 'function') {
      return this.findQuizById(quizId);
    }
    const detailed = await this.ensureQuizDetailFn(quizId, opts);
    if (detailed) {
      this.allQuizzes = this.allQuizzes.map((quiz) =>
        String(quiz.id) === String(detailed.id) ? detailed : quiz
      );
    }
    return detailed;
  }

  // Get the next quiz number based on existing quizzes
  getNextQuizNumber() {
    // Start numbering at 1. Simply take the highest existing quizNumber and add 1.
    if (!Array.isArray(this.allQuizzes) || this.allQuizzes.length === 0) {
      return 1;
    }

    const nums = this.allQuizzes
      .map(q => (typeof q.quizNumber === 'number' ? q.quizNumber : parseInt(q.quizNumber, 10)))
      .filter(n => !isNaN(n) && n >= 1);

    if (nums.length === 0) return 1;

    return Math.max(...nums) + 1;
  }

  // Create a new quiz with proper numbering (quizNumber assigned in addQuiz via server RPC).
  createNewQuiz(questions, startTime = new Date().toISOString(), options = {}) {
    const newQuiz = {
      id: Date.now() + Math.floor(Math.random() * 1000000),
      quizNumber: Number.isFinite(Number(options.quizNumber)) ? Number(options.quizNumber) : null,
      questions: questions.map(q => ({ ...q, userAnswer: null, isCorrect: null, flagged: false })),
      userAnswers: {},
      currentQuestionIndex: 0,
      flaggedQuestions: [],
      categories: options.categories ?? {
        section: questions[0]?.section || 'Mixed',
        domain: questions[0]?.domain || 'Mixed',
        questionType: questions[0]?.questionType || 'Mixed'
      },
      quizTitle: options.quizTitle ?? null,
      quizType: options.quizType ?? null,
      quizMode: options.quizMode === 'testing' ? 'testing' : 'practice',
      timerType: options.timerType === 'countdown' ? 'countdown' : 'stopwatch',
      durationMinutes:
        options.timerType === 'countdown' && Number.isFinite(Number(options.durationMinutes))
          ? Math.max(1, Math.round(Number(options.durationMinutes)))
          : null,
      startedFrom: options.startedFrom ?? null,
      timeLimitSeconds: (() => {
        if (Number.isFinite(Number(options.timeLimitSeconds)) && Number(options.timeLimitSeconds) > 0) {
          return Math.round(Number(options.timeLimitSeconds));
        }
        if (
          options.timerType === 'countdown' &&
          Number.isFinite(Number(options.durationMinutes)) &&
          Number(options.durationMinutes) > 0
        ) {
          return Math.round(Number(options.durationMinutes) * 60);
        }
        return null;
      })(),
      startTime: startTime,
      lastUpdated: startTime,
      status: QUIZ_STATUS.IN_PROGRESS,
      timeSpent: 0,
      eliminatedOptions: {},
      eliminationMode: false
    };

    return newQuiz;
  }

  // Create a planned quiz (scheduled for future; quizNumber assigned in addQuiz).
  createPlannedQuiz(questions, plannedDate, options = {}) {
    const newQuiz = {
      id: Date.now() + Math.floor(Math.random() * 1000000),
      quizNumber: Number.isFinite(Number(options.quizNumber)) ? Number(options.quizNumber) : null,
      totalQuestions: questions.length,
      questions: questions.map(q => ({ ...q, userAnswer: null, isCorrect: null, flagged: false })),
      userAnswers: {},
      currentQuestionIndex: 0,
      flaggedQuestions: [],
      categories: {
        section: questions[0]?.section || 'Mixed',
        domain: questions[0]?.domain || 'Mixed',
        questionType: questions[0]?.questionType || 'Mixed'
      },
      plannedDate: plannedDate,
      startTime: null, // Will be set when quiz actually starts
      lastUpdated: new Date().toISOString(),
      status: QUIZ_STATUS.PLANNED,
      timeSpent: 0
    };

    return newQuiz;
  }

  // Add a new quiz to the array
  async addQuiz(newQuiz) {
    let quiz = newQuiz;
    if (!Array.isArray(quiz?.questions) || quiz.questions.length === 0) {
      throw new Error('Cannot save a quiz without questions');
    }
    if (!Number.isFinite(Number(quiz.quizNumber))) {
      quiz = {
        ...quiz,
        quizNumber: await fetchNextQuizNumber(undefined, () => this.getNextQuizNumber()),
      };
    }
    const updatedQuizzes = [...this.allQuizzes, quiz];
    this.allQuizzes = updatedQuizzes;
    const logId = dbLogStart('QuizManager.addQuiz', 'upsert all quizzes', { nextCount: updatedQuizzes.length })
    try {
      await this.upsertAllQuizzes(updatedQuizzes);
      dbLogSuccess('QuizManager.addQuiz', logId, { upsertOk: true })
      return quiz;
    } catch (e) {
      this.allQuizzes = this.allQuizzes.filter((q) => String(q.id) !== String(quiz.id));
      dbLogError('QuizManager.addQuiz', logId, e)
      throw e
    }
  }

  // Update an existing quiz
  async updateQuiz(quizId, updates) {
    const merged = this.allQuizzes.find((quiz) => String(quiz.id) === String(quizId));
    const next = merged ? { ...merged, ...updates, lastUpdated: new Date().toISOString() } : updates;
    const questionCount = Array.isArray(next?.questions) ? next.questions.length : 0;
    const totalQuestions = Number(next?.totalQuestions) || questionCount;
    if (
      (next?.status === QUIZ_STATUS.IN_PROGRESS || next?.status === QUIZ_STATUS.PLANNED) &&
      totalQuestions === 0
    ) {
      throw new Error('Cannot update quiz without questions');
    }

    const updatedQuizzes = this.allQuizzes.map(quiz => 
      String(quiz.id) === String(quizId) ? next : quiz
    );
    
    this.allQuizzes = updatedQuizzes;
    const logId = dbLogStart('QuizManager.updateQuiz', 'upsert all quizzes', { id: quizId })
    try {
      await this.upsertAllQuizzes(updatedQuizzes);
      dbLogSuccess('QuizManager.updateQuiz', logId, { upsertOk: true });
      return next;
    } catch (error) {
      dbLogError('QuizManager.updateQuiz', logId, error);
      throw error;
    }
  }

  // Save quiz progress (for auto-save during quiz)
  async saveQuiz(quizData) {
    const quizzes = Array.isArray(this.allQuizzes) ? this.allQuizzes : [];
    const summarized = buildQuizSummaryFromRuntimeState(quizData);
    const existingIndex = quizzes.findIndex(q => String(q.id) === String(summarized.id));

    const sanitizedQuizData = {
      ...summarized,
      status: summarized.status ?? QUIZ_STATUS.IN_PROGRESS,
      questions: Array.isArray(summarized.questions)
        ? summarized.questions.map(sanitizeQuestionForStorage)
        : summarized.questions,
    };

    let updatedQuizzes;
    if (existingIndex >= 0) {
      updatedQuizzes = [...quizzes];
      updatedQuizzes[existingIndex] = sanitizedQuizData;
    } else {
      updatedQuizzes = [...quizzes, sanitizedQuizData];
    }

    this.allQuizzes = updatedQuizzes;
    const logId = dbLogStart('QuizManager.saveQuiz', 'upsert all quizzes', { id: summarized.id })
    try {
      await this.upsertAllQuizzes(updatedQuizzes);
      dbLogSuccess('QuizManager.saveQuiz', logId, { upsertOk: true })
      return sanitizedQuizData;
    } catch (error) {
      dbLogError('QuizManager.saveQuiz', logId, error)
      throw error;
    }
  }

  // Finish a quiz (complete it and move to completed status)
  async finishQuiz(quizData, syncedQuestions, userAnswers, flaggedQuestions, elapsedTime = 0) {
    if (!quizData || !syncedQuestions || syncedQuestions.length === 0) {
      throw new Error('Invalid quiz data or questions provided to finishQuiz');
    }

    const summarized = buildQuizSummaryFromRuntimeState(
      {
        ...quizData,
        questions: syncedQuestions,
        userAnswers,
        flaggedQuestions: Array.from(flaggedQuestions || []),
        timeSpent: elapsedTime || quizData.timeSpent || 0,
        status: QUIZ_STATUS.COMPLETED,
        endTime: new Date().toISOString(),
        date: new Date().toISOString(),
      },
      { elapsedSeconds: elapsedTime || quizData.timeSpent || 0 },
    );

    const sanitizedQuestions = summarized.questions.map(sanitizeQuestionForStorage);

    const completedQuiz = {
      ...summarized,
      questions: sanitizedQuestions,
      flaggedQuestions: Array.from(flaggedQuestions || []),
    };

    // Check if the quiz exists in the array (normalize ID comparison)
    const existingIndex = this.allQuizzes.findIndex(quiz => String(quiz.id) === String(quizData.id));
    
    let updatedQuizzes;
    if (existingIndex >= 0) {
      // Update existing quiz
      updatedQuizzes = [...this.allQuizzes];
      updatedQuizzes[existingIndex] = completedQuiz;
    } else {
      // Add new quiz (this happens when quiz was never auto-saved)
      updatedQuizzes = [...this.allQuizzes, completedQuiz];
    }

    const logId = dbLogStart('QuizManager.finishQuiz', 'upsert all quizzes', { id: quizData.id, score: completedQuiz.score })
    await this.upsertAllQuizzes(updatedQuizzes);
    dbLogSuccess('QuizManager.finishQuiz', logId, { upsertOk: true })
    this.allQuizzes = updatedQuizzes;
    return completedQuiz;
  }

  // Update entire quiz array (for migration purposes)
  async updateQuizzes(quizzes) {
    const logId = dbLogStart('QuizManager.updateQuizzes', 'upsert all quizzes', { nextCount: (quizzes||[]).length })
    await this.upsertAllQuizzes(quizzes, { deleteMissing: true });
    dbLogSuccess('QuizManager.updateQuizzes', logId, { upsertOk: true })
    this.allQuizzes = quizzes;
  }

  // Refresh quizzes (alias for refreshAllQuizzes)
  async refreshQuizzes() {
    const logId = dbLogStart('QuizManager.refreshQuizzes', 'refreshAllQuizzes')
    await this.refreshAllQuizzes();
    dbLogSuccess('QuizManager.refreshQuizzes', logId)
  }

  // Complete a quiz (move from in-progress to completed)
  async completeQuiz(quizId, finalData) {
    const quiz = this.allQuizzes.find(q => q.id === quizId);
    if (!quiz) return null;

    const completedQuiz = {
      ...quiz,
      ...finalData,
      status: QUIZ_STATUS.COMPLETED,
      endTime: new Date().toISOString(),
      lastUpdated: new Date().toISOString()
    };

    const updatedQuizzes = this.allQuizzes.map(q => 
      q.id === quizId ? completedQuiz : q
    );
    
    const logId = dbLogStart('QuizManager.completeQuiz', 'upsert all quizzes', { id: quizId })
    await this.upsertAllQuizzes(updatedQuizzes);
    dbLogSuccess('QuizManager.completeQuiz', logId, { upsertOk: true })
    return completedQuiz;
  }

  // Delete a quiz while keeping historical quiz numbers stable
  async deleteQuiz(quizId) {
    const quizToDelete = this.allQuizzes.find(
      (q) => String(q?.id) === String(quizId),
    );

    if (!quizToDelete) {
      return false;
    }

    if (typeof this.deleteOneQuizFn !== 'function') {
      throw new Error('Quiz delete is not available');
    }

    try {
      await this.deleteOneQuizFn(quizId);
    } catch (error) {
      const mapped = new Error(getQuizDeleteErrorMessage(error));
      mapped.cause = error;
      throw mapped;
    }

    this.allQuizzes = this.allQuizzes.filter(
      (q) => String(q?.id) !== String(quizId),
    );
    if (typeof this.updateAllQuizzesRef === 'function') {
      this.updateAllQuizzesRef(this.allQuizzes);
    }

    return true;
  }

  // Get quizzes by status
  getQuizzesByStatus(status) {
    return this.allQuizzes.filter(quiz => quiz.status === status);
  }

  // Get in-progress quizzes
  getInProgressQuizzes() {
    return this.getQuizzesByStatus(QUIZ_STATUS.IN_PROGRESS);
  }

  // Get completed quizzes
  getCompletedQuizzes() {
    return this.getQuizzesByStatus(QUIZ_STATUS.COMPLETED);
  }

  // Get all quizzes
  getAllQuizzes() {
    return this.allQuizzes || [];
  }

  // Find quiz by ID
  findQuizById(quizId) {
    // Convert quizId to number for comparison, as IDs are typically stored as numbers
    const numericQuizId = typeof quizId === 'string' ? parseInt(quizId, 10) : quizId;
    return this.allQuizzes.find(quiz => {
      const quizNumericId = typeof quiz.id === 'string' ? parseInt(quiz.id, 10) : quiz.id;
      return quizNumericId === numericQuizId;
    });
  }

  // Get quiz by number
  findQuizByNumber(quizNumber) {
    return this.allQuizzes.find(quiz => quiz.quizNumber === quizNumber);
  }

  // Delete ALL quizzes in one bulk request (no per-row loop)
  async deleteAllQuizzes() {
    if (typeof this.deleteAllQuizzesDataFn !== 'function') {
      throw new Error('Bulk quiz delete is not available');
    }

    const logId = dbLogStart('QuizManager.deleteAllQuizzes', 'delete all quizzes', {
      nextCount: 0,
    });
    try {
      await this.deleteAllQuizzesDataFn();
    } catch (error) {
      dbLogError('QuizManager.deleteAllQuizzes', logId, error);
      const mapped = new Error(getQuizDeleteErrorMessage(error));
      mapped.cause = error;
      throw mapped;
    }

    this.allQuizzes = [];
    if (typeof this.updateAllQuizzesRef === 'function') {
      this.updateAllQuizzesRef(this.allQuizzes);
    }
    dbLogSuccess('QuizManager.deleteAllQuizzes', logId, { deleteOk: true });
  }
}

// React hook to use QuizManager
export const useQuizManager = (options) => {
  const {
    data: allQuizzes,
    upsertData: upsertAllQuizzes,
    refreshData: refreshAllQuizzes,
    ensureDetail: ensureQuizDetail,
    deleteOneQuiz,
    deleteData: deleteAllQuizzesData,
    loading: allQuizzesLoading,
  } = useAllQuizzes(options);

  // Create a ref to hold the QuizManager instance
  const quizManagerRef = React.useRef(null);

  // Create or update the QuizManager instance
  if (!quizManagerRef.current) {
    quizManagerRef.current = new QuizManager(
      allQuizzes,
      upsertAllQuizzes,
      refreshAllQuizzes,
      ensureQuizDetail,
      null,
      deleteOneQuiz,
      deleteAllQuizzesData,
    );
  } else {
    // Update the QuizManager's internal reference when allQuizzes changes
    quizManagerRef.current.updateAllQuizzes(allQuizzes);
    quizManagerRef.current.ensureQuizDetailFn = ensureQuizDetail;
    quizManagerRef.current.deleteOneQuizFn = deleteOneQuiz;
    quizManagerRef.current.deleteAllQuizzesDataFn = deleteAllQuizzesData;
  }

  // Use useMemo to prevent infinite re-renders
  const inProgressQuizzes = React.useMemo(() => {
    return quizManagerRef.current.getInProgressQuizzes();
  }, [allQuizzes]);

  const completedQuizzes = React.useMemo(() => {
    return quizManagerRef.current.getCompletedQuizzes();
  }, [allQuizzes]);

  return {
    quizManager: quizManagerRef.current,
    allQuizzes,
    allQuizzesLoading,
    inProgressQuizzes,
    completedQuizzes,
    refreshQuizzes: refreshAllQuizzes,
  };
}; 