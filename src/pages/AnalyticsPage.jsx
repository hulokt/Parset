import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, PointElement, LineElement, ArcElement, Filler } from 'chart.js';
import { useQuestionAnswers } from '../hooks/useUserData';
import { useQuizManager } from '../features/quiz/QuizManager';
import { useUserQuestions } from '../hooks/useUserQuestions';
import { useGlobalCatalogQuestions } from '../hooks/useCatalogGlobal';
import CountUp from '../components/ui/CountUp';
import InfoTooltip from '../components/ui/tooltip';
import { SAT_SECTIONS, MATH_DOMAINS, READING_WRITING_DOMAINS, getQuestionTypeOptions } from '../lib/constants/satDomains';
/*
  Analytics (2026)
  - Performance: graded question rows from completed quizzes only (`quiz.questions` with boolean isCorrect,
    else quiz_responses + bank metadata). Each row is one attempt; repeats across quizzes count separately.
  - Quiz rollups: completed quizzes — score, timeSpent, counts.
  - Library: user questions + catalog rows used only for labels where noted (e.g. hidden inventory), not for accuracy.
*/

const DEBUG_ANALYTICS = false;

/** Formats completed-quiz study time (stored as minutes) for display. */
function formatStudyTimeDisplay(totalMinutes) {
  const m = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

/** Math first, then Reading & Writing, then other section names. */
function sortSectionPerformanceEntries(entries) {
  const rank = (name) => {
    const s = (name || '').toLowerCase().trim();
    if (s === 'math') return 0;
    if (s.includes('reading') && s.includes('writing')) return 1;
    return 2;
  };
  return [...entries].sort(
    (a, b) => rank(a[0]) - rank(b[0]) || String(a[0]).localeCompare(String(b[0])),
  );
}

function quizIsCompletedRecord(quiz) {
  if (!quiz) return false;
  return (
    (quiz.score !== undefined &&
      quiz.score !== null &&
      quiz.endTime !== undefined &&
      quiz.endTime !== null) ||
    quiz.status === 'completed'
  );
}

/**
 * Aggregates performance from completed quizzes using graded outcomes only (isCorrect true|false).
 */
function aggregateGradedPerformanceFromCompletedQuizzes(
  completedQuizzesArray,
  questionAnswersByQuestionId = {},
  questionBankById = new Map()
) {
  const bankMap =
    questionBankById instanceof Map
      ? questionBankById
      : new Map(
          Array.isArray(questionBankById)
            ? questionBankById.map((q) => [String(q.id), q])
            : []
        );

  const sectionStats = {};
  const domainStats = {};
  const questionTypeStats = {};
  const difficultyStats = {
    Easy: { total: 0, correct: 0 },
    Medium: { total: 0, correct: 0 },
    Hard: { total: 0, correct: 0 },
  };

  const quizzes = Array.isArray(completedQuizzesArray) ? completedQuizzesArray : [];

  const ingestRow = (meta, isCorrect) => {
    const section = meta.section || 'Unknown';
    const domain = meta.domain || 'Unknown';
    const qType = meta.questionType || meta.questiontype || 'Unknown';
    const diffRaw = meta.difficulty || 'Medium';
    const difficulty = difficultyStats[diffRaw] ? diffRaw : 'Medium';

    if (!sectionStats[section]) {
      sectionStats[section] = { total: 0, correct: 0, attempted: 0 };
    }
    sectionStats[section].total += 1;
    sectionStats[section].attempted += 1;
    if (isCorrect) sectionStats[section].correct += 1;

    if (!domainStats[domain]) {
      domainStats[domain] = { total: 0, attempted: 0, correct: 0, wrong: 0 };
    }
    domainStats[domain].total += 1;
    domainStats[domain].attempted += 1;
    if (isCorrect) domainStats[domain].correct += 1;
    else domainStats[domain].wrong += 1;

    if (!questionTypeStats[qType]) {
      questionTypeStats[qType] = { total: 0, attempted: 0, correct: 0, wrong: 0 };
    }
    questionTypeStats[qType].total += 1;
    questionTypeStats[qType].attempted += 1;
    if (isCorrect) questionTypeStats[qType].correct += 1;
    else questionTypeStats[qType].wrong += 1;

    difficultyStats[difficulty].total += 1;
    if (isCorrect) difficultyStats[difficulty].correct += 1;
  };

  for (const quiz of quizzes) {
    if (!quizIsCompletedRecord(quiz)) continue;
    const quizLegacyId = String(quiz.id);
    const ql = quiz.questions;

    if (Array.isArray(ql) && ql.length > 0) {
      for (const q of ql) {
        if (q?.hidden) continue;
        if (typeof q?.isCorrect !== 'boolean') continue;
        ingestRow(q, q.isCorrect);
      }
      continue;
    }

    const qa = questionAnswersByQuestionId || {};
    for (const [qid, answers] of Object.entries(qa)) {
      const list = Array.isArray(answers) ? answers : [];
      for (const a of list) {
        if (String(a.quizId) !== quizLegacyId) continue;
        if (typeof a?.isCorrect !== 'boolean') continue;
        const bank = bankMap.get(String(qid));
        if (!bank) continue;
        if (bank.hidden) continue;
        ingestRow({ ...bank }, a.isCorrect);
      }
    }
  }

  return { sectionStats, domainStats, questionTypeStats, difficultyStats };
}

function buildSectionPerformanceAuditRows(completedQuizzesArray, sectionStats) {
  const quizIdsBySection = {};
  const quizzes = Array.isArray(completedQuizzesArray) ? completedQuizzesArray : [];
  for (const quiz of quizzes) {
    if (!quizIsCompletedRecord(quiz)) continue;
    const id = String(quiz.id);
    const ql = quiz.questions;
    if (!Array.isArray(ql)) continue;
    for (const q of ql) {
      if (q?.hidden) continue;
      if (typeof q?.isCorrect !== 'boolean') continue;
      const sec = q.section || 'Unknown';
      if (!quizIdsBySection[sec]) quizIdsBySection[sec] = new Set();
      quizIdsBySection[sec].add(id);
    }
  }

  return Object.entries(sectionStats || {}).map(([section, stats]) => ({
    section,
    correct: stats.correct,
    attempted: stats.attempted,
    totalQuestions: stats.total,
    accuracy:
      stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0,
    source: 'graded quiz question rows (quiz.questions + quiz_responses fallback)',
    quizIdsUsed: Array.from(quizIdsBySection[section] || []).sort(),
  }));
}

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const AnalyticsPage = ({ questions: questionsProp }) => {
  // Add CSS to hide number input spinners
  React.useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      input[type="number"]::-webkit-outer-spin-button,
      input[type="number"]::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
        background: transparent;
      }
      input[type="number"] {
        -moz-appearance: textfield;
      }
      input[type="number"]::-webkit-outer-spin-button:hover,
      input[type="number"]::-webkit-inner-spin-button:hover {
        background: transparent;
      }
    `;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);
  const [analytics, setAnalytics] = useState({
    totalQuizzes: 0,
    completedQuizzes: 0,
    inProgressQuizzes: 0,
    gradedAttempts: 0,
    libraryQuestionCount: 0,
    overallAccuracyPct: 0,
    averageScore: 0,
    totalStudyTime: 0,
    sectionStats: {},
    domainStats: {},
    questionTypeStats: {},
    strugglingDomains: [],
    strugglingTypes: [],
    recentQuizzes: [],
    difficultyStats: {},
  });

  const { completedQuizzes, inProgressQuizzes, allQuizzes, allQuizzesLoading } = useQuizManager();
  const { data: questionAnswers, loading: questionAnswersLoading } = useQuestionAnswers();

  // Import hooks to get fresh data directly
  const { data: userQuestions, loading: userQuestionsLoading } = useUserQuestions({ lightweight: true });
  const { data: catalogQuestions, loading: catalogLoading } = useGlobalCatalogQuestions({
    lightweight: true,
    enableRealtime: false,
  });

  // While any of the primary data sources are still loading AND no cached
  // result is in hand yet, we render skeleton placeholders instead of the
  // static "no data" empty state. This avoids the flash of the garbage
  // fallback icons the moment the page mounts.
  const isInitialLoading = (
    (questionAnswersLoading && !questionAnswers) ||
    (userQuestionsLoading && !userQuestions) ||
    (catalogLoading && !catalogQuestions) ||
    (allQuizzesLoading && !completedQuizzes)
  );
  
  // Compute questions list fresh every render, combining user questions with attempted catalog questions
  const questions = useMemo(() => {
    const wrongLog = Array.isArray(userQuestions) ? userQuestions : [];
    const catalogList = Array.isArray(catalogQuestions) ? catalogQuestions : [];
    
    // Filter catalog questions to only those that have been attempted
    const catalogQuestionsAttempted = catalogList.filter(catalogQuestion => {
      if (!questionAnswers || !questionAnswers[catalogQuestion.id]) {
        return false;
      }
      const answers = questionAnswers[catalogQuestion.id];
      if (!Array.isArray(answers) || answers.length === 0) {
        return false;
      }
      // Include if there is at least one recorded correctness (true or false)
      return answers.some(answer => answer && (answer.isCorrect === true || answer.isCorrect === false));
    });
    
    // Combine user questions with catalog questions that are attempted
    return [...wrongLog, ...catalogQuestionsAttempted];
  }, [userQuestions, catalogQuestions, questionAnswers]);

  // Time-range selector state ("all" | "custom")
  const [timeRange, setTimeRange] = useState('all');
  const [customDays, setCustomDays] = useState(7); // Can be number or empty string during editing

  // Ensure all data is properly formatted as arrays (store *all* data)
  const allCompletedQuizzesArray = Array.isArray(completedQuizzes) ? completedQuizzes : [];
  const allInProgressQuizzesArray = Array.isArray(inProgressQuizzes) ? inProgressQuizzes : [];
  // Filter out invalid questions: Math section cannot have domain/type "Words in Context"
  const questionsArray = useMemo(() => {
    const rawQuestions = Array.isArray(questions) ? questions : [];
    const normalize = (value) => (value ?? '').toString().trim().toLowerCase();
    const isWordsInContext = (value) => normalize(value) === 'words in context';
    return rawQuestions.filter((q) => {
      const section = normalize(q.section);
      const domain = normalize(q.domain);
      const type = normalize(q.questionType);
      // Exclude if Math and incorrectly tagged as Words in Context by domain or type
      if (section === 'math' && (isWordsInContext(domain) || isWordsInContext(type))) {
        return false;
      }
      return true;
    });
  }, [questions]);
  const questionAnswersObj = questionAnswers && typeof questionAnswers === 'object' ? questionAnswers : {};

  // Helper: derive questions within current range (custom days vs all-time)
  const nowTs = Date.now();
  const validCustomDays = customDays === '' ? 1 : parseInt(customDays) || 1;
  const customAgoTs = nowTs - validCustomDays * 24 * 60 * 60 * 1000;
  const questionsInRange = timeRange === 'custom'
    ? questionsArray.filter(q => {
        const questionDate = new Date(q.date || q.lastUpdated || q.createdAt || 0).getTime();
        return questionDate >= customAgoTs && questionDate > 0; // Exclude questions without proper timestamps
      })
    : questionsArray;

  const generateAnalytics = useCallback(() => {
    // 🔎 Determine active data set based on selected time-range
    const now = Date.now();
    const validCustomDays = customDays === '' ? 1 : parseInt(customDays) || 1;
    const customAgo = now - validCustomDays * 24 * 60 * 60 * 1000; // custom-day window

    const completedQuizzesArray =
      timeRange === 'custom'
        ? allCompletedQuizzesArray.filter(q => {
            const quizDate = new Date(q.date || q.lastUpdated || q.endTime || 0).getTime();
            return quizDate >= customAgo && quizDate > 0; // Exclude quizzes without proper timestamps
          })
        : allCompletedQuizzesArray;

    const inProgressQuizzesArray =
      timeRange === 'custom'
        ? allInProgressQuizzesArray.filter(q => {
            const quizDate = new Date(q.date || q.lastUpdated || q.startTime || 0).getTime();
            return quizDate >= customAgo && quizDate > 0; // Exclude quizzes without proper timestamps
          })
        : allInProgressQuizzesArray;

    // Questions scoped to range (reuse questionsInRange but computed here to have local weekAgo)
    const questionsRangeArray = questionsInRange;

    const allQuizById = new Map(
      [...completedQuizzesArray, ...inProgressQuizzesArray].map((q) => [String(q.id), q])
    );
    // Helper to filter answers map by date (only keep answers whose parent quiz is within selected range)
    const questionAnswersObjFiltered = {};
    Object.entries(questionAnswersObj).forEach(([qId, answers]) => {
      if (!Array.isArray(answers)) return;
      questionAnswersObjFiltered[qId] = answers.filter((ans) => {
        const parentQuiz = allQuizById.get(String(ans.quizId));
        if (!parentQuiz) return false;
        if (timeRange === 'custom') {
          const quizDate = new Date(
            parentQuiz.date ||
              parentQuiz.lastUpdated ||
              parentQuiz.endTime ||
              parentQuiz.startTime ||
              0
          ).getTime();
          return quizDate >= customAgo && quizDate > 0;
        }
        return true;
      });
    });



    // Basic stats
    const totalQuizzes = completedQuizzesArray.length + inProgressQuizzesArray.length;
    const libraryQuestionCount = questionsRangeArray.length;

    // Calculate average score (only for completed quizzes)
    const averageScore = completedQuizzesArray.length > 0 
      ? Math.round(completedQuizzesArray.reduce((sum, quiz) => sum + (quiz.score || 0), 0) / completedQuizzesArray.length)
      : 0;

    // Calculate total study time (in minutes) - only for completed quizzes
    const totalStudyTime = Math.round(
      completedQuizzesArray.reduce((sum, quiz) => sum + (quiz.timeSpent || 0), 0) / 60
    );


    /* Section / domain / question-type / difficulty performance
       ------------------------------------------------------------------
       Source: completed quiz rows from Supabase `quizzes` + joined `quiz_questions` /
       `quiz_responses` (see useRelationalData.ts). Legacy quiz id on each answer matches
       quiz.id from mapRelationalQuizToLegacy.

       Old logic iterated the user's question *bank* (user_questions + attempted catalog
       rows). For each bank row it set attempted if any completed answer existed, and
       correct if *any* completed answer was correct — so accuracy became
       “questions ever correct ÷ questions ever attempted”, which inflates toward 100%
       vs mean(quiz.score). New logic counts each graded question row on each completed
       quiz (boolean isCorrect only), matching SQL over quiz_responses. */

    const questionBankByIdMap = new Map(questionsRangeArray.map((q) => [String(q.id), q]));
    const {
      sectionStats,
      domainStats,
      questionTypeStats,
      difficultyStats,
    } = aggregateGradedPerformanceFromCompletedQuizzes(
      completedQuizzesArray,
      questionAnswersObjFiltered,
      questionBankByIdMap
    );

    const gradedAttempts = Object.values(sectionStats).reduce(
      (sum, s) => sum + (s.attempted || 0),
      0,
    );
    const gradedCorrect = Object.values(sectionStats).reduce(
      (sum, s) => sum + (s.correct || 0),
      0,
    );
    const overallAccuracyPct =
      gradedAttempts > 0 ? Math.round((gradedCorrect / gradedAttempts) * 100) : 0;

    const completionTs = (q) =>
      new Date(q.endTime || q.date || q.lastUpdated || 0).getTime();

    // Last 10 completed quizzes by completion time (chronological for trend chart)
    const recentQuizzes = completedQuizzesArray
      .slice()
      .sort((a, b) => completionTs(a) - completionTs(b))
      .slice(-10)
      .map((quiz, index) => ({
        quiz: quiz.quizNumber || index + 1,
        score: quiz.score || 0,
        date: new Date(quiz.endTime || quiz.date || quiz.lastUpdated || 0).toLocaleDateString(),
      }));

    const strugglingDomains = Object.entries(domainStats)
      .filter(([_, stats]) => stats.wrong >= 2)
      .map(([domain, stats]) => ({
        domain,
        incorrectPercentage:
          stats.attempted > 0 ? Math.round((stats.wrong / stats.attempted) * 100) : 0,
        attempted: stats.attempted,
        wrong: stats.wrong,
      }))
      .sort(
        (a, b) =>
          b.incorrectPercentage - a.incorrectPercentage || b.wrong - a.wrong,
      )
      .slice(0, 3);

    const strugglingTypes = Object.entries(questionTypeStats)
      .filter(([_, stats]) => stats.wrong >= 2)
      .map(([type, stats]) => ({
        type,
        incorrectPercentage:
          stats.attempted > 0 ? Math.round((stats.wrong / stats.attempted) * 100) : 0,
        attempted: stats.attempted,
        wrong: stats.wrong,
      }))
      .sort(
        (a, b) =>
          b.incorrectPercentage - a.incorrectPercentage || b.wrong - a.wrong,
      )
      .slice(0, 3);

    setAnalytics({
      totalQuizzes,
      completedQuizzes: completedQuizzesArray.length,
      inProgressQuizzes: inProgressQuizzesArray.length,
      gradedAttempts,
      libraryQuestionCount,
      overallAccuracyPct,
      averageScore,
      totalStudyTime,
      sectionStats,
      domainStats,
      questionTypeStats,
      strugglingDomains,
      strugglingTypes,
      recentQuizzes,
      difficultyStats,
      totalDomains: Object.keys(domainStats).length,
      totalQuestionTypes: Object.keys(questionTypeStats).length,
    });
  }, [
    allCompletedQuizzesArray,
    allInProgressQuizzesArray,
    allQuizzes,
    questionsArray,
    questionAnswersObj,
    timeRange,
    questionsInRange.length,
  ]);

  // Call generateAnalytics when data changes
  useEffect(() => {
    
    if (allCompletedQuizzesArray !== undefined && questionAnswersObj !== undefined && allInProgressQuizzesArray !== undefined) {
      generateAnalytics();
    }
  }, [
    allCompletedQuizzesArray.length,
    allInProgressQuizzesArray.length,
    questionsInRange.length,
    Object.keys(questionAnswersObj).length,
    timeRange,
    customDays,
    // Add a more sensitive trigger: sum of all answer counts across all questions
    // This will change when new answers are added to existing questions
    Object.values(questionAnswersObj).reduce((sum, answers) => sum + (Array.isArray(answers) ? answers.length : 0), 0),
    // Also trigger on quiz updates (not just count changes)
    allCompletedQuizzesArray.map(q => `${q.id}-${q.score}-${q.endTime}`).join(','),
    generateAnalytics
  ]);

  // Optional audit when DEBUG_ANALYTICS is true (dev only).
  useEffect(() => {
    if (!DEBUG_ANALYTICS || !import.meta.env.DEV) return;
    if (isInitialLoading || allQuizzesLoading) return;

    const timer = window.setTimeout(() => {
      const now = Date.now();
      const validDays = customDays === '' ? 1 : parseInt(customDays, 10) || 1;
      const customAgo = now - validDays * 24 * 60 * 60 * 1000;
      const completedFiltered =
        timeRange === 'custom'
          ? allCompletedQuizzesArray.filter((q) => {
              const quizDate = new Date(q.date || q.lastUpdated || q.endTime || 0).getTime();
              return quizDate >= customAgo && quizDate > 0;
            })
          : allCompletedQuizzesArray;

      const hiddenBankCount = questionsArray.filter((q) => q.hidden).length;

      console.group('[Thinklytics] Analytics data audit');
      console.log(
        'PIPELINE: useRelationalAllQuizzes → public.quizzes + quiz_questions + quiz_responses; useRelationalQuestionAnswers → quiz_responses grouped by question_id; answer.quizId = legacy_quiz_id. Signed-in — no localStorage quiz mirror.',
      );
      console.log('raw allQuizzes', allQuizzes);
      console.log('completedQuizzes (range filter)', completedFiltered);
      console.log('inProgressQuizzes', allInProgressQuizzesArray);
      console.log('questionAnswers map', questionAnswersObj);
      console.table(buildSectionPerformanceAuditRows(completedFiltered, analytics.sectionStats));
      console.log('auditAnalyticsData()', {
        sourceName: 'Supabase relational (quizzes, quiz_questions, quiz_responses)',
        rawQuizCount: Array.isArray(allQuizzes) ? allQuizzes.length : 0,
        completedQuizCount: completedFiltered.length,
        hiddenBankCount,
        inProgressQuizCount: allInProgressQuizzesArray.length,
        averageScoreInputs: completedFiltered.map((q) => ({
          quizNumber: q.quizNumber,
          id: q.id,
          score: q.score,
        })),
        sectionPerformanceInputs:
          'Per completed quiz: each graded question (boolean isCorrect) counts once; accuracy = correctResponses / attemptedGradedResponses by section.',
        domainInputs: 'Same per-domain rollups from graded rows',
        questionTypeInputs: 'Same per-questionType rollups',
        recentQuizInputs: completedFiltered
          .slice()
          .sort((a, b) => new Date(a.date || a.lastUpdated) - new Date(b.date || b.lastUpdated))
          .slice(-10)
          .map((q) => ({ quiz: q.quizNumber, score: q.score })),
      });
      console.groupEnd();
    }, 400);

    return () => window.clearTimeout(timer);
  }, [
    isInitialLoading,
    allQuizzesLoading,
    timeRange,
    customDays,
    allCompletedQuizzesArray,
    allInProgressQuizzesArray,
    allQuizzes,
    questionAnswersObj,
    questionsArray,
    analytics.sectionStats,
    analytics.averageScore,
  ]);

  // PDF Report Generation
  const generatePDFReport = useCallback(async () => {
    try {
      // Import jsPDF dynamically
      const { jsPDF } = await import('jspdf');
      
      const doc = new jsPDF('p', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;
      const margin = 20;
      let yPosition = margin;

      // Helper function to add new page if needed (kept for compatibility)
      const checkNewPage = (requiredHeight = 20) => {
        if (yPosition + requiredHeight > pageHeight - margin - 20) { // Account for footer
          doc.addPage();
          yPosition = margin;
          return true;
        }
        return false;
      };

      // Helper function for rounded rectangles (fallback for older jsPDF versions)
      const safeRoundedRect = (x, y, w, h, r1, r2, style) => {
        try {
          if (typeof doc.roundedRect === 'function') {
            doc.roundedRect(x, y, w, h, r1, r2, style);
          } else {
            doc.rect(x, y, w, h, style);
          }
        } catch (e) {
          doc.rect(x, y, w, h, style);
        }
      };

      // Helper function to add section header with modern styling
      const addSectionHeader = (title, gradientColors = [[59, 130, 246], [37, 99, 235]], isFirstSection = false) => {
        // Start new page for each section (except the first one)
        if (!isFirstSection) {
          doc.addPage();
          yPosition = margin;
        }
        
        // Create gradient-like effect with multiple rectangles
        const [color1, color2] = gradientColors;
        for (let i = 0; i < 8; i++) {
          const ratio = i / 7;
          const r = Math.round(color1[0] * (1 - ratio) + color2[0] * ratio);
          const g = Math.round(color1[1] * (1 - ratio) + color2[1] * ratio);
          const b = Math.round(color1[2] * (1 - ratio) + color2[2] * ratio);
          doc.setFillColor(r, g, b);
          doc.rect(margin, yPosition + i, pageWidth - 2 * margin, 1, 'F');
        }
        
        // Add subtle shadow
        doc.setFillColor(0, 0, 0, 0.1);
        doc.rect(margin + 2, yPosition + 8, pageWidth - 2 * margin, 1, 'F');
        
        // Add header text
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(title, margin + 8, yPosition + 6);
        
        yPosition += 18;
        doc.setTextColor(55, 65, 81); // Gray-700 for body text
      };

      // Helper function to add subsection header
      const addSubsectionHeader = (title, iconColor = [59, 130, 246]) => {
        // Add colored left border
        doc.setFillColor(iconColor[0], iconColor[1], iconColor[2]);
        doc.rect(margin, yPosition, 3, 12, 'F');
        
        // Add light background
        doc.setFillColor(249, 250, 251); // Gray-50
        doc.rect(margin + 5, yPosition, pageWidth - 2 * margin - 5, 12, 'F');
        
        // Add border
        doc.setDrawColor(229, 231, 235); // Gray-200
        doc.setLineWidth(0.5);
        doc.rect(margin + 5, yPosition, pageWidth - 2 * margin - 5, 12, 'S');
        
        doc.setTextColor(iconColor[0], iconColor[1], iconColor[2]);
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text(title, margin + 10, yPosition + 8);
        
        yPosition += 16;
        doc.setTextColor(55, 65, 81);
      };

      // Modern Title Page with analytics page styling
      // Add top gradient banner
      for (let i = 0; i < 8; i++) {
        const ratio = i / 7;
        const r = Math.round(59 * (1 - ratio) + 37 * ratio);
        const g = Math.round(130 * (1 - ratio) + 99 * ratio);
        const b = Math.round(246 * (1 - ratio) + 235 * ratio);
        doc.setFillColor(r, g, b);
        doc.rect(0, i, pageWidth, 1, 'F');
      }
      
      // Main title with modern styling
      doc.setFontSize(28);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(59, 130, 246);
      doc.text('SAT Analytics Report', pageWidth / 2, 35, { align: 'center' });
      
      // Subtitle with gradient effect
      doc.setFontSize(14);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(99, 102, 241); // Indigo-500
      doc.text('Performance Insights & Question Type Analysis', pageWidth / 2, 50, { align: 'center' });
      
      // Generated date with styling
      doc.setFontSize(11);
      doc.setTextColor(107, 114, 128); // Gray-500
      doc.text(`Generated on ${new Date().toLocaleDateString()}`, pageWidth / 2, 62, { align: 'center' });
      
      // Add decorative elements
      doc.setFillColor(59, 130, 246);
      doc.circle(pageWidth / 2 - 30, 70, 2, 'F');
      doc.circle(pageWidth / 2, 70, 2, 'F');
      doc.circle(pageWidth / 2 + 30, 70, 2, 'F');
      
              // Add professional note
        doc.setFillColor(243, 244, 246); // Gray-100
        safeRoundedRect(margin + 10, 75, pageWidth - 2 * margin - 20, 8, 2, 2, 'F');
        doc.setTextColor(107, 114, 128); // Gray-500
        doc.setFontSize(9);
        doc.setFont('helvetica', 'italic');
        doc.text('This report provides comprehensive analytics of your SAT preparation progress', pageWidth / 2, 80, { align: 'center' });
        
        yPosition = 90;

      // Summary Statistics with modern card design
      addSectionHeader('Summary Statistics', [[34, 197, 94], [16, 185, 129]], true);
      
      const summaryStats = [
        ['Library questions (in range)', analytics.libraryQuestionCount.toString(), [59, 130, 246]],
        ['Questions attempted (graded)', analytics.gradedAttempts.toString(), [251, 191, 36]],
        ['Completed quizzes', analytics.completedQuizzes.toString(), [34, 197, 94]],
        ['Average score', `${analytics.averageScore}%`, [168, 85, 247]],
        ['Study time (completed quizzes)', formatStudyTimeDisplay(analytics.totalStudyTime), [245, 101, 101]],
      ];

      // Create modern stat cards
      summaryStats.forEach(([label, value, color], index) => {
        const cardY = yPosition + (index * 18);
        const cardWidth = pageWidth - 2 * margin - 10;
        
        // Card background
        doc.setFillColor(249, 250, 251); // Gray-50
        safeRoundedRect(margin + 5, cardY - 2, cardWidth, 15, 2, 2, 'F');
        
        // Colored left border
        doc.setFillColor(color[0], color[1], color[2]);
        safeRoundedRect(margin + 5, cardY - 2, 4, 15, 2, 2, 'F');
        
        // Label
        doc.setTextColor(75, 85, 99); // Gray-600
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`${label}:`, margin + 15, cardY + 7);
        
        // Value with color - right aligned at card's right edge
        doc.setTextColor(color[0], color[1], color[2]);
        doc.setFont('helvetica', 'bold');
        doc.text(value, margin + 5 + cardWidth - 5, cardY + 7, { align: 'right' });
      });

      yPosition += summaryStats.length * 18 + 15;

      doc.setFontSize(9);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(107, 114, 128);
      doc.text(
        'Sections below that reference your library count saved questions by date added — not graded attempts from quizzes.',
        margin,
        yPosition,
        { maxWidth: pageWidth - 2 * margin },
      );
      yPosition += 14;

      // Helper function to organize questions by weeks
      const organizeQuestionsByWeeks = () => {
        const weeks = [];
        const questionsWithDates = questionsArray.filter(q => {
          const date = new Date(q.date || q.lastUpdated || q.createdAt || 0).getTime();
          return date > 0; // Only include questions with valid dates
        });

        if (questionsWithDates.length === 0) return weeks;

        // Sort questions by date
        questionsWithDates.sort((a, b) => {
          const dateA = new Date(a.date || a.lastUpdated || a.createdAt).getTime();
          const dateB = new Date(b.date || b.lastUpdated || b.createdAt).getTime();
          return dateA - dateB;
        });

        const firstQuestionDate = new Date(questionsWithDates[0].date || questionsWithDates[0].lastUpdated || questionsWithDates[0].createdAt);
        const lastQuestionDate = new Date(questionsWithDates[questionsWithDates.length - 1].date || questionsWithDates[questionsWithDates.length - 1].lastUpdated || questionsWithDates[questionsWithDates.length - 1].createdAt);

        // Create weekly buckets
        let currentWeekStart = new Date(firstQuestionDate);
        currentWeekStart.setHours(0, 0, 0, 0);
        
        let weekNumber = 1;
        while (currentWeekStart <= lastQuestionDate) {
          const weekEnd = new Date(currentWeekStart);
          weekEnd.setDate(weekEnd.getDate() + 6);
          weekEnd.setHours(23, 59, 59, 999);

          const weekQuestions = questionsWithDates.filter(q => {
            const questionDate = new Date(q.date || q.lastUpdated || q.createdAt);
            return questionDate >= currentWeekStart && questionDate <= weekEnd;
          });

          if (weekQuestions.length > 0) {
            weeks.push({
              weekNumber,
              startDate: new Date(currentWeekStart),
              endDate: new Date(weekEnd),
              questions: weekQuestions
            });
          }

          currentWeekStart.setDate(currentWeekStart.getDate() + 7);
          weekNumber++;
        }

        return weeks;
      };

      const weeks = organizeQuestionsByWeeks();

             // Helper function to calculate question type distribution for a set of questions
       const calculateQuestionTypeDistribution = (questions, section) => {
         const stats = {};

         questions.forEach(question => {
           if (section === 'Math' && question.section !== 'Math') return;
           if (section === 'Reading & Writing' && question.section === 'Math') return;

           const type = question.questionType || 'Unknown';
           if (!stats[type]) {
             stats[type] = { total: 0 };
           }
           stats[type].total++;
         });

         // Convert to array and sort by count (highest to lowest)
         return Object.entries(stats)
           .filter(([_, s]) => s.total > 0)
           .map(([type, s]) => ({
             type,
             total: s.total
           }))
           .sort((a, b) => b.total - a.total);
       };

             // Weekly Reports
       if (weeks.length > 0) {
         weeks.forEach((week, index) => {
           // Each week gets its own page
           addSectionHeader(`Week ${week.weekNumber}: ${week.startDate.toLocaleDateString()} - ${week.endDate.toLocaleDateString()}`, [[107, 114, 128], [75, 85, 99]]);
           
           // Reading & Writing Question Types for this week (FIRST)
           const rwDistribution = calculateQuestionTypeDistribution(week.questions, 'Reading & Writing');
           if (rwDistribution.length > 0) {
             addSubsectionHeader('Library · R&W question types (inventory)', [99, 102, 241]);
             
             // Limit to top 8 items to fit on one page
             rwDistribution.slice(0, 8).forEach((item, i) => {
               const itemY = yPosition;
               
               // Item background with alternating colors - aligned with header
               const bgColor = i % 2 === 0 ? [249, 250, 251] : [255, 255, 255];
               doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
               safeRoundedRect(margin + 5, itemY - 2, pageWidth - 2 * margin - 10, 10, 1, 1, 'F');
               
               // Rank circle
               doc.setFillColor(99, 102, 241);
               doc.circle(margin + 13, itemY + 3, 3, 'F');
               doc.setTextColor(255, 255, 255);
               doc.setFontSize(8);
               doc.setFont('helvetica', 'bold');
               doc.text((i + 1).toString(), margin + 13, itemY + 4, { align: 'center' });
               
               // Question type - truncate if too long
               doc.setTextColor(55, 65, 81);
               doc.setFontSize(9);
               doc.setFont('helvetica', 'normal');
               const truncatedType = item.type.length > 25 ? item.type.substring(0, 22) + '...' : item.type;
               doc.text(truncatedType, margin + 20, itemY + 4);
               
               // Count with badge - positioned a bit left from right edge
               doc.setFillColor(99, 102, 241);
               safeRoundedRect(pageWidth - margin - 23, itemY - 0.5, 12, 6, 2, 2, 'F');
               doc.setTextColor(255, 255, 255);
               doc.setFontSize(7);
               doc.setFont('helvetica', 'bold');
               doc.text(`${item.total}`, pageWidth - margin - 17, itemY + 3, { align: 'center' });
               
               yPosition += 11;
             });
             yPosition += 8;
           }

           // Math Question Types for this week (SECOND)
           const mathDistribution = calculateQuestionTypeDistribution(week.questions, 'Math');
           if (mathDistribution.length > 0) {
             addSubsectionHeader('Library · Math question types (inventory)', [168, 85, 247]);
             
             // Limit to top 8 items to fit on one page
             mathDistribution.slice(0, 8).forEach((item, i) => {
               const itemY = yPosition;
               
               // Item background with alternating colors - aligned with header
               const bgColor = i % 2 === 0 ? [249, 250, 251] : [255, 255, 255];
               doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
               safeRoundedRect(margin + 5, itemY - 2, pageWidth - 2 * margin - 10, 10, 1, 1, 'F');
               
               // Rank circle
               doc.setFillColor(168, 85, 247);
               doc.circle(margin + 13, itemY + 3, 3, 'F');
               doc.setTextColor(255, 255, 255);
               doc.setFontSize(8);
               doc.setFont('helvetica', 'bold');
               doc.text((i + 1).toString(), margin + 13, itemY + 4, { align: 'center' });
               
               // Question type - truncate if too long
               doc.setTextColor(55, 65, 81);
               doc.setFontSize(9);
               doc.setFont('helvetica', 'normal');
               const truncatedType = item.type.length > 25 ? item.type.substring(0, 22) + '...' : item.type;
               doc.text(truncatedType, margin + 20, itemY + 4);
               
               // Count with badge - positioned a bit left from right edge
               doc.setFillColor(168, 85, 247);
               safeRoundedRect(pageWidth - margin - 23, itemY - 0.5, 12, 6, 2, 2, 'F');
               doc.setTextColor(255, 255, 255);
               doc.setFontSize(7);
               doc.setFont('helvetica', 'bold');
               doc.text(`${item.total}`, pageWidth - margin - 17, itemY + 3, { align: 'center' });
               
               yPosition += 11;
             });
           }
         });
       }

                          // All-Time Report - Start on new page
      addSectionHeader('Library · all-time question types (inventory)', [[107, 114, 128], [75, 85, 99]]);
      
      // All-time Reading & Writing Distribution (FIRST)
      const allTimeRWDistribution = calculateQuestionTypeDistribution(questionsArray, 'Reading & Writing');
      if (allTimeRWDistribution.length > 0) {
        addSubsectionHeader('Library · R&W question types — all time', [59, 130, 246]);
        
        // Show up to 30 items with compact spacing to fit on one page
        allTimeRWDistribution.slice(0, 30).forEach((item, i) => {
          const itemY = yPosition;
          
          // Item background with alternating colors - aligned with header
          const bgColor = i % 2 === 0 ? [249, 250, 251] : [255, 255, 255];
          doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
          safeRoundedRect(margin + 5, itemY - 1, pageWidth - 2 * margin - 10, 8, 1, 1, 'F');
          
          // Rank circle - smaller and closer to left
          doc.setFillColor(99, 102, 241);
          doc.circle(margin + 11, itemY + 2, 2.5, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFontSize(7);
          doc.setFont('helvetica', 'bold');
          doc.text((i + 1).toString(), margin + 11, itemY + 3, { align: 'center' });
          
          // Question type - truncate if too long
          doc.setTextColor(55, 65, 81);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'normal');
          const truncatedType = item.type.length > 30 ? item.type.substring(0, 27) + '...' : item.type;
          doc.text(truncatedType, margin + 17, itemY + 3);
          
          // Count with badge - positioned a bit left from right edge
          doc.setFillColor(99, 102, 241);
          safeRoundedRect(pageWidth - margin - 23, itemY - 0.5, 12, 6, 2, 2, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFontSize(7);
          doc.setFont('helvetica', 'bold');
          doc.text(`${item.total}`, pageWidth - margin - 17, itemY + 3, { align: 'center' });
          
          yPosition += 8;
        });
        yPosition += 10;
      }

      // All-time Math Distribution (SECOND)
      const allTimeMathDistribution = calculateQuestionTypeDistribution(questionsArray, 'Math');
      if (allTimeMathDistribution.length > 0) {
        addSubsectionHeader('Library · Math question types — all time', [168, 85, 247]);
        
        // Show up to 30 items with compact spacing to fit on one page
        allTimeMathDistribution.slice(0, 30).forEach((item, i) => {
          const itemY = yPosition;
          
          // Item background with alternating colors - aligned with header
          const bgColor = i % 2 === 0 ? [249, 250, 251] : [255, 255, 255];
          doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
          safeRoundedRect(margin + 5, itemY - 1, pageWidth - 2 * margin - 10, 8, 1, 1, 'F');
          
          // Rank circle - smaller and closer to left
          doc.setFillColor(168, 85, 247);
          doc.circle(margin + 11, itemY + 2, 2.5, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFontSize(7);
          doc.setFont('helvetica', 'bold');
          doc.text((i + 1).toString(), margin + 11, itemY + 3, { align: 'center' });
          
          // Question type - truncate if too long
          doc.setTextColor(55, 65, 81);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'normal');
          const truncatedType = item.type.length > 30 ? item.type.substring(0, 27) + '...' : item.type;
          doc.text(truncatedType, margin + 17, itemY + 3);
          
          // Count with badge - positioned a bit left from right edge
          doc.setFillColor(168, 85, 247);
          safeRoundedRect(pageWidth - margin - 23, itemY - 0.5, 12, 6, 2, 2, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFontSize(7);
          doc.setFont('helvetica', 'bold');
          doc.text(`${item.total}`, pageWidth - margin - 17, itemY + 3, { align: 'center' });
          
          yPosition += 8;
        });
      }

      

      // Add footer to all pages
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        
        // Footer background
        doc.setFillColor(249, 250, 251); // Gray-50
        doc.rect(0, pageHeight - 15, pageWidth, 15, 'F');
        
        // Footer gradient line
        for (let j = 0; j < 2; j++) {
          const ratio = j / 1;
          const r = Math.round(59 * (1 - ratio) + 37 * ratio);
          const g = Math.round(130 * (1 - ratio) + 99 * ratio);
          const b = Math.round(246 * (1 - ratio) + 235 * ratio);
          doc.setFillColor(r, g, b);
          doc.rect(0, pageHeight - 15 + j, pageWidth, 1, 'F');
        }
        
        // Page number
        doc.setTextColor(107, 114, 128); // Gray-500
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 6, { align: 'right' });
        
        // Report branding
        doc.text('SAT Analytics Report', margin, pageHeight - 6);
        
        // Generated timestamp
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, pageHeight - 6, { align: 'center' });
      }

      // Save the PDF
      const fileName = `SAT_Analytics_Report_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(fileName);
      
      
    } catch (error) {
     
      alert('Error generating PDF report. Please make sure you have an internet connection and try again.');
    }
  }, [analytics, questionsArray, questionAnswersObj, allCompletedQuizzesArray]);

  /* Editorial chart palette — single-accent ink/bronze system so the
     charts stop reading as generic SaaS rainbows and start feeling like
     part of the Studenti product. */
  const EDITORIAL_INK = 'rgba(11, 11, 10, 1)';
  const EDITORIAL_INK_FILL = 'rgba(11, 11, 10, 0.85)';
  const EDITORIAL_ACCENT = 'rgba(177, 86, 31, 1)';
  const EDITORIAL_ACCENT_FILL = 'rgba(177, 86, 31, 0.78)';
  const EDITORIAL_PAPER = 'rgba(249, 246, 239, 1)';

  /** One scale for every accuracy-based control: bar chart, section detail, activity tiles. */
  const PERF = { strong: '#3F5A2A', build: '#B1561F', weak: '#8C2E1E' };
  const accuracyBarColor = (pct) => {
    if (pct >= 80) return PERF.strong;
    if (pct >= 60) return PERF.build;
    return PERF.weak;
  };
  const accuracyBarFill = (pct) => {
    if (pct >= 80) return 'rgba(63, 90, 42, 0.9)';
    if (pct >= 60) return 'rgba(177, 86, 31, 0.85)';
    return 'rgba(140, 46, 30, 0.82)';
  };

  const sectionChartData = useMemo(() => {
    const labels = Object.keys(analytics.sectionStats);
    const values = Object.values(analytics.sectionStats);
    const data = values.map((stat) =>
      stat.attempted > 0 ? Math.round((stat.correct / stat.attempted) * 100) : 0
    );
    return {
      labels,
      datasets: [
        {
          label: 'Accuracy %',
          data,
          backgroundColor: data.map(accuracyBarFill),
          borderColor: data.map(accuracyBarColor),
          borderWidth: 1,
          borderRadius: 0,
          borderSkipped: false,
          hoverBackgroundColor: data.map((d) => accuracyBarFill(d)),
        },
      ],
    };
  }, [analytics.sectionStats]);

  const progressChartData = {
    labels: analytics.recentQuizzes.map(quiz => `Quiz ${quiz.quiz}`),
    datasets: [
      {
        label: 'Score %',
        data: analytics.recentQuizzes.map(quiz => quiz.score),
        borderColor: EDITORIAL_ACCENT,
        backgroundColor: 'rgba(177, 86, 31, 0.12)',
        tension: 0.35,
        fill: true,
        pointBackgroundColor: EDITORIAL_ACCENT,
        pointBorderColor: EDITORIAL_PAPER,
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointHoverBackgroundColor: EDITORIAL_ACCENT,
        pointHoverBorderColor: EDITORIAL_PAPER,
        pointHoverBorderWidth: 2,
        borderWidth: 2,
      },
    ],
  };

  const difficultyChartData = {
    labels: Object.keys(analytics.difficultyStats),
    datasets: [
      {
        data: (() => {
          const totalQuestions = Object.values(analytics.difficultyStats).reduce((sum, stat) => sum + stat.total, 0);
          return Object.values(analytics.difficultyStats).map(stat =>
            totalQuestions > 0 ? Math.round((stat.total / totalQuestions) * 100) : 0
          );
        })(),
        backgroundColor: [
          'rgba(63, 90, 42, 0.88)',
          'rgba(177, 86, 31, 0.84)',
          'rgba(140, 46, 30, 0.8)',
        ],
        borderColor: [PERF.strong, PERF.build, PERF.weak],
        borderWidth: 2,
      },
    ],
  };

  /* Domain charts: attempted vs correct from completed quizzes only. */
  const colorPalette = [
    { bg: 'rgba(60, 58, 52, 0.35)', border: 'rgba(11, 11, 10, 0.45)', hover: 'rgba(60, 58, 52, 0.5)' },
    { bg: 'rgba(60, 58, 52, 0.3)', border: 'rgba(11, 11, 10, 0.4)', hover: 'rgba(60, 58, 52, 0.45)' },
    { bg: 'rgba(60, 58, 52, 0.25)', border: 'rgba(11, 11, 10, 0.35)', hover: 'rgba(60, 58, 52, 0.4)' },
    { bg: 'rgba(60, 58, 52, 0.2)', border: 'rgba(11, 11, 10, 0.3)', hover: 'rgba(60, 58, 52, 0.35)' },
    { bg: 'rgba(60, 58, 52, 0.35)', border: 'rgba(11, 11, 10, 0.45)', hover: 'rgba(60, 58, 52, 0.5)' },
    { bg: 'rgba(60, 58, 52, 0.3)', border: 'rgba(11, 11, 10, 0.4)', hover: 'rgba(60, 58, 52, 0.45)' },
    { bg: 'rgba(60, 58, 52, 0.25)', border: 'rgba(11, 11, 10, 0.35)', hover: 'rgba(60, 58, 52, 0.4)' },
    { bg: 'rgba(60, 58, 52, 0.2)', border: 'rgba(11, 11, 10, 0.3)', hover: 'rgba(60, 58, 52, 0.35)' },
  ];

  const createDomainPerformanceBarData = (statsMap) => {
    const entries = Object.entries(statsMap || {})
      .filter(([, s]) => (s.attempted || 0) > 0)
      .sort((a, b) => (b[1].attempted || 0) - (a[1].attempted || 0))
      .slice(0, 8);
    const labels = entries.map(([k]) => k);
    const dataArr = entries.map(([, v]) => v);
    return {
      labels,
      datasets: [
        {
          label: 'Attempted',
          data: dataArr.map((s) => s.attempted || 0),
          backgroundColor: dataArr.map((_, index) => colorPalette[index % colorPalette.length].bg),
          borderColor: EDITORIAL_INK,
          borderWidth: 1,
          borderRadius: 0,
          borderSkipped: false,
          hoverBackgroundColor: dataArr.map((_, index) => colorPalette[index % colorPalette.length].hover),
        },
        {
          label: 'Correct',
          data: dataArr.map((s) => s.correct || 0),
          backgroundColor: 'rgba(63, 90, 42, 0.55)',
          borderColor: PERF.strong,
          borderWidth: 1,
          borderRadius: 0,
          borderSkipped: false,
        },
      ],
    };
  };

  // Split stats by section
  const mathDomainSet = new Set(Object.values(MATH_DOMAINS));
  const rwDomainSet = new Set(Object.values(READING_WRITING_DOMAINS));
  const domainStatsMath = Object.fromEntries(
    Object.entries(analytics.domainStats || {}).filter(([d]) => mathDomainSet.has(d)),
  );
  const domainStatsRW = Object.fromEntries(
    Object.entries(analytics.domainStats || {}).filter(([d]) => rwDomainSet.has(d)),
  );

  const mathTypeSet = new Set(getQuestionTypeOptions(SAT_SECTIONS.MATH));
  const rwTypeSet = new Set(getQuestionTypeOptions(SAT_SECTIONS.READING_WRITING));
  const questionTypeStatsMath = Object.fromEntries(
    Object.entries(analytics.questionTypeStats || {}).filter(([t]) => mathTypeSet.has(t)),
  );
  const questionTypeStatsRW = Object.fromEntries(
    Object.entries(analytics.questionTypeStats || {}).filter(([t]) => rwTypeSet.has(t)),
  );

  const domainOccurrenceDataMath = createDomainPerformanceBarData(domainStatsMath);
  const domainOccurrenceDataRW = createDomainPerformanceBarData(domainStatsRW);

  const chartUiFont = '"Inter", "Noto Sans", system-ui, sans-serif';
  const chartMuted = '#6C6A60';
  const chartGrid = 'rgba(11, 11, 10, 0.07)';

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      intersect: false,
      mode: 'index',
    },
    animation: {
      duration: 2000,
      easing: 'easeInOutQuart',
    },
    plugins: {
      legend: {
        position: 'top',
        align: 'start',
        labels: {
          color: chartMuted,
          font: {
            size: 12,
            family: chartUiFont,
            weight: '500'
          },
          padding: 18,
          usePointStyle: true,
          pointStyle: 'rect',
          boxWidth: 10,
          boxHeight: 10
        }
      },
      tooltip: {
        backgroundColor: 'rgba(11, 11, 10, 0.94)',
        titleColor: '#FAF7EF',
        bodyColor: '#EDE8DB',
        borderColor: 'rgba(217, 212, 196, 0.35)',
        borderWidth: 1,
        cornerRadius: 0,
        padding: 14,
        displayColors: true,
        titleFont: {
          size: 13,
          weight: '600',
          family: chartUiFont,
        },
        bodyFont: {
          size: 12.5,
          family: chartUiFont,
        },
        caretPadding: 10,
        caretSize: 6,
        titleMarginBottom: 8,
        bodySpacing: 6,
        usePointStyle: true,
        callbacks: {
          title: function(context) {
            return context[0].label;
          },
          label: function(context) {
            return `${context.dataset.label}: ${context.parsed.y}${context.dataset.label.includes('%') ? '%' : ''}`;
          }
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        grid: {
          color: chartGrid,
          lineWidth: 1,
          drawBorder: false
        },
        ticks: {
          color: chartMuted,
          font: {
            size: 11.5,
            family: chartUiFont,
          },
          padding: 10,
          callback: function(value) {
            return value + '%';
          }
        },
        border: {
          display: false
        }
      },
      x: {
        grid: {
          display: false,
          drawBorder: false
        },
        ticks: {
          color: chartMuted,
          font: {
            size: 11.5,
            family: chartUiFont,
          },
          padding: 10,
          maxRotation: 45,
          minRotation: 0
        },
        border: {
          display: false
        }
      }
    }
  };

  const lineChartOptions = {
    ...chartOptions,
    elements: {
      point: {
        radius: 5,
        hoverRadius: 7,
        backgroundColor: EDITORIAL_ACCENT,
        borderColor: EDITORIAL_PAPER,
        borderWidth: 2
      },
      line: {
        tension: 0.35
      }
    }
  };

  // Specialized options for occurrence charts
  const occurrenceChartOptions = {
    ...chartOptions,
    scales: {
      y: {
        beginAtZero: true,
        grid: {
          color: chartGrid,
          lineWidth: 1,
          drawBorder: false
        },
        ticks: {
          color: chartMuted,
          font: {
            size: 11.5,
            family: chartUiFont,
          },
          padding: 10,
          callback: function(value) {
            return value; // No percentage for count data
          }
        },
        border: {
          display: false
        }
      },
      x: {
        grid: {
          display: false,
          drawBorder: false
        },
        ticks: {
          color: chartMuted,
          font: {
            size: 11,
            family: chartUiFont,
          },
          padding: 10,
          maxRotation: 45,
          minRotation: 0,
          callback: function(value) {
            // Truncate long labels
            const label = this.getLabelForValue(value);
            if (label && label.length > 15) {
              return label.substring(0, 12) + '...';
            }
            return label;
          }
        },
        border: {
          display: false
        }
      }
    },
    plugins: {
      ...chartOptions.plugins,
      tooltip: {
        ...chartOptions.plugins.tooltip,
        maxWidth: 300,
        callbacks: {
          title: function(context) {
            return context[0].label;
          },
          label: function(context) {
            return `${context.dataset.label}: ${context.parsed.y} questions`;
          }
        }
      }
    }
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      intersect: false,
    },
    animation: {
      animateRotate: true,
      animateScale: true,
      duration: 2000,
      easing: 'easeInOutQuart',
    },
    plugins: {
      legend: {
        position: 'bottom',
        align: 'center',
        labels: {
          color: chartMuted,
          font: {
            size: 12,
            family: chartUiFont,
            weight: '500'
          },
          padding: 16,
          usePointStyle: true,
          pointStyle: 'circle',
          boxWidth: 9,
          boxHeight: 9
        }
      },
      tooltip: {
        backgroundColor: 'rgba(11, 11, 10, 0.94)',
        titleColor: '#FAF7EF',
        bodyColor: '#EDE8DB',
        borderColor: 'rgba(217, 212, 196, 0.35)',
        borderWidth: 1,
        cornerRadius: 0,
        padding: 14,
        displayColors: true,
        titleFont: {
          size: 13,
          weight: '600',
          family: chartUiFont,
        },
        bodyFont: {
          size: 12.5,
          family: chartUiFont,
        },
        caretPadding: 10,
        caretSize: 6,
        titleMarginBottom: 8,
        bodySpacing: 6,
        usePointStyle: true,
        callbacks: {
          label: function(context) {
            return context.label + ': ' + context.parsed + '%';
          }
        }
      }
    },
    cutout: '62%',
    elements: {
      arc: {
        borderWidth: 2,
        borderColor: '#FAF7EF',
        hoverBorderWidth: 3,
        hoverBorderColor: '#FAF7EF'
      }
    }
  };

  // ── Skeleton loading: neutral warm grays only (no performance / brand colors)
  const SKEL_GROUPED_CLUSTERS = [
    [86, 70],
    [74, 58],
    [68, 52],
    [80, 64],
  ];
  const SKEL_NEU = {
    area: 'rgba(11, 11, 10, 0.05)',
    line: 'rgba(11, 11, 10, 0.22)',
    point: 'rgba(11, 11, 10, 0.12)',
    pointRing: 'rgba(11, 11, 10, 0.2)',
  };

  const SkelLegendThreeTiers = () => (
    <div
      className="app-chart-card__legend analytics-skel-legend"
      style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}
      aria-hidden="true"
    >
      {[72, 88, 76].map((w, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span className="skel" style={{ width: 10, height: 10, flexShrink: 0 }} />
          <span className="skel skel--line-xs" style={{ width: w, maxWidth: '38%' }} />
        </span>
      ))}
    </div>
  );

  const SkelLegendPair = () => (
    <div
      className="app-chart-card__legend analytics-skel-legend"
      style={{ borderTop: '1px solid var(--line)' }}
      aria-hidden="true"
    >
      {[68, 64].map((w, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span className="skel" style={{ width: 10, height: 10, flexShrink: 0 }} />
          <span className="skel skel--line-xs" style={{ width: w, maxWidth: '36%' }} />
        </span>
      ))}
    </div>
  );

  const SkelChartSection = () => (
    <div className="analytics-skel analytics-skel--stacked" aria-hidden="true">
      <div className="analytics-skel__top-key">
        <span className="skel" style={{ width: 10, height: 10, flexShrink: 0 }} />
        <span className="skel skel--line-xs" style={{ width: 56, maxWidth: '40%' }} />
      </div>
      <div className="analytics-skel__chart-inner">
        <div className="analytics-skel__grid-bg" />
        <div className="analytics-skel__bars-row analytics-skel__bars-row--pair">
          <div className="analytics-skel__bar-slot">
            <span className="skel analytics-skel__bar-skel analytics-skel__bar-skel--section-a" />
          </div>
          <div className="analytics-skel__bar-slot">
            <span className="skel analytics-skel__bar-skel analytics-skel__bar-skel--section-b" />
          </div>
        </div>
        <div className="analytics-skel__x-axis">
          <span className="skel skel--line-xs analytics-skel__x-tick" />
          <span className="skel skel--line-xs analytics-skel__x-tick" />
        </div>
      </div>
    </div>
  );

  const SkelChartLine = () => (
    <div className="analytics-skel analytics-skel--line analytics-skel--stacked" aria-hidden="true">
      <div className="analytics-skel__top-key">
        <span className="skel" style={{ width: 10, height: 10, flexShrink: 0 }} />
        <span className="skel skel--line-xs" style={{ width: 52, maxWidth: '36%' }} />
      </div>
      <div className="analytics-skel__chart-inner">
        <div className="analytics-skel__grid-bg" />
        <div className="analytics-skel__plot">
          <svg
            width="100%"
            height="100%"
            viewBox="0 0 400 168"
            preserveAspectRatio="none"
            style={{ display: 'block' }}
          >
            <path
              fill={SKEL_NEU.area}
              d="M0,125 L40,108 L80,115 L120,98 L160,102 L200,88 L240,92 L280,78 L320,82 L360,72 L400,68 L400,168 L0,168 Z"
            />
            <polyline
              fill="none"
              stroke={SKEL_NEU.line}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points="0,125 40,108 80,115 120,98 160,102 200,88 240,92 280,78 320,82 360,72 400,68"
            />
            {[
              [0, 125],
              [40, 108],
              [80, 115],
              [120, 98],
              [160, 102],
              [200, 88],
              [240, 92],
              [280, 78],
              [320, 82],
              [360, 72],
              [400, 68],
            ].map(([x, y], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r="4"
                fill={SKEL_NEU.point}
                stroke={SKEL_NEU.pointRing}
                strokeWidth="1.5"
              />
            ))}
          </svg>
        </div>
        <div className="analytics-skel__x-axis">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className="skel skel--line-xs analytics-skel__x-tick" />
          ))}
        </div>
      </div>
    </div>
  );

  const SkelChartGrouped = () => (
    <div className="analytics-skel analytics-skel--grouped analytics-skel--stacked" aria-hidden="true">
      <div className="analytics-skel__top-key analytics-skel__top-key--pair">
        <div className="analytics-skel__top-key-item">
          <span className="skel" style={{ width: 10, height: 10 }} />
          <span className="skel skel--line-xs" style={{ width: 56 }} />
        </div>
        <div className="analytics-skel__top-key-item">
          <span className="skel" style={{ width: 10, height: 10 }} />
          <span className="skel skel--line-xs" style={{ width: 48 }} />
        </div>
      </div>
      <div className="analytics-skel__chart-inner">
        <div className="analytics-skel__grid-bg" />
        <div className="analytics-skel__bars-row analytics-skel__bars-row--grouped">
          {SKEL_GROUPED_CLUSTERS.map(([hAttempted, hCorrect], i) => (
            <div key={i} className="analytics-skel__cluster">
              <span
                className="analytics-skel__cluster-fill"
                style={{ height: `${hAttempted}%` }}
              />
              <span
                className="analytics-skel__cluster-fill analytics-skel__cluster-fill--muted"
                style={{ height: `${hCorrect}%` }}
              />
            </div>
          ))}
        </div>
        <div
          className="analytics-skel__x-axis"
          style={{ gap: '4%', flexWrap: 'wrap', rowGap: 6 }}
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <span
              key={i}
              className="skel skel--line-xs"
              style={{ width: 44, flex: '1 1 18%', maxWidth: '24%' }}
            />
          ))}
        </div>
      </div>
    </div>
  );

  const SkelLines = ({ rows = 4 }) => (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3"
          style={{
            padding: 10,
            border: '1px solid var(--line)',
            background: 'var(--paper)',
          }}
        >
          <span className="skel skel--square" style={{ width: 26, height: 26 }} />
          <span className="skel skel--line-md" />
          <span className="skel skel--line-xs" style={{ marginLeft: 'auto', width: 32 }} />
        </div>
      ))}
    </div>
  );

  const SkelBars = ({ rows = 3 }) => (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          style={{
            padding: 14,
            border: '1px solid var(--line)',
            background: 'var(--paper)',
          }}
        >
          <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
            <span className="skel skel--line-sm" style={{ width: '28%' }} />
            <span className="skel skel--line-xs" style={{ width: '10%' }} />
          </div>
          <span className="skel skel--bar" />
          <div className="flex items-center justify-between" style={{ marginTop: 10 }}>
            <span className="skel skel--line-xs" style={{ width: '22%' }} />
            <span className="skel skel--line-xs" style={{ width: '22%' }} />
          </div>
        </div>
      ))}
    </div>
  );

  const SkelQuizTiles = () => (
    <div className="space-y-3" aria-hidden="true">
      {[0, 1, 2, 3].map((row) => (
        <div
          key={row}
          className="grid grid-cols-4 sm:grid-cols-7 gap-1 sm:gap-2"
        >
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="text-center">
              <span
                className="skel"
                style={{ width: '70%', height: 9, margin: '0 auto 6px' }}
              />
              <span
                className="skel skel-tile"
                style={{
                  display: 'block',
                  width: '100%',
                  aspectRatio: 'auto',
                  height: '2.5rem',
                }}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );

  const SkelMetricTiles = () => (
    <div className="grid grid-cols-2 grid-rows-2 gap-3 sm:gap-4 flex-1" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          style={{
            padding: '20px 18px',
            border: '1px solid var(--line)',
            background: 'var(--paper-warm)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <span className="skel skel--square" style={{ width: 40, height: 40 }} />
          <span className="skel skel--title" style={{ width: '55%', height: 20 }} />
          <span className="skel skel--line-xs" style={{ width: '40%' }} />
        </div>
      ))}
    </div>
  );

  // Editorial empty-state helpers (no garbage emoji). Each accepts a small
  // 18×18 stroke icon and a caption. Used wherever we previously had a
  // "📚 / 📈 / 🏷️ / 🔧 / 📊" block.
  const EmptyState = ({ icon, title, hint }) => (
    <div className="app-empty-state" style={{ padding: '24px 16px' }}>
      <span className="app-empty-glyph">{icon}</span>
      <p style={{ color: 'var(--ink)', fontFamily: 'var(--font-display)', fontWeight: 300, fontSize: 15, margin: 0 }}>
        {title}
      </p>
      {hint && (
        <p style={{ color: 'var(--muted)', fontSize: 12, margin: '4px 0 0', maxWidth: '36ch' }}>
          {hint}
        </p>
      )}
    </div>
  );

  // Minimal icon set (stroke, editorial). Kept inline so each empty state
  // can pick the right glyph without dragging in a whole icon library.
  const IconChart = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 19h16M6 15l4-6 4 4 4-8" />
    </svg>
  );
  const IconBars = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 20V10m6 10V4m6 16v-7m6 7V8" />
    </svg>
  );
  const IconTag = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M20 12l-8 8-8-8V4h8l8 8z" />
      <circle cx="9" cy="9" r="1.2" />
    </svg>
  );
  const IconGauge = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 14a8 8 0 0 1 16 0M12 14l4-4" />
    </svg>
  );
  const IconBook = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2V5zM4 5v14" />
    </svg>
  );
  const IconList = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  );

  return (
    <div
      className="relative h-full overflow-hidden flex flex-col"
      style={{
        backgroundColor: 'var(--cream)',
        backgroundImage: `
          radial-gradient(ellipse 95% 60% at 50% -18%, rgba(177, 86, 31, 0.075), transparent 55%),
          radial-gradient(ellipse 75% 50% at 100% 25%, rgba(63, 90, 42, 0.06), transparent 52%),
          radial-gradient(ellipse 60% 45% at 0% 80%, rgba(11, 11, 10, 0.04), transparent 50%)`,
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-[0.5]"
        aria-hidden
        style={{
          backgroundImage: `linear-gradient(180deg, var(--paper-warm) 0%, transparent 32%),
            repeating-linear-gradient(
              0deg,
              transparent,
              transparent 23px,
              rgba(11, 11, 10, 0.02) 23px,
              rgba(11, 11, 10, 0.02) 24px
            )`,
        }}
      />

      {/* Editorial page hero */}
      <div className="flex-shrink-0 relative z-10" style={{
        background: 'var(--cream)',
        borderBottom: '1px solid var(--line)',
        padding: 'var(--shell-pad-y) var(--shell-pad-x)',
      }}>
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <span className="eyebrow">Progress · Analytics</span>
            <h1 className="headline-lg" style={{ marginTop: 8 }}>
              Where the line is <em>bending</em>.
            </h1>
            <p style={{ color: 'var(--muted)', marginTop: 10, maxWidth: '52ch' }}>
              The story your practice tells, in numbers.
              {timeRange === 'custom' && customDays !== '' && (
                <span style={{ marginLeft: 8, color: 'var(--accent)' }}>
                  (Last {customDays} day{customDays !== 1 ? 's' : ''})
                </span>
              )}
            </p>
          </div>
          {/* Time-range toggle — editorial */}
          <div className="flex items-center gap-3 w-full md:w-auto mt-2 md:mt-0 flex-wrap">
            <span className="app-eyebrow" style={{ color: 'var(--muted)' }}>Range</span>
            <div
              className="flex items-stretch"
              style={{
                border: '1px solid var(--line)',
                background: 'var(--paper)',
                padding: 3,
              }}
            >
              <button
                onClick={() => setTimeRange('all')}
                className={timeRange === 'all' ? 'app-tab-active' : 'app-tab'}
                style={{
                  padding: '6px 14px',
                  fontSize: 11.5,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  borderRadius: 0,
                  border: 0,
                }}
              >
                All time
              </button>
              <div
                className="flex items-center"
                style={{
                  background: timeRange === 'custom' ? 'var(--ink)' : 'transparent',
                  color: timeRange === 'custom' ? 'var(--cream)' : 'var(--muted)',
                }}
              >
                <button
                  onClick={() => setTimeRange('custom')}
                  style={{
                    padding: '6px 10px 6px 12px',
                    fontSize: 11.5,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    background: 'transparent',
                    border: 0,
                    color: 'inherit',
                    cursor: 'pointer',
                  }}
                >
                  Last
                </button>
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={customDays}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === '') {
                      setCustomDays('');
                      return;
                    }
                    const days = Math.max(1, Math.min(365, parseInt(value) || 1));
                    setCustomDays(days);
                  }}
                  onBlur={(e) => {
                    const value = e.target.value;
                    if (value === '' || parseInt(value) < 1) {
                      setCustomDays(1);
                    }
                  }}
                  onFocus={() => setTimeRange('custom')}
                  style={{
                    width: 42,
                    padding: '6px 2px',
                    fontSize: 12.5,
                    textAlign: 'center',
                    background: 'transparent',
                    border: 0,
                    outline: 0,
                    color: 'inherit',
                    fontFamily: 'var(--font-display)',
                    fontWeight: 400,
                    WebkitAppearance: 'none',
                    MozAppearance: 'textfield',
                  }}
                />
                <span
                  style={{
                    padding: '6px 12px 6px 6px',
                    fontSize: 11.5,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                  }}
                >
                  {customDays === 1 || customDays === '1' ? 'Day' : 'Days'}
                </span>
              </div>
            </div>
            <button
              onClick={() => generatePDFReport()}
              className="app-btn-secondary flex items-center gap-2"
              style={{ height: 34, padding: '0 14px', fontSize: 12 }}
            >
              <svg style={{ width: 13, height: 13 }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download report
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto relative z-10">
        <div className="w-full px-3 sm:px-6 py-4 sm:py-6 pb-20 sm:pb-6">
          <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6">
      
          {/* Summary metrics — wired to .stat-value / .stat-label in index.css */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 mb-6 sm:mb-8">
            <div className="app-stat-card min-w-0">
              <div className="stat-value">
                <CountUp from={0} to={analytics.gradedAttempts} duration={0.8} />
              </div>
              <div className="stat-label">Questions attempted</div>
              <p className="app-text-muted" style={{ marginTop: 10, fontSize: 12, lineHeight: 1.45 }}>
                Graded items in completed quizzes
              </p>
            </div>
            <div className="app-stat-card min-w-0">
              <div className="stat-value">
                <CountUp from={0} to={analytics.totalQuizzes} duration={0.8} delay={0.1} />
              </div>
              <div className="stat-label">Quiz sessions</div>
              <p className="app-text-muted" style={{ marginTop: 10, fontSize: 12, lineHeight: 1.45 }}>
                Started or completed
              </p>
            </div>
            <div className="app-stat-card min-w-0">
              <div className="stat-value">
                <CountUp from={0} to={analytics.completedQuizzes} duration={0.8} delay={0.15} />
              </div>
              <div className="stat-label">Completed</div>
              <p className="app-text-muted" style={{ marginTop: 10, fontSize: 12, lineHeight: 1.45 }}>
                Finished attempts
              </p>
            </div>
            <div className="app-stat-card min-w-0">
              <div className="stat-value">
                <CountUp from={0} to={analytics.averageScore} duration={0.8} delay={0.2} />
                <span style={{ fontSize: '0.5em', color: 'var(--muted)', marginLeft: 3, fontWeight: 400 }}>%</span>
              </div>
              <div className="stat-label">Average score</div>
              <p className="app-text-muted" style={{ marginTop: 10, fontSize: 12, lineHeight: 1.45 }}>
                Across completed quizzes
              </p>
            </div>
            <div className="app-stat-card min-w-0">
              <div className="stat-value" style={{ fontFamily: 'var(--font-display)', fontWeight: 300 }}>
                {formatStudyTimeDisplay(analytics.totalStudyTime)}
              </div>
              <div className="stat-label">Study time</div>
              <p className="app-text-muted" style={{ marginTop: 10, fontSize: 12, lineHeight: 1.45 }}>
                From completed quizzes
              </p>
            </div>
            <div className="app-stat-card min-w-0">
              <div className="stat-value">
                <CountUp from={0} to={questionsInRange.filter(q => q.hidden).length} duration={0.8} delay={0.3} />
              </div>
              <div className="stat-label">Hidden · library</div>
              <p className="app-text-muted" style={{ marginTop: 10, fontSize: 12, lineHeight: 1.45 }}>
                Drafts &amp; snoozed (not performance)
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6">
            <div className="app-chart-card app-card--accent">
              <div className="app-chart-card__header">
                <div className="min-w-0">
                  <div className="app-chart-card__sub">Accuracy</div>
                  <h3 className="app-chart-card__title">Performance by section</h3>
                </div>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Section performance</div>
                      <ul className="space-y-1 text-xs">
                        <li>• <strong>Calculation:</strong> (Correct ÷ Attempted in completed quizzes) × 100</li>
                        <li>• Bars are coloured by accuracy tier so sections compare fairly.</li>
                      </ul>
                    </div>
                  }
                />
              </div>
              <div className="app-chart-card__body" style={{ minHeight: 240 }}>
                <div className="h-56 sm:h-60 relative">
                  {Object.keys(analytics.sectionStats).length > 0 ? (
                    <Bar data={sectionChartData} options={chartOptions} />
                  ) : isInitialLoading ? (
                    <SkelChartSection />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <EmptyState
                        icon={IconBook}
                        title="No section data yet"
                        hint="Complete a quiz to see how you perform by section."
                      />
                    </div>
                  )}
                </div>
              </div>
              {isInitialLoading && Object.keys(analytics.sectionStats).length === 0 ? (
                <SkelLegendThreeTiers />
              ) : (
                <div className="app-chart-card__legend" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                  <span>
                    <span className="dot" style={{ background: PERF.strong }} /> Strong · 80%+ 
                  </span>
                  <span>
                    <span className="dot dot--accent" style={{ background: PERF.build }} /> Building · 60–79% 
                  </span>
                  <span>
                    <span className="dot" style={{ background: PERF.weak }} /> Priority · under 60% 
                  </span>
                </div>
              )}
            </div>

            <div className="app-chart-card">
              <div className="app-chart-card__header">
                <div className="min-w-0">
                  <div className="app-chart-card__sub">Trend</div>
                  <h3 className="app-chart-card__title">Quiz progress</h3>
                </div>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Score trend</div>
                      <ul className="space-y-1 text-xs">
                        <li>• Last 10 completed quizzes by completion time, oldest to newest on the axis.</li>
                        <li>• Y-axis is <code className="text-xs">quiz.score</code> percentage.</li>
                      </ul>
                    </div>
                  }
                />
              </div>
              <div className="app-chart-card__body" style={{ minHeight: 240 }}>
                <div className="h-56 sm:h-60 relative">
                  {analytics.recentQuizzes.length > 0 ? (
                    <Line data={progressChartData} options={lineChartOptions} />
                  ) : isInitialLoading ? (
                    <SkelChartLine />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <EmptyState
                        icon={IconChart}
                        title="No progress yet"
                        hint="Your score trend appears after a few completed quizzes."
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Domain charts — graded attempts vs correct (completed quizzes) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6">
            <div className="app-chart-card">
              <div className="app-chart-card__header">
                <div className="min-w-0">
                  <div className="app-chart-card__sub">Math · domains</div>
                  <h3 className="app-chart-card__title">Domain performance</h3>
                </div>
              </div>
              <div className="app-chart-card__body">
                <div className="h-56 sm:h-60 relative">
                  {Object.keys(domainStatsMath).length > 0 ? (
                    <Bar data={domainOccurrenceDataMath} options={occurrenceChartOptions} />
                  ) : isInitialLoading ? (
                    <SkelChartGrouped />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <EmptyState
                        icon={IconTag}
                        title="No math domain data"
                        hint="Answer math questions to build out this distribution."
                      />
                    </div>
                  )}
                </div>
              </div>
              {isInitialLoading && Object.keys(domainStatsMath).length === 0 ? (
                <SkelLegendPair />
              ) : (
                <div className="app-chart-card__legend" style={{ borderTop: '1px solid var(--line)' }}>
                  <span><span className="dot" /> Attempted</span>
                  <span><span className="dot" style={{ background: PERF.strong }} /> Correct</span>
                </div>
              )}
            </div>

            <div className="app-chart-card">
              <div className="app-chart-card__header">
                <div className="min-w-0">
                  <div className="app-chart-card__sub">Reading &amp; Writing · domains</div>
                  <h3 className="app-chart-card__title">Domain performance</h3>
                </div>
              </div>
              <div className="app-chart-card__body">
                <div className="h-56 sm:h-60 relative">
                  {Object.keys(domainStatsRW).length > 0 ? (
                    <Bar data={domainOccurrenceDataRW} options={occurrenceChartOptions} />
                  ) : isInitialLoading ? (
                    <SkelChartGrouped />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <EmptyState
                        icon={IconTag}
                        title="No reading & writing data"
                        hint="Answer R&W questions to build out this distribution."
                      />
                    </div>
                  )}
                </div>
              </div>
              {isInitialLoading && Object.keys(domainStatsRW).length === 0 ? (
                <SkelLegendPair />
              ) : (
                <div className="app-chart-card__legend" style={{ borderTop: '1px solid var(--line)' }}>
                  <span><span className="dot" /> Attempted</span>
                  <span><span className="dot" style={{ background: PERF.strong }} /> Correct</span>
                </div>
              )}
            </div>
          </div>

          {/* Question type leaders — graded attempts in completed quizzes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6">
            <div className="app-chart-card">
              <div className="app-chart-card__header">
                <div className="min-w-0">
                  <div className="app-chart-card__sub">Math · top types</div>
                  <h3 className="app-chart-card__title">Attempted question types</h3>
                </div>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Math question types</div>
                      <p className="text-xs">Correct and attempted counts from completed quizzes only.</p>
                    </div>
                  }
                />
              </div>
              <div className="app-chart-card__body">
                <div className="space-y-2.5">
                  {Object.keys(questionTypeStatsMath).length > 0 ? (
                    Object.entries(questionTypeStatsMath)
                      .filter(([, stats]) => (stats.attempted || 0) >= 1)
                      .sort(([, a], [, b]) => (b.attempted || 0) - (a.attempted || 0))
                      .slice(0, 5)
                      .map(([type, stats], index) => (
                        <div
                          key={type}
                          className="analytics-type-row"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
                            padding: '12px 14px',
                            background: 'var(--cream)',
                            border: '1px solid var(--line)',
                            borderLeft: '3px solid rgba(177, 86, 31, 0.45)',
                            transition: 'background 150ms ease, border-color 150ms ease',
                          }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="analytics-type-row__rank"
                              style={{
                                flex: '0 0 auto',
                                width: 28,
                                height: 28,
                                borderRadius: 999,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: 'var(--paper-warm)',
                                border: '1px solid var(--line)',
                                fontFamily: 'var(--font-ui)',
                                fontSize: 12,
                                fontWeight: 600,
                                color: 'var(--ink)',
                              }}
                            >
                              {index + 1}
                            </span>
                            <p
                              className="truncate"
                              title={type}
                              style={{
                                margin: 0,
                                fontSize: 13.5,
                                color: 'var(--ink)',
                                fontWeight: 500,
                                letterSpacing: '-0.01em',
                              }}
                            >
                              {type}
                            </p>
                          </div>
                          <span
                            className="analytics-type-row__count"
                            style={{
                              flex: '0 0 auto',
                              textAlign: 'right',
                              fontFamily: 'var(--font-ui)',
                              fontSize: 13,
                              fontWeight: 500,
                              color: 'var(--ink)',
                              letterSpacing: '-0.01em',
                            }}
                          >
                            {stats.correct}/{stats.attempted}
                            <span style={{ color: 'var(--muted)', marginLeft: 6, fontSize: 12 }}>
                              (
                              {stats.attempted > 0
                                ? Math.round((stats.correct / stats.attempted) * 100)
                                : 0}
                              %)
                            </span>
                          </span>
                        </div>
                      ))
                  ) : isInitialLoading ? (
                    <SkelLines rows={5} />
                  ) : (
                    <EmptyState
                      icon={IconList}
                      title="No math question types yet"
                      hint="Add math questions to see their distribution."
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="app-chart-card">
              <div className="app-chart-card__header">
                <div className="min-w-0">
                  <div className="app-chart-card__sub">Reading &amp; Writing · top types</div>
                  <h3 className="app-chart-card__title">Attempted question types</h3>
                </div>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">R&amp;W question types</div>
                      <p className="text-xs">Correct and attempted counts from completed quizzes only.</p>
                    </div>
                  }
                />
              </div>
              <div className="app-chart-card__body">
                <div className="space-y-2.5">
                  {Object.keys(questionTypeStatsRW).length > 0 ? (
                    Object.entries(questionTypeStatsRW)
                      .filter(([, stats]) => (stats.attempted || 0) >= 1)
                      .sort(([, a], [, b]) => (b.attempted || 0) - (a.attempted || 0))
                      .slice(0, 5)
                      .map(([type, stats], index) => (
                        <div
                          key={type}
                          className="analytics-type-row"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
                            padding: '12px 14px',
                            background: 'var(--cream)',
                            border: '1px solid var(--line)',
                            borderLeft: '3px solid rgba(63, 90, 42, 0.4)',
                            transition: 'background 150ms ease, border-color 150ms ease',
                          }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="analytics-type-row__rank"
                              style={{
                                flex: '0 0 auto',
                                width: 28,
                                height: 28,
                                borderRadius: 999,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                background: 'var(--paper-warm)',
                                border: '1px solid var(--line)',
                                fontFamily: 'var(--font-ui)',
                                fontSize: 12,
                                fontWeight: 600,
                                color: 'var(--ink)',
                              }}
                            >
                              {index + 1}
                            </span>
                            <p
                              className="truncate"
                              title={type}
                              style={{
                                margin: 0,
                                fontSize: 13.5,
                                color: 'var(--ink)',
                                fontWeight: 500,
                                letterSpacing: '-0.01em',
                              }}
                            >
                              {type}
                            </p>
                          </div>
                          <span
                            className="analytics-type-row__count"
                            style={{
                              flex: '0 0 auto',
                              textAlign: 'right',
                              fontFamily: 'var(--font-ui)',
                              fontSize: 13,
                              fontWeight: 500,
                              color: 'var(--ink)',
                              letterSpacing: '-0.01em',
                            }}
                          >
                            {stats.correct}/{stats.attempted}
                            <span style={{ color: 'var(--muted)', marginLeft: 6, fontSize: 12 }}>
                              (
                              {stats.attempted > 0
                                ? Math.round((stats.correct / stats.attempted) * 100)
                                : 0}
                              %)
                            </span>
                          </span>
                        </div>
                      ))
                  ) : isInitialLoading ? (
                    <SkelLines rows={5} />
                  ) : (
                    <EmptyState
                      icon={IconList}
                      title="No R&W question types yet"
                      hint="Add reading & writing questions to see their distribution."
                    />
                  )}
                </div>
              </div>
            </div>
          </div>



          {/* Difficulty + section detail */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 mb-6">
            <div className="app-chart-card">
              <div className="app-chart-card__header">
                <div className="min-w-0">
                  <div className="app-chart-card__sub">Completed quizzes</div>
                  <h3 className="app-chart-card__title">Difficulty distribution</h3>
                </div>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Difficulty bands</div>
                      <p className="text-xs">Share of graded attempts in each difficulty label (completed quizzes).</p>
                    </div>
                  }
                />
              </div>
              <div className="app-chart-card__body">
                <div className="h-52 relative flex items-center justify-center">
                  {Object.values(analytics.difficultyStats).some(stat => stat.total > 0) ? (
                    <Doughnut data={difficultyChartData} options={doughnutOptions} />
                  ) : isInitialLoading ? (
                    <div
                      className="mx-auto"
                      style={{
                        width: 140,
                        height: 140,
                        borderRadius: 999,
                        border: '12px solid var(--paper-warm)',
                        background: 'var(--paper)',
                      }}
                      aria-hidden="true"
                    >
                      <span
                        className="skel"
                        style={{
                          display: 'block',
                          width: '100%',
                          height: '100%',
                          borderRadius: 999,
                        }}
                      />
                    </div>
                  ) : (
                    <EmptyState
                      icon={IconGauge}
                      title="No difficulty data yet"
                      hint="Complete quizzes to see accuracy by difficulty."
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 app-chart-card app-card--accent">
              <div className="app-chart-card__header">
                <div className="min-w-0">
                  <div className="app-chart-card__sub">Quizzes</div>
                  <h3 className="app-chart-card__title">Section performance</h3>
                </div>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Accuracy by section</div>
                      <p className="text-xs">Bar colour follows the same tiers as the chart above.</p>
                    </div>
                  }
                />
              </div>
              <div className="app-chart-card__body">
                <div className="grid grid-cols-1 gap-3 sm:gap-4">
                  {Object.entries(analytics.sectionStats).length > 0 ? (
                    sortSectionPerformanceEntries(Object.entries(analytics.sectionStats)).map(([section, stats]) => {
                      const sectionAccuracy =
                        stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0;
                      const barTone = accuracyBarColor(sectionAccuracy);
                      return (
                        <div
                          key={section}
                          style={{
                            padding: '14px 16px',
                            background: 'var(--cream)',
                            border: '1px solid var(--line)',
                            boxShadow: '0 1px 0 rgba(255,255,255,0.5) inset',
                          }}
                        >
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <span
                              style={{
                                fontFamily: 'var(--font-ui)',
                                fontSize: 12.5,
                                fontWeight: 600,
                                letterSpacing: '0.12em',
                                textTransform: 'uppercase',
                                color: 'var(--muted)',
                              }}
                            >
                              {section}
                            </span>
                            <span
                              style={{
                                fontFamily: 'var(--font-display)',
                                fontSize: 26,
                                fontWeight: 300,
                                color: barTone,
                                letterSpacing: '-0.02em',
                                lineHeight: 1,
                              }}
                            >
                              {sectionAccuracy}
                              <span style={{ fontSize: 14, color: 'var(--muted)', marginLeft: 2 }}>%</span>
                            </span>
                          </div>
                          <div
                            style={{
                              position: 'relative',
                              width: '100%',
                              height: 9,
                              background: 'var(--paper-warm)',
                              border: '1px solid var(--line)',
                              overflow: 'hidden',
                              marginBottom: 10,
                            }}
                          >
                            <div
                              style={{
                                width: `${sectionAccuracy}%`,
                                height: '100%',
                                background: barTone,
                                transition: 'width 900ms cubic-bezier(0.22, 1, 0.36, 1)',
                              }}
                            />
                          </div>
                          <div
                            className="flex justify-between gap-2"
                            style={{
                              color: 'var(--muted)',
                              fontSize: 12,
                              letterSpacing: '0.02em',
                              fontFamily: 'var(--font-ui)',
                            }}
                          >
                            <span>{stats.correct} correct</span>
                            <span>{stats.attempted} attempted</span>
                          </div>
                        </div>
                      );
                    })
                  ) : isInitialLoading ? (
                    <div className="w-full">
                      <SkelBars rows={3} />
                    </div>
                  ) : (
                    <div className="w-full flex justify-center py-4">
                      <EmptyState
                        icon={IconBook}
                        title="No section data yet"
                        hint="Complete quizzes to see your section accuracy."
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section Performance Cards */}
          <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4 sm:p-6 transition-all duration-300 relative overflow-hidden mb-6 sm:mb-8 hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-400 via-purple-500 to-pink-500"></div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-3 h-3 bg-gradient-to-r from-indigo-400 to-purple-500 rounded-full shadow-sm"></div>
              <h3 className="text-lg font-semibold text-gray-900">Section Performance</h3>
              <InfoTooltip
                content={
                  <div>
                    <div className="font-semibold mb-2">Section Performance Breakdown:</div>
                    <ul className="space-y-1 text-xs">
                      <li>• <strong>Reading:</strong> Comprehension and analysis skills</li>
                      <li>• <strong>Writing:</strong> Grammar, style, and expression</li>
                      <li>• <strong>Math:</strong> Problem-solving and calculations</li>
                      <li>• <strong>Progress bars</strong> show accuracy percentage</li>
                    </ul>
                  </div>
                }
              />
            </div>
            <div className="space-y-4">
              {Object.entries(analytics.sectionStats).length > 0 ? (
                Object.entries(analytics.sectionStats).map(([section, stats]) => {
                  const sectionAccuracy = stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0;
                  const getSectionColor = (section) => {
                    switch(section.toLowerCase()) {
                      case 'reading': return 'from-green-500 to-emerald-600';
                      case 'writing': return 'from-blue-500 to-cyan-600';
                      case 'math': return 'from-purple-500 to-violet-600';
                      default: return 'from-indigo-500 to-blue-600';
                    }
                  };
                  return (
                    <div key={section} className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-3 sm:p-4 border border-gray-200 hover:shadow-md transition-all duration-200">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-3 gap-2">
                        <span className="text-sm font-semibold text-gray-900">{section}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-bold text-gray-900">{sectionAccuracy}%</span>
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                        </div>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-3 mb-2 overflow-hidden">
                        <div
                          className={`bg-gradient-to-r ${getSectionColor(section)} h-3 rounded-full transition-all duration-1000 ease-out shadow-sm relative`}
                          style={{ width: `${sectionAccuracy}%` }}
                        >
                          <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:justify-between text-xs text-gray-600 gap-1">
                        <span className="font-medium">{stats.correct} correct answers</span>
                        <span className="font-medium">{stats.attempted} attempted questions</span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <div className="w-16 h-16 bg-gradient-to-br from-indigo-100 to-indigo-200 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <div className="text-2xl">📚</div>
                  </div>
                  <p className="text-sm font-semibold text-gray-700 mb-1">No section data available</p>
                  <p className="text-xs text-gray-600">Complete quizzes to see section performance</p>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
            <div className="app-chart-card flex flex-col">
              <div className="app-chart-card__header">
                <div className="min-w-0">
                  <div className="app-chart-card__sub">Last ten</div>
                  <h3 className="app-chart-card__title">Recent quizzes</h3>
                </div>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Score tiles</div>
                      <p className="text-xs">Colours match the accuracy tiers used elsewhere on this page.</p>
                    </div>
                  }
                />
              </div>
              <div className="app-chart-card__body space-y-4 flex-1 flex flex-col" style={{ paddingBottom: 18 }}>
                {analytics.recentQuizzes.length > 0 ? (
                  (() => {
                    const displayQuizzes = [...analytics.recentQuizzes].reverse();
                    // Editorial palette — no black tiles. Each score bucket
                    // gets a studied on-brand surface with cream numerals.
                    const quizColor = (score) => {
                      if (score >= 80) return { bg: '#3F5A2A', fg: 'var(--cream)' };
                      if (score >= 60) return { bg: 'var(--accent)', fg: 'var(--cream)' };
                      return { bg: '#8C2E1E', fg: 'var(--cream)' };
                    };
                    const rows = [0, 7, 14, 21];
                    return (
                      <div className="space-y-3 flex-1 flex flex-col justify-around">
                        {rows.map((start, rowIdx) => (
                          <div
                            key={`row-${rowIdx}`}
                            className="grid grid-cols-4 sm:grid-cols-7 gap-1 sm:gap-2"
                          >
                            {displayQuizzes.slice(start, start + 7).map((quiz, i) => {
                              const c = quizColor(quiz.score);
                              return (
                                <div key={`q-${start}-${i}`} className="text-center">
                                  <div
                                    style={{
                                      fontFamily: 'var(--font-ui)',
                                      fontSize: 10.5,
                                      fontWeight: 500,
                                      letterSpacing: '0.1em',
                                      textTransform: 'uppercase',
                                      color: 'var(--muted)',
                                      marginBottom: 4,
                                    }}
                                  >
                                    Q{quiz.quiz}
                                  </div>
                                  <div
                                    style={{
                                      minHeight: '2.65rem',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      background: c.bg,
                                      color: c.fg,
                                      border: '1px solid rgba(250, 247, 239, 0.25)',
                                      fontFamily: 'var(--font-display)',
                                      fontWeight: 400,
                                      fontSize: 15,
                                      letterSpacing: '-0.02em',
                                    }}
                                  >
                                    {quiz.score}%
                                  </div>
                                </div>
                              );
                            })}
                            {Array.from(
                              {
                                length: Math.max(
                                  0,
                                  7 - Math.min(Math.max(0, displayQuizzes.length - start), 7),
                                ),
                              },
                              (_, i) => (
                                <div key={`empty-${rowIdx}-${i}`} className="text-center">
                                  <div
                                    style={{
                                      fontSize: 10.5,
                                      color: 'var(--muted-soft)',
                                      marginBottom: 4,
                                    }}
                                  >
                                    —
                                  </div>
                                  <div
                                    style={{
                                      height: '2.5rem',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      background: 'var(--paper-warm)',
                                      color: 'var(--muted-soft)',
                                      border: '1px solid var(--line)',
                                      fontSize: 12,
                                    }}
                                  >
                                    —
                                  </div>
                                </div>
                              ),
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })()
                ) : isInitialLoading ? (
                  <SkelQuizTiles />
                ) : (
                  <div className="flex items-center justify-center flex-1 py-6">
                    <EmptyState
                      icon={IconBars}
                      title="No quiz activity yet"
                      hint="Completed quizzes land here, colour-coded by score."
                    />
                  </div>
                )}
                <div
                  className="flex justify-between items-center mt-auto"
                  style={{
                    paddingTop: 14,
                    borderTop: '1px solid var(--line)',
                    color: 'var(--muted)',
                    fontSize: 11,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                  }}
                >
                  <span>Poor (0–59%)</span>
                  <div className="flex" style={{ gap: 6 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        background: '#8C2E1E',
                        display: 'inline-block',
                      }}
                    />
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        background: 'var(--accent)',
                        display: 'inline-block',
                      }}
                    />
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        background: '#3F5A2A',
                        display: 'inline-block',
                      }}
                    />
                  </div>
                  <span>Excellent (80%+)</span>
                </div>
              </div>
            </div>

            <div className="app-chart-card app-card--accent flex flex-col">
              <div className="app-chart-card__header">
                <div className="min-w-0">
                  <div className="app-chart-card__sub">Signals</div>
                  <h3 className="app-chart-card__title">Key metrics</h3>
                </div>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">How to read this</div>
                      <ul className="space-y-1 text-xs">
                        <li>Score trend compares your last three completed quizzes to earlier runs.</li>
                        <li>Overall accuracy is correct ÷ attempted across graded items in completed quizzes.</li>
                      </ul>
                    </div>
                  }
                />
              </div>
              <div className="app-chart-card__body flex-1 flex flex-col justify-center">
              {isInitialLoading && analytics.completedQuizzes === 0 && analytics.gradedAttempts === 0 ? (
                <SkelMetricTiles />
              ) : (
                (() => {
                  const metricTile = (iconPath, value, label) => (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        padding: '16px 12px',
                        background: 'var(--cream)',
                        border: '1px solid var(--line)',
                        boxShadow: '0 1px 0 rgba(255,255,255,0.5) inset',
                      }}
                    >
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'var(--paper-warm)',
                          color: 'var(--accent)',
                          border: '1px solid var(--line)',
                          marginBottom: 10,
                        }}
                      >
                        <svg
                          width="19"
                          height="19"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          viewBox="0 0 24 24"
                        >
                          {iconPath}
                        </svg>
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 300,
                          fontSize: 28,
                          letterSpacing: '-0.02em',
                          color: 'var(--ink)',
                          lineHeight: 1.05,
                        }}
                      >
                        {value}
                      </div>
                      <div
                        style={{
                          fontFamily: 'var(--font-ui)',
                          fontSize: 10.5,
                          fontWeight: 500,
                          letterSpacing: '0.14em',
                          textTransform: 'uppercase',
                          color: 'var(--muted)',
                          marginTop: 8,
                        }}
                      >
                        {label}
                      </div>
                    </div>
                  );

                  const scoreTrend = (() => {
                    if (analytics.recentQuizzes.length === 0) return '0%';
                    const recent = analytics.recentQuizzes.slice(-3);
                    const recentAvg = Math.round(
                      recent.reduce((s, q) => s + q.score, 0) / recent.length,
                    );
                    let comparison;
                    if (analytics.recentQuizzes.length <= 3) {
                      comparison = analytics.recentQuizzes[0]?.score || 0;
                    } else {
                      const older = analytics.recentQuizzes.slice(0, -3);
                      comparison = older.length > 0
                        ? Math.round(older.reduce((s, q) => s + q.score, 0) / older.length)
                        : analytics.averageScore;
                    }
                    const trend = recentAvg - comparison;
                    return trend > 0 ? `+${trend}%` : `${trend}%`;
                  })();

                  return (
                    <div className="grid grid-cols-2 grid-rows-2 gap-3 sm:gap-4 flex-1">
                      {metricTile(
                        <path d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />,
                        scoreTrend,
                        'Score Trend',
                      )}
                      {metricTile(
                        <>
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 8v4l3 2" />
                        </>,
                        formatStudyTimeDisplay(analytics.totalStudyTime),
                        'Study time',
                      )}
                      {metricTile(
                        <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />,
                        `${analytics.overallAccuracyPct}%`,
                        'Overall accuracy',
                      )}
                      {metricTile(
                        <>
                          <path d="M20 12l-8 8-8-8V4h8l8 8z" />
                          <circle cx="9" cy="9" r="1.2" />
                        </>,
                        analytics.totalDomains,
                        'Domains',
                      )}
                    </div>
                  );
                })()
              )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  );
};

export default AnalyticsPage; 