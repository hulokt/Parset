import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, PointElement, LineElement, ArcElement, Filler } from 'chart.js';
import { useQuestionAnswers } from '../hooks/useUserData';
import { useQuizManager } from './QuizManager';
import { useDarkMode } from '../contexts/DarkModeContext';
import { useUserQuestions } from '../hooks/useUserQuestions';
import { useGlobalCatalogQuestions } from '../hooks/useCatalogGlobal';
import CountUp from './ui/CountUp';
import InfoTooltip from './ui/tooltip';
import { SAT_SECTIONS, MATH_DOMAINS, READING_WRITING_DOMAINS, getQuestionTypeOptions } from '../data';
import { buildCompletedQuizIdSet, filterAnswersFromCompletedQuizzes } from '../lib/analyticsQuizIndex';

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
  const { isDarkMode } = useDarkMode();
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
    totalQuestions: 0,
    answeredQuestions: 0,
    averageScore: 0,
    totalStudyTime: 0,
    sectionStats: {},
    domainStats: {},
    wrongOnlyDomainStats: {},
    questionTypeStats: {},
    wrongOnlyQuestionTypeStats: {},
    strugglingDomains: [],
    strugglingTypes: [],
    recentQuizzes: [],
    difficultyStats: {},
  });

  const { completedQuizzes, inProgressQuizzes, allQuizzesLoading } = useQuizManager();
  const { data: questionAnswers, loading: questionAnswersLoading } = useQuestionAnswers();

  // Import hooks to get fresh data directly
  const { data: userQuestions, loading: userQuestionsLoading } = useUserQuestions();
  const { data: catalogQuestions, loading: catalogLoading } = useGlobalCatalogQuestions();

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
    const completedQuizIdSet = buildCompletedQuizIdSet(completedQuizzesArray);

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
    const totalQuestions = questionsRangeArray.length;
    
    // Calculate answered questions based on completed quizzes only (restricted to filtered questions in range)
    const filteredQuestionIdSet = new Set(questionsRangeArray.map(q => q.id));
    const answeredQuestions = Object.keys(questionAnswersObjFiltered)
      .filter(questionId => {
        if (!filteredQuestionIdSet.has(questionId)) return false;
        const answers = questionAnswersObjFiltered[questionId];
        if (!answers || !Array.isArray(answers)) return false;
        // Check if any answer is from a completed quiz
        return answers.some((answer) => completedQuizIdSet.has(String(answer.quizId)));
      })
      .length;
    
    // Calculate average score (only for completed quizzes)
    const averageScore = completedQuizzesArray.length > 0 
      ? Math.round(completedQuizzesArray.reduce((sum, quiz) => sum + (quiz.score || 0), 0) / completedQuizzesArray.length)
      : 0;

    // Calculate total study time (in minutes) - only for completed quizzes
    const totalStudyTime = Math.round(
      completedQuizzesArray.reduce((sum, quiz) => sum + (quiz.timeSpent || 0), 0) / 60
    );



    // Performance by section - calculate based on completed quiz results only
    const sectionStats = {};
    questionsRangeArray.forEach(question => {
      const section = question.section || 'Unknown';
      if (!sectionStats[section]) {
        sectionStats[section] = { total: 0, correct: 0, attempted: 0 };
      }
      sectionStats[section].total++;
      
      // Check if this question has been answered in any completed quiz
      if (questionAnswersObjFiltered[question.id]) {
        const answers = questionAnswersObjFiltered[question.id];
        // Only count answers from completed quizzes
        const completedAnswers = filterAnswersFromCompletedQuizzes(answers, completedQuizIdSet);
        
        if (completedAnswers.length > 0) {
          sectionStats[section].attempted++;
          // Count how many times this question was answered correctly in completed quizzes
          const correctAnswers = completedAnswers.filter(a => a.isCorrect === true).length;
          if (correctAnswers > 0) {
            sectionStats[section].correct++;
          }
        }
      }
    });

    // Domain statistics - include all questions in current dataset, not just answered ones
    const domainStats = {};
    questionsRangeArray.forEach(question => {
      const domain = question.domain || 'Unknown';
      if (!domainStats[domain]) {
        domainStats[domain] = { total: 0, attempted: 0, correct: 0, wrong: 0 };
      }
      domainStats[domain].total++;
      
      // Check if this question has been answered in completed quizzes
      if (questionAnswersObjFiltered[question.id]) {
        const answers = questionAnswersObjFiltered[question.id];
        // Only count answers from completed quizzes
        const completedAnswers = filterAnswersFromCompletedQuizzes(answers, completedQuizIdSet);
        
        if (completedAnswers.length > 0) {
          domainStats[domain].attempted++;
          
          // Count correct vs incorrect answers from completed quizzes only
          const correctAnswers = completedAnswers.filter(a => a.isCorrect === true).length;
          const incorrectAnswers = completedAnswers.filter(a => a.isCorrect === false).length;
          
          // Track correct and wrong answers separately
          if (correctAnswers > 0) {
            domainStats[domain].correct++;
          }
          if (incorrectAnswers > 0) {
            domainStats[domain].wrong++;
          }
        }
      }
    });

    // Question type statistics - include all questions in current dataset, not just answered ones
    const questionTypeStats = {};
    
    questionsRangeArray.forEach(question => {
      const type = question.questionType || 'Unknown';
      if (!questionTypeStats[type]) {
        questionTypeStats[type] = { total: 0, attempted: 0, correct: 0, wrong: 0 };
      }
      questionTypeStats[type].total++;
      
      // Check if this question has been answered in completed quizzes
      if (questionAnswersObjFiltered[question.id]) {
        const answers = questionAnswersObjFiltered[question.id];
        // Only count answers from completed quizzes
        const completedAnswers = filterAnswersFromCompletedQuizzes(answers, completedQuizIdSet);
        
        if (completedAnswers.length > 0) {
          questionTypeStats[type].attempted++;
          
          // Count correct vs incorrect answers from completed quizzes only
          const correctAnswers = completedAnswers.filter(a => a.isCorrect === true).length;
          const incorrectAnswers = completedAnswers.filter(a => a.isCorrect === false).length;
          
          // Track correct and wrong answers separately
          if (correctAnswers > 0) {
            questionTypeStats[type].correct++;
          }
          if (incorrectAnswers > 0) {
            questionTypeStats[type].wrong++;
          }
        }
      }
    });
    
    // Debug: Log the final question type stats

    // Performance over time (last 10 completed quizzes) - only show real data
    const recentQuizzes = completedQuizzesArray
      .sort((a, b) => new Date(a.date || a.lastUpdated) - new Date(b.date || b.lastUpdated))
      .slice(-10)
      .map((quiz, index) => ({
        quiz: quiz.quizNumber || index + 1,
        score: quiz.score || 0,
        date: new Date(quiz.date || quiz.lastUpdated).toLocaleDateString()
      }));

    // Recent quizzes data

    // Question difficulty analysis - calculate based on completed quiz results only
    const difficultyStats = {
      'Easy': { total: 0, correct: 0 },
      'Medium': { total: 0, correct: 0 },
      'Hard': { total: 0, correct: 0 }
    };

    // Only consider non-hidden questions in difficulty analysis
    const visibleQuestions = questionsRangeArray.filter(q => !q.hidden);

    visibleQuestions.forEach(question => {
      const difficulty = question.difficulty || 'Medium';
      if (difficultyStats[difficulty]) {
        difficultyStats[difficulty].total++;
        
        // Check if this question has been answered correctly in completed quizzes
        if (questionAnswersObjFiltered[question.id]) {
          const answers = questionAnswersObjFiltered[question.id];
          // Only count answers from completed quizzes
          const completedAnswers = filterAnswersFromCompletedQuizzes(answers, completedQuizIdSet);
          
          const correctAnswers = completedAnswers.filter(a => a.isCorrect === true).length;
          if (correctAnswers > 0) {
            difficultyStats[difficulty].correct++;
          }
        }
      }
    });

    // Wrong-only statistics (wrong log questions + catalog questions that were answered incorrectly in completed quizzes)
    const wrongOnlyDomainStats = {};
    const wrongOnlyQuestionTypeStats = {};
    questionsRangeArray.forEach(question => {
      const origin = (question.origin || '').toString().trim().toLowerCase();
      const isCatalog = origin === 'catalog';
      let includeInWrongOnly = false;
      
      if (!isCatalog) {
        includeInWrongOnly = true; // user wrong log - include all
      } else {
        // For catalog questions, include ALL that were answered incorrectly
        // Check if this catalog question has any incorrect answers in completed quizzes
        if (questionAnswersObjFiltered[question.id]) {
          const answers = questionAnswersObjFiltered[question.id];
          const completedAnswers = filterAnswersFromCompletedQuizzes(answers, completedQuizIdSet);
          includeInWrongOnly = completedAnswers.some(a => a.isCorrect === false);
        }
        // If no answers found for catalog question, don't include it (only include if it was actually answered incorrectly)
      }

      if (!includeInWrongOnly) return;

      const domain = question.domain || 'Unknown';
      if (!wrongOnlyDomainStats[domain]) {
        wrongOnlyDomainStats[domain] = { total: 0, attempted: 0, correct: 0, wrong: 0 };
      }
      wrongOnlyDomainStats[domain].total++;

      if (questionAnswersObjFiltered[question.id]) {
        const answers = questionAnswersObjFiltered[question.id];
        const completedAnswers = filterAnswersFromCompletedQuizzes(answers, completedQuizIdSet);
        if (completedAnswers.length > 0) {
          wrongOnlyDomainStats[domain].attempted++;
          const correctAnswers = completedAnswers.filter(a => a.isCorrect === true).length;
          const incorrectAnswers = completedAnswers.filter(a => a.isCorrect === false).length;
          if (correctAnswers > 0) wrongOnlyDomainStats[domain].correct++;
          if (incorrectAnswers > 0) wrongOnlyDomainStats[domain].wrong++;
        }
      }

      const type = question.questionType || 'Unknown';
      if (!wrongOnlyQuestionTypeStats[type]) {
        wrongOnlyQuestionTypeStats[type] = { total: 0, attempted: 0, correct: 0, wrong: 0 };
      }
      wrongOnlyQuestionTypeStats[type].total++;

      if (questionAnswersObjFiltered[question.id]) {
        const answers = questionAnswersObjFiltered[question.id];
        const completedAnswers = filterAnswersFromCompletedQuizzes(answers, completedQuizIdSet);
        if (completedAnswers.length > 0) {
          wrongOnlyQuestionTypeStats[type].attempted++;
          const correctAnswers = completedAnswers.filter(a => a.isCorrect === true).length;
          const incorrectAnswers = completedAnswers.filter(a => a.isCorrect === false).length;
          if (correctAnswers > 0) wrongOnlyQuestionTypeStats[type].correct++;
          if (incorrectAnswers > 0) wrongOnlyQuestionTypeStats[type].wrong++;
        }
      }
    });

    // Find most struggling areas (max 3 each) - only for domains/types with 2+ wrong answers
    // Use wrong-only stats for struggling areas since they should focus on areas where you're getting wrong answers
    const strugglingDomains = Object.entries(wrongOnlyDomainStats)
      .filter(([_, stats]) => stats.wrong >= 2) // Only consider domains with at least 2 wrong answers
      .map(([domain, stats]) => ({
        domain,
        incorrectPercentage: stats.attempted > 0 ? Math.round((stats.wrong / stats.attempted) * 100) : 0,
        attempted: stats.attempted,
        wrong: stats.wrong
      }))
      .sort((a, b) => b.incorrectPercentage - a.incorrectPercentage || b.wrong - a.wrong) // Sort by highest incorrect percentage first
      .slice(0, 3);

    const strugglingTypes = Object.entries(wrongOnlyQuestionTypeStats)
      .filter(([_, stats]) => stats.wrong >= 2) // Only consider types with at least 2 wrong answers
      .map(([type, stats]) => ({
        type,
        incorrectPercentage: stats.attempted > 0 ? Math.round((stats.wrong / stats.attempted) * 100) : 0,
        attempted: stats.attempted,
        wrong: stats.wrong
      }))
      .sort((a, b) => b.incorrectPercentage - a.incorrectPercentage || b.wrong - a.wrong) // Sort by highest incorrect percentage first
      .slice(0, 3);

    // Analytics generated

    // Debug struggling domains calculation

    // Debug section performance calculation

    // Debug question type performance calculation

    setAnalytics({
      totalQuizzes,
      completedQuizzes: completedQuizzesArray.length,
      inProgressQuizzes: inProgressQuizzesArray.length,
      totalQuestions,
      answeredQuestions,
      averageScore,
      totalStudyTime,
      sectionStats,
      domainStats,
      wrongOnlyDomainStats,
      questionTypeStats,
      wrongOnlyQuestionTypeStats,
      strugglingDomains,
      strugglingTypes,
      recentQuizzes,
      difficultyStats,
      totalDomains: Object.keys(domainStats).length,
      totalQuestionTypes: Object.keys(questionTypeStats).length
    });
  }, [allCompletedQuizzesArray, allInProgressQuizzesArray, questionsArray, questionAnswersObj, timeRange, questionsInRange.length]);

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
        ['Total Questions', analytics.totalQuestions.toString(), [59, 130, 246]],
        ['Completed Quizzes', analytics.completedQuizzes.toString(), [34, 197, 94]],
        ['Average Score', `${analytics.averageScore}%`, [168, 85, 247]],
        ['Total Study Time', `${analytics.totalStudyTime} minutes`, [245, 101, 101]],
        ['Questions Attempted', analytics.answeredQuestions.toString(), [251, 191, 36]]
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
             addSubsectionHeader('Reading & Writing Question Types', [99, 102, 241]);
             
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
             addSubsectionHeader('Math Question Types', [168, 85, 247]);
             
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
      addSectionHeader('All-Time Question Type Distribution', [[107, 114, 128], [75, 85, 99]]);
      
      // All-time Reading & Writing Distribution (FIRST)
      const allTimeRWDistribution = calculateQuestionTypeDistribution(questionsArray, 'Reading & Writing');
      if (allTimeRWDistribution.length > 0) {
        addSubsectionHeader('Reading & Writing Question Types - All Time', [59, 130, 246]);
        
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
        addSubsectionHeader('Math Question Types - All Time', [168, 85, 247]);
        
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

  const sectionChartData = {
    labels: Object.keys(analytics.sectionStats),
    datasets: [
      {
        label: 'Accuracy %',
        data: Object.values(analytics.sectionStats).map(stat =>
          stat.attempted > 0 ? Math.round((stat.correct / stat.attempted) * 100) : 0
        ),
        backgroundColor: EDITORIAL_INK_FILL,
        borderColor: EDITORIAL_INK,
        borderWidth: 1,
        borderRadius: 0,
        borderSkipped: false,
        hoverBackgroundColor: EDITORIAL_ACCENT_FILL,
      },
    ],
  };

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
          'rgba(11, 11, 10, 0.88)',
          'rgba(177, 86, 31, 0.82)',
          'rgba(140, 46, 30, 0.75)',
        ],
        borderColor: [EDITORIAL_PAPER, EDITORIAL_PAPER, EDITORIAL_PAPER],
        borderWidth: 2,
      },
    ],
  };

  /* Single-accent palette for every "occurrence" chart. We keep two clear
     roles — ink for the reference series, bronze for the active series —
     instead of 8 rainbow colors fighting each other. */
  const colorPalette = [
    { bg: 'rgba(11, 11, 10, 0.85)', border: EDITORIAL_INK, hover: EDITORIAL_INK },
    { bg: 'rgba(11, 11, 10, 0.70)', border: EDITORIAL_INK, hover: EDITORIAL_INK },
    { bg: 'rgba(11, 11, 10, 0.55)', border: EDITORIAL_INK, hover: EDITORIAL_INK },
    { bg: 'rgba(11, 11, 10, 0.40)', border: EDITORIAL_INK, hover: EDITORIAL_INK },
    { bg: 'rgba(11, 11, 10, 0.85)', border: EDITORIAL_INK, hover: EDITORIAL_INK },
    { bg: 'rgba(11, 11, 10, 0.70)', border: EDITORIAL_INK, hover: EDITORIAL_INK },
    { bg: 'rgba(11, 11, 10, 0.55)', border: EDITORIAL_INK, hover: EDITORIAL_INK },
    { bg: 'rgba(11, 11, 10, 0.40)', border: EDITORIAL_INK, hover: EDITORIAL_INK },
  ];

  const createOccurrenceData = (statsMap) => {
    const labels = Object.keys(statsMap).slice(0, 8);
    const dataArr = Object.values(statsMap).slice(0, 8);
    return {
      labels,
      datasets: [
        {
          label: 'Total Questions',
          data: dataArr.map(stat => stat.total),
          backgroundColor: dataArr.map((_, index) => colorPalette[index % colorPalette.length].bg),
          borderColor: EDITORIAL_INK,
          borderWidth: 1,
          borderRadius: 0,
          borderSkipped: false,
          hoverBackgroundColor: dataArr.map((_, index) => colorPalette[index % colorPalette.length].hover),
        },
        {
          label: 'Attempted Questions',
          data: dataArr.map(stat => stat.attempted || 0),
          backgroundColor: EDITORIAL_ACCENT_FILL,
          borderColor: EDITORIAL_ACCENT,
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
  // Use WRONG-ONLY stats for distributions per requirement
  const domainStatsMath = Object.fromEntries(Object.entries(analytics.wrongOnlyDomainStats || {}).filter(([d]) => mathDomainSet.has(d)));
  const domainStatsRW = Object.fromEntries(Object.entries(analytics.wrongOnlyDomainStats || {}).filter(([d]) => rwDomainSet.has(d)));

  const mathTypeSet = new Set(getQuestionTypeOptions(SAT_SECTIONS.MATH));
  const rwTypeSet = new Set(getQuestionTypeOptions(SAT_SECTIONS.READING_WRITING));
  const questionTypeStatsMath = Object.fromEntries(Object.entries(analytics.wrongOnlyQuestionTypeStats || {}).filter(([t]) => mathTypeSet.has(t)));
  const questionTypeStatsRW = Object.fromEntries(Object.entries(analytics.wrongOnlyQuestionTypeStats || {}).filter(([t]) => rwTypeSet.has(t)));

  const domainOccurrenceDataMath = createOccurrenceData(domainStatsMath);
  const domainOccurrenceDataRW = createOccurrenceData(domainStatsRW);
  const questionTypeOccurrenceDataMath = createOccurrenceData(questionTypeStatsMath);
  const questionTypeOccurrenceDataRW = createOccurrenceData(questionTypeStatsRW);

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
        labels: {
          color: '#374151',
          font: {
            size: 13,
            family: 'Inter, system-ui, sans-serif',
            weight: '500'
          },
          padding: 25,
          usePointStyle: true,
          pointStyle: 'roundRect',
          boxWidth: 12,
          boxHeight: 12
        }
      },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.95)',
        titleColor: '#f9fafb',
        bodyColor: '#e5e7eb',
        borderColor: 'rgba(59, 130, 246, 0.2)',
        borderWidth: 1,
        cornerRadius: 12,
        padding: 16,
        displayColors: true,
        titleFont: {
          size: 14,
          weight: 'bold'
        },
        bodyFont: {
          size: 13
        },
        caretPadding: 10,
        caretSize: 8,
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
          color: 'rgba(156, 163, 175, 0.2)',
          lineWidth: 1,
          drawBorder: false
        },
        ticks: {
          color: '#6b7280',
          font: {
            size: 12,
            family: 'Inter, system-ui, sans-serif'
          },
          padding: 8,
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
          color: '#6b7280',
          font: {
            size: 12,
            family: 'Inter, system-ui, sans-serif'
          },
          padding: 8,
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
        radius: 6,
        hoverRadius: 8,
        backgroundColor: '#22c55e',
        borderColor: '#fff',
        borderWidth: 2
      },
      line: {
        tension: 0.4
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
          color: 'rgba(156, 163, 175, 0.2)',
          lineWidth: 1,
          drawBorder: false
        },
        ticks: {
          color: '#6b7280',
          font: {
            size: 12,
            family: 'Inter, system-ui, sans-serif'
          },
          padding: 8,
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
          color: '#6b7280',
          font: {
            size: 11,
            family: 'Inter, system-ui, sans-serif'
          },
          padding: 8,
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
        labels: {
          color: '#374151',
          font: {
            size: 13,
            family: 'Inter, system-ui, sans-serif',
            weight: '500'
          },
          padding: 20,
          usePointStyle: true,
          pointStyle: 'circle',
          boxWidth: 15,
          boxHeight: 15
        }
      },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.95)',
        titleColor: '#f9fafb',
        bodyColor: '#e5e7eb',
        borderColor: 'rgba(59, 130, 246, 0.2)',
        borderWidth: 1,
        cornerRadius: 12,
        padding: 16,
        displayColors: true,
        titleFont: {
          size: 14,
          weight: 'bold'
        },
        bodyFont: {
          size: 13
        },
        caretPadding: 10,
        caretSize: 8,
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
    cutout: '65%',
    elements: {
      arc: {
        borderWidth: 3,
        borderColor: '#ffffff',
        hoverBorderWidth: 4,
        hoverBorderColor: '#ffffff'
      }
    }
  };

  // ── Skeleton loading placeholders (editorial shimmer) ─────────────────
  // Composed from the `.skel*` primitives in tokens.css so they always
  // sit on the cream/paper palette and never introduce a new color.

  const SkelChart = ({ className = '' }) => (
    <div className={`skel--chart ${className}`} aria-hidden="true">
      <div className="skel-bars">
        <span style={{ height: '62%' }} />
        <span style={{ height: '84%' }} />
        <span style={{ height: '46%' }} />
        <span style={{ height: '72%' }} />
        <span style={{ height: '54%' }} />
        <span style={{ height: '90%' }} />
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
    <div className="relative h-full overflow-hidden flex flex-col" style={{ background: 'var(--cream)' }}>
      {/* Decorative background — disabled for the editorial redesign */}
      <div className="absolute inset-0 pointer-events-none" style={{ display: 'none' }}>
        {/* Base gradient */}
        <div className={`absolute inset-0 ${
          isDarkMode 
            ? 'bg-gradient-to-br from-blue-950/20 via-indigo-950/10 to-purple-950/20' 
            : 'bg-gradient-to-br from-blue-100/60 via-indigo-100/40 to-purple-100/60'
        }`}></div>
        
        {/* Main Floating Orbs */}
        <div className={`absolute top-1/4 left-1/4 w-96 h-96 rounded-full blur-3xl animate-pulse ${
          isDarkMode 
            ? 'bg-gradient-to-r from-blue-500/20 to-cyan-500/20' 
            : 'bg-gradient-to-r from-blue-500/15 to-cyan-500/15'
        }`}></div>
        <div className={`absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full blur-3xl animate-pulse delay-1000 ${
          isDarkMode 
            ? 'bg-gradient-to-r from-indigo-500/20 to-purple-500/20' 
            : 'bg-gradient-to-r from-indigo-500/15 to-purple-500/15'
        }`}></div>
        
        {/* Additional Floating Elements */}
        <div className={`absolute top-1/3 right-1/3 w-64 h-64 rounded-full blur-3xl animate-pulse delay-500 ${
          isDarkMode 
            ? 'bg-gradient-to-r from-purple-500/15 to-pink-500/15' 
            : 'bg-gradient-to-r from-purple-500/12 to-pink-500/12'
        }`}></div>
        <div className={`absolute bottom-1/3 left-1/4 w-48 h-48 rounded-full blur-3xl animate-pulse delay-1500 ${
          isDarkMode 
            ? 'bg-gradient-to-r from-cyan-500/15 to-blue-500/15' 
            : 'bg-gradient-to-r from-cyan-500/12 to-blue-500/12'
        }`}></div>
        
        {/* Geometric Shapes */}
        <div className={`absolute top-20 left-10 w-32 h-32 border-2 rounded-2xl rotate-12 animate-float ${
          isDarkMode 
            ? 'border-blue-400/30 bg-transparent' 
            : 'border-blue-400/25 bg-white/10'
        } backdrop-blur-sm`}></div>
        <div className={`absolute top-40 right-20 w-24 h-24 rounded-full animate-float-delayed ${
          isDarkMode 
            ? 'bg-gradient-to-br from-blue-500/20 to-indigo-500/20' 
            : 'bg-gradient-to-br from-blue-500/15 to-indigo-500/15'
        }`}></div>
        <div className={`absolute bottom-32 left-20 w-20 h-20 border-2 rounded-lg rotate-45 animate-float-slow ${
          isDarkMode 
            ? 'border-purple-400/30 bg-transparent' 
            : 'border-purple-400/25 bg-white/10'
        } backdrop-blur-sm`}></div>
        
        {/* Modern Abstract Shapes */}
        <div className={`absolute top-1/3 left-16 w-24 h-32 rounded-tl-3xl rounded-br-3xl animate-float delay-800 ${
          isDarkMode 
            ? 'bg-gradient-to-r from-blue-400/20 to-cyan-400/20' 
            : 'bg-gradient-to-r from-blue-400/15 to-cyan-400/15'
        }`}></div>
        <div className={`absolute bottom-1/3 right-16 w-32 h-24 rounded-tr-3xl rounded-bl-3xl animate-float-delayed ${
          isDarkMode 
            ? 'bg-gradient-to-r from-purple-400/20 to-indigo-400/20' 
            : 'bg-gradient-to-r from-purple-400/15 to-indigo-400/15'
        }`}></div>
        
        {/* Star-like Shapes */}
        <div className={`absolute top-1/3 right-1/6 w-8 h-8 transform rotate-45 animate-float delay-900 ${
          isDarkMode 
            ? 'bg-amber-400/25' 
            : 'bg-amber-400/20'
        }`} style={{clipPath: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)'}}></div>
        <div className={`absolute bottom-2/5 left-1/8 w-6 h-6 transform -rotate-15 animate-float-slow delay-1100 ${
          isDarkMode 
            ? 'bg-lime-400/25' 
            : 'bg-lime-400/20'
        }`} style={{clipPath: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)'}}></div>
        
        {/* Triangle Accents */}
        <div className={`absolute top-1/4 right-1/4 w-8 h-8 transform rotate-45 animate-float delay-1000 ${
          isDarkMode 
            ? 'bg-cyan-400/20' 
            : 'bg-cyan-400/15'
        }`} style={{clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)'}}></div>
        <div className={`absolute bottom-1/4 left-1/3 w-12 h-12 transform -rotate-30 animate-float-delayed ${
          isDarkMode 
            ? 'bg-rose-400/20' 
            : 'bg-rose-400/15'
        }`} style={{clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)'}}></div>
        
        {/* Shining Light Effects */}
        <div className={`absolute top-1/5 right-1/4 w-2 h-2 rounded-full animate-ping delay-500 ${
          isDarkMode ? 'bg-white/60' : 'bg-blue-300/70'
        }`}></div>
        <div className={`absolute bottom-1/5 left-1/4 w-1 h-1 rounded-full animate-ping delay-1200 ${
          isDarkMode ? 'bg-yellow-300/80' : 'bg-yellow-300/70'
        }`}></div>
        <div className={`absolute top-2/5 left-3/4 w-1.5 h-1.5 rounded-full animate-ping delay-800 ${
          isDarkMode ? 'bg-cyan-300/70' : 'bg-cyan-300/60'
        }`}></div>
        <div className={`absolute bottom-2/5 right-3/4 w-2.5 h-2.5 rounded-full animate-ping delay-1800 ${
          isDarkMode ? 'bg-pink-300/60' : 'bg-pink-300/50'
        }`}></div>
        
        {/* Particle Effect */}
        <div className="absolute inset-0">
          {useMemo(() => 
            [...Array(15)].map((_, i) => {
              const left = Math.random() * 100;
              const top = Math.random() * 100;
              const delay = Math.random() * 3;
              const duration = 2 + Math.random() * 2;
              const size = Math.random() * 3 + 1;
              
              return (
                <div
                  key={`particle-${i}`}
                  className={`absolute rounded-full animate-ping ${
                    isDarkMode ? 'bg-blue-500/40' : 'bg-blue-500/30'
                  }`}
                  style={{
                    left: `${left}%`,
                    top: `${top}%`,
                    width: `${size}px`,
                    height: `${size}px`,
                    animationDelay: `${delay}s`,
                    animationDuration: `${duration}s`
                  }}
                ></div>
              );
            }), [isDarkMode]
          )}
        </div>
        
        {/* Subtle Grid Pattern */}
        <div className={`absolute inset-0 opacity-[0.03] dark:opacity-[0.05]`}>
          <div className="absolute inset-0" style={{
            backgroundImage: `radial-gradient(circle at 25% 25%, #3b82f6 1px, transparent 1px), 
                             radial-gradient(circle at 75% 75%, #6366f1 1px, transparent 1px)`,
            backgroundSize: '60px 60px',
            backgroundPosition: '0 0, 30px 30px'
          }}></div>
        </div>
        
        {/* Floating Lines */}
        <div className={`absolute top-1/4 left-0 w-32 h-px bg-gradient-to-r from-transparent via-blue-400/30 to-transparent transform rotate-45 animate-pulse delay-1000`}></div>
        <div className={`absolute bottom-1/3 right-0 w-40 h-px bg-gradient-to-r from-transparent via-purple-400/30 to-transparent transform -rotate-45 animate-pulse delay-2000`}></div>
        <div className={`absolute top-2/3 left-0 w-24 h-px bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent transform rotate-12 animate-pulse delay-500`}></div>
        
        {/* Corner Accents */}
        <div className={`absolute top-0 left-0 w-20 h-20 border-l-2 border-t-2 rounded-tl-3xl ${
          isDarkMode ? 'border-blue-400/20' : 'border-blue-400/15'
        }`}></div>
        <div className={`absolute top-0 right-0 w-20 h-20 border-r-2 border-t-2 rounded-tr-3xl ${
          isDarkMode ? 'border-purple-400/20' : 'border-purple-400/15'
        }`}></div>
        <div className={`absolute bottom-0 left-0 w-20 h-20 border-l-2 border-b-2 rounded-bl-3xl ${
          isDarkMode ? 'border-cyan-400/20' : 'border-cyan-400/15'
        }`}></div>
        <div className={`absolute bottom-0 right-0 w-20 h-20 border-r-2 border-b-2 rounded-br-3xl ${
          isDarkMode ? 'border-indigo-400/20' : 'border-indigo-400/15'
        }`}></div>
      </div>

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
      
          {/* Editorial stat strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 mb-6 sm:mb-8">
            <div className="app-stat-card">
              <div className="app-stat-card__label">Total Questions</div>
              <div className="app-stat-card__value">
                <CountUp from={0} to={questionsInRange.filter(q => !q.hidden).length} duration={0.8} />
              </div>
              <div className="app-stat-card__hint">Added to your library</div>
            </div>
            <div className="app-stat-card">
              <div className="app-stat-card__label">Total Quizzes</div>
              <div className="app-stat-card__value">
                <CountUp from={0} to={analytics.totalQuizzes} duration={0.8} delay={0.1} />
              </div>
              <div className="app-stat-card__hint">Sessions undertaken</div>
            </div>
            <div className="app-stat-card">
              <div className="app-stat-card__label">Completed</div>
              <div className="app-stat-card__value">
                <CountUp from={0} to={analytics.completedQuizzes} duration={0.8} delay={0.15} />
              </div>
              <div className="app-stat-card__hint">Finished attempts</div>
            </div>
            <div className="app-stat-card">
              <div className="app-stat-card__label">Average Score</div>
              <div className="app-stat-card__value">
                <CountUp from={0} to={analytics.averageScore} duration={0.8} delay={0.2} />
                <span style={{ fontSize: '0.55em', color: 'var(--muted)', marginLeft: 2, fontWeight: 400 }}>%</span>
              </div>
              <div className="app-stat-card__hint">Overall performance</div>
            </div>
            <div className="app-stat-card">
              <div className="app-stat-card__label">Study Minutes</div>
              <div className="app-stat-card__value">
                <CountUp from={0} to={analytics.totalStudyTime} duration={0.8} delay={0.25} />
              </div>
              <div className="app-stat-card__hint">Time at the desk</div>
            </div>

            <div className="app-stat-card">
              <div className="app-stat-card__label">Hidden Questions</div>
              <div className="app-stat-card__value">
                <CountUp from={0} to={questionsInRange.filter(q => q.hidden).length} duration={0.8} delay={0.3} />
              </div>
              <div className="app-stat-card__hint">Drafts and incomplete</div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6">
            
            {/* Performance by Section */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4 sm:p-6 hover:shadow-xl transition-all duration-300 hover:scale-[1.02] relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500"></div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full shadow-sm"></div>
                <h3 className="text-lg font-semibold text-gray-900">Performance by Section</h3>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Section Performance Analysis:</div>
                      <ul className="space-y-1 text-xs">
                        <li>• <strong>Calculation:</strong> (Correct answers ÷ Total questions) × 100</li>
                        <li>• <strong>Data Source:</strong> All questions you've added to each section</li>
                        <li>• <strong>Purpose:</strong> Shows which SAT sections you perform best/worst in</li>
                      </ul>
                    </div>
                  }
                />
              </div>
              <div className="h-64 relative">
                <div className="absolute inset-0 bg-gradient-to-t from-gray-50/50 to-transparent pointer-events-none rounded-lg"></div>
                {Object.keys(analytics.sectionStats).length > 0 ? (
                  <Bar data={sectionChartData} options={chartOptions} />
                ) : isInitialLoading ? (
                  <SkelChart />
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

            {/* Progress Over Time */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4 sm:p-6 hover:shadow-xl transition-all duration-300 hover:scale-[1.02] relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-400 via-emerald-500 to-teal-500"></div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-gradient-to-r from-green-400 to-emerald-500 rounded-full shadow-sm"></div>
                <h3 className="text-lg font-semibold text-gray-900">Quiz Progress</h3>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Quiz Progress Tracking:</div>
                      <ul className="space-y-1 text-xs">
                        <li>• <strong>Data Shown:</strong> Your last 10 completed quizzes</li>
                        <li>• <strong>Y-Axis:</strong> Quiz score percentage (0-100%)</li>
                        <li>• <strong>Trend Analysis:</strong> Shows improvement or decline over time</li>
                        <li>• <strong>Purpose:</strong> Track your overall learning progression</li>
                      </ul>
                    </div>
                  }
                />
              </div>
              <div className="h-64 relative">
                <div className="absolute inset-0 bg-gradient-to-t from-green-50/30 to-transparent pointer-events-none rounded-lg"></div>
                {analytics.recentQuizzes.length > 0 ? (
                  <Line data={progressChartData} options={lineChartOptions} />
                ) : isInitialLoading ? (
                  <SkelChart />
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

          {/* Domain and Question Type Occurrence Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Domain Distribution (Math) */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 hover:shadow-xl transition-all duration-300 hover:scale-[1.02] relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full shadow-sm"></div>
                <h3 className="text-lg font-semibold text-gray-900">Domain Distribution (Math)</h3>
              </div>
              <div className="h-64 relative">
                <div className="absolute inset-0 bg-gradient-to-t from-indigo-50/30 to-transparent pointer-events-none rounded-lg"></div>
                {Object.keys(domainStatsMath).length > 0 ? (
                  <Bar data={domainOccurrenceDataMath} options={occurrenceChartOptions} />
                ) : isInitialLoading ? (
                  <SkelChart />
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

            {/* Domain Distribution (Reading & Writing) */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 hover:shadow-xl transition-all duration-300 hover:scale-[1.02] relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full shadow-sm"></div>
                <h3 className="text-lg font-semibold text-gray-900">Domain Distribution (Reading & Writing)</h3>
              </div>
              <div className="h-64 relative">
                <div className="absolute inset-0 bg-gradient-to-t from-indigo-50/30 to-transparent pointer-events-none rounded-lg"></div>
                {Object.keys(domainStatsRW).length > 0 ? (
                  <Bar data={domainOccurrenceDataRW} options={occurrenceChartOptions} />
                ) : isInitialLoading ? (
                  <SkelChart />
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
          </div>

          {/* Question Type Distribution Lists */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Question Type Distribution (Math) */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 hover:shadow-xl transition-all duration-300 hover:scale-[1.02] relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500"></div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full shadow-sm"></div>
                <h3 className="text-lg font-semibold text-gray-900">Question Types (Math)</h3>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Math Question Type Distribution:</div>
                      <ul className="space-y-1 text-xs">
                        <li>• Shows count of questions for each math question type</li>
                        <li>• <strong>Total:</strong> All questions in your library</li>
                        <li>• <strong>Attempted:</strong> Questions you've answered in completed quizzes</li>
                        <li>• Helps identify which types you practice most/least</li>
                      </ul>
                    </div>
                  }
                />
              </div>
              <div className="space-y-2">
                {Object.keys(questionTypeStatsMath).length > 0 ? (
                  Object.entries(questionTypeStatsMath)
                    .filter(([, stats]) => stats.total >= 1)
                    .sort(([,a], [,b]) => b.total - a.total)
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
                          padding: '10px 12px',
                          background: 'var(--paper)',
                          border: '1px solid var(--line)',
                          transition: 'background 150ms ease, border-color 150ms ease',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            style={{
                              flex: '0 0 auto',
                              width: 22,
                              height: 22,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: 'var(--ink)',
                              color: 'var(--cream)',
                              fontFamily: 'var(--font-ui)',
                              fontSize: 11,
                              fontWeight: 600,
                              letterSpacing: '0.02em',
                            }}
                          >
                            {index + 1}
                          </span>
                          <p
                            className="truncate"
                            title={type}
                            style={{
                              margin: 0,
                              fontSize: 13,
                              color: 'var(--ink)',
                              fontWeight: 500,
                            }}
                          >
                            {type}
                          </p>
                        </div>
                        <span
                          style={{
                            flex: '0 0 auto',
                            fontFamily: 'var(--font-display)',
                            fontSize: 18,
                            fontWeight: 300,
                            color: 'var(--accent)',
                            letterSpacing: '-0.01em',
                          }}
                        >
                          {stats.total}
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

            {/* Question Type Distribution (Reading & Writing) */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 hover:shadow-xl transition-all duration-300 hover:scale-[1.02] relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-400 via-indigo-500 to-blue-500"></div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-gradient-to-r from-purple-400 to-indigo-500 rounded-full shadow-sm"></div>
                <h3 className="text-lg font-semibold text-gray-900">Question Types (Reading & Writing)</h3>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Reading & Writing Question Type Distribution:</div>
                      <ul className="space-y-1 text-xs">
                        <li>• Shows count of questions for each R&W question type</li>
                        <li>• <strong>Total:</strong> All questions in your library</li>
                        <li>• <strong>Attempted:</strong> Questions you've answered in completed quizzes</li>
                        <li>• Helps identify which types you practice most/least</li>
                      </ul>
                    </div>
                  }
                />
              </div>
              <div className="space-y-2">
                {Object.keys(questionTypeStatsRW).length > 0 ? (
                  Object.entries(questionTypeStatsRW)
                    .filter(([, stats]) => stats.total >= 1)
                    .sort(([,a], [,b]) => b.total - a.total)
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
                          padding: '10px 12px',
                          background: 'var(--paper)',
                          border: '1px solid var(--line)',
                          transition: 'background 150ms ease, border-color 150ms ease',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            style={{
                              flex: '0 0 auto',
                              width: 22,
                              height: 22,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: 'var(--ink)',
                              color: 'var(--cream)',
                              fontFamily: 'var(--font-ui)',
                              fontSize: 11,
                              fontWeight: 600,
                              letterSpacing: '0.02em',
                            }}
                          >
                            {index + 1}
                          </span>
                          <p
                            className="truncate"
                            title={type}
                            style={{
                              margin: 0,
                              fontSize: 13,
                              color: 'var(--ink)',
                              fontWeight: 500,
                            }}
                          >
                            {type}
                          </p>
                        </div>
                        <span
                          style={{
                            flex: '0 0 auto',
                            fontFamily: 'var(--font-display)',
                            fontSize: 18,
                            fontWeight: 300,
                            color: 'var(--accent)',
                            letterSpacing: '-0.01em',
                          }}
                        >
                          {stats.total}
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



          {/* Additional Modern Analytics */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            
            {/* Difficulty Analysis - Modern Design */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 hover:shadow-xl transition-all duration-300 hover:scale-[1.02] relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-400 via-pink-500 to-red-500"></div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full shadow-sm"></div>
                <h3 className="text-lg font-semibold text-gray-900">Difficulty Analysis</h3>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Question Difficulty Performance:</div>
                      <ul className="space-y-1 text-xs">
                        <li>• <strong>Easy:</strong> Basic concepts and straightforward problems</li>
                        <li>• <strong>Medium:</strong> Intermediate complexity requiring analysis</li>
                        <li>• <strong>Hard:</strong> Advanced problems requiring multiple steps</li>
                        <li>• <strong>Calculation:</strong> (Correct answers ÷ Total questions) × 100</li>
                      </ul>
                    </div>
                  }
                />
              </div>
              <div className="h-48 relative">
                <div className="absolute inset-0 bg-gradient-to-t from-purple-50/30 to-transparent pointer-events-none rounded-lg"></div>
                {Object.values(analytics.difficultyStats).some(stat => stat.total > 0) ? (
                  <Doughnut data={difficultyChartData} options={doughnutOptions} />
                ) : isInitialLoading ? (
                  <div
                    className="mx-auto"
                    style={{
                      width: 140,
                      height: 140,
                      borderRadius: 999,
                      border: '14px solid var(--paper-warm)',
                      background: 'var(--paper)',
                      marginTop: 12,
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
                  <div className="flex items-center justify-center h-full">
                    <EmptyState
                      icon={IconGauge}
                      title="No difficulty data yet"
                      hint="Complete quizzes to see accuracy by difficulty."
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Section Performance - Enhanced Design */}
            <div className="lg:col-span-2 bg-white rounded-xl shadow-lg border border-gray-200 p-6 hover:shadow-xl transition-all duration-300 hover:scale-[1.02] relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-400 via-blue-500 to-cyan-500"></div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-gradient-to-r from-indigo-500 to-blue-500 rounded-full shadow-sm"></div>
                <h3 className="text-lg font-semibold text-gray-900">Section Performance Detail</h3>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">SAT Section Performance:</div>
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
                    // Editorial palette colours for the bar itself — replaces
                    // the old Tailwind gradient that was getting stripped by
                    // the global repaint and rendering as an empty white bar.
                    const getBarColor = (s) => {
                      const key = (s || '').toLowerCase();
                      if (key === 'reading' || key === 'reading & writing' || key === 'writing') return '#3F5A2A';
                      if (key === 'math') return 'var(--ink)';
                      return 'var(--accent)';
                    };
                    return (
                      <div
                        key={section}
                        style={{
                          padding: 16,
                          background: 'var(--paper)',
                          border: '1px solid var(--line)',
                        }}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span
                            style={{
                              fontFamily: 'var(--font-ui)',
                              fontSize: 13,
                              fontWeight: 600,
                              color: 'var(--ink)',
                              letterSpacing: '0.01em',
                            }}
                          >
                            {section}
                          </span>
                          <span
                            style={{
                              fontFamily: 'var(--font-display)',
                              fontSize: 22,
                              fontWeight: 300,
                              color: 'var(--ink)',
                              letterSpacing: '-0.015em',
                            }}
                          >
                            {sectionAccuracy}
                            <span style={{ fontSize: 13, color: 'var(--muted)', marginLeft: 2 }}>%</span>
                          </span>
                        </div>
                        <div
                          style={{
                            position: 'relative',
                            width: '100%',
                            height: 8,
                            background: 'var(--paper-warm)',
                            border: '1px solid var(--line)',
                            overflow: 'hidden',
                            marginBottom: 8,
                          }}
                        >
                          <div
                            style={{
                              width: `${sectionAccuracy}%`,
                              height: '100%',
                              background: getBarColor(section),
                              transition: 'width 900ms cubic-bezier(0.22, 1, 0.36, 1)',
                            }}
                          />
                        </div>
                        <div
                          className="flex justify-between"
                          style={{ color: 'var(--muted)', fontSize: 11.5, letterSpacing: '0.02em' }}
                        >
                          <span>{stats.correct} correct</span>
                          <span>{stats.attempted} attempted</span>
                        </div>
                      </div>
                    );
                  })
                ) : isInitialLoading ? (
                  <SkelBars rows={3} />
                ) : (
                  <EmptyState
                    icon={IconBook}
                    title="No section data yet"
                    hint="Complete quizzes to see your section accuracy."
                  />
                )}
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

          {/* New Advanced Analytics Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
            
            {/* Recent Quiz Activity */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4 sm:p-6 hover:shadow-xl transition-all duration-300 hover:scale-[1.02] relative overflow-hidden flex flex-col">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-400 via-blue-500 to-purple-600"></div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-gradient-to-r from-green-400 to-blue-500 rounded-full shadow-sm"></div>
                <h3 className="text-lg font-semibold text-gray-900">Recent Quiz Activity</h3>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Quiz Activity Overview:</div>
                      <ul className="space-y-1 text-xs">
                        <li>• <strong>Last 7 Quizzes:</strong> Your recent quiz scores</li>
                        <li>• <strong>Trend:</strong> Shows improvement or decline</li>
                        <li>• <strong>Goal:</strong> Aim for consistent high scores</li>
                      </ul>
                    </div>
                  }
                />
              </div>
              <div className="space-y-4 flex-1 flex flex-col">
                {analytics.recentQuizzes.length > 0 ? (
                  (() => {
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
                            {analytics.recentQuizzes.slice(start, start + 7).map((quiz, i) => {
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
                                      height: '2.5rem',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      background: c.bg,
                                      color: c.fg,
                                      border: '1px solid transparent',
                                      fontFamily: 'var(--font-display)',
                                      fontWeight: 400,
                                      fontSize: 14,
                                      letterSpacing: '-0.01em',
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
                                  7 - Math.min(Math.max(0, analytics.recentQuizzes.length - start), 7),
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

            {/* Performance Metrics */}
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-4 sm:p-6 hover:shadow-xl transition-all duration-300 hover:scale-[1.02] relative overflow-hidden flex flex-col">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-rose-400 via-pink-500 to-purple-600"></div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-gradient-to-r from-rose-400 to-pink-500 rounded-full shadow-sm"></div>
                <h3 className="text-lg font-semibold text-gray-900">Key Metrics</h3>
                <InfoTooltip
                  content={
                    <div>
                      <div className="font-semibold mb-2">Performance Metrics:</div>
                      <ul className="space-y-1 text-xs">
                        <li>• <strong>Score Trend:</strong> Recent vs overall average</li>
                        <li>• <strong>Study Time:</strong> Total minutes practiced</li>
                        <li>• <strong>Question Coverage:</strong> % of questions attempted</li>
                        <li>• <strong>Domain Coverage:</strong> Number of domains practiced</li>
                      </ul>
                    </div>
                  }
                />
              </div>
              {isInitialLoading && analytics.totalQuizzes === 0 && analytics.totalQuestions === 0 ? (
                <SkelMetricTiles />
              ) : (
                (() => {
                  // Single canonical "editorial metric tile" so all four icons
                  // have the same ink square, same size, same cream border —
                  // fixing the inconsistency where the Domains tile used to
                  // read as transparent.
                  const metricTile = (iconPath, value, label) => (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        padding: '18px 14px',
                        background: 'var(--paper)',
                        border: '1px solid var(--line)',
                      }}
                    >
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'var(--ink)',
                          color: 'var(--cream)',
                          marginBottom: 12,
                        }}
                      >
                        <svg
                          width="20"
                          height="20"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.6}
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

                  const questionsTried = analytics.totalQuestions > 0
                    ? Math.round((analytics.answeredQuestions / analytics.totalQuestions) * 100)
                    : 0;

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
                        `${analytics.totalStudyTime}m`,
                        'Study Time',
                      )}
                      {metricTile(
                        <path d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />,
                        `${questionsTried}%`,
                        'Questions Tried',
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
  );
};

export default AnalyticsPage; 