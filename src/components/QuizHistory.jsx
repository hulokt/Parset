import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useQuestionAnswers } from '../hooks/useUserData';
import { useQuizManager, QUIZ_STATUS } from './QuizManager';
import { useAuth } from '../contexts/AuthContext';
import { useUndo } from '../contexts/UndoContext';
import { useDarkMode } from '../contexts/DarkModeContext';
import { awardPoints, handleQuizEdit } from '../lib/userPoints';
import PointsAnimation from './PointsAnimation';
import { useLocation } from 'react-router-dom';
import ImageModal from './ImageModal';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import { getQuestionTypeOptionsByDomain, SAT_SECTIONS } from '../data';
import NewtonsCradle from './ui/NewtonsCradle';

// Import sound files
import quizFinishedSound from '../assets/quizFinishedSound.wav';
import deletedQuestionOrQuizSound from '../assets/deltedQuestionOrQuiz.wav';
import addedOrEditedNewQuestionSound from '../assets/addedOrEditedNewQuestion.wav';

const QuizHistory = ({ onBack, onResumeQuiz }) => {
  const { isDarkMode } = useDarkMode();
  const { soundEnabled } = useSoundSettings();
  // Initial props and state
  const [editingQuiz, setEditingQuiz] = useState(null);
  const [editingAnswers, setEditingAnswers] = useState({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState(0);
  const [currentView, setCurrentView] = useState('list');
  const [pointsAnimation, setPointsAnimation] = useState({ show: false, points: 0, action: '' });
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [expandedExplanations, setExpandedExplanations] = useState(new Set());
  const [overviewRevealed, setOverviewRevealed] = useState(false);
  const [isDeletingQuiz, setIsDeletingQuiz] = useState(false);
  const [isDeletingAllQuizzes, setIsDeletingAllQuizzes] = useState(false);
  const [isResettingNumbers, setIsResettingNumbers] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationAudio, setCelebrationAudio] = useState(null);
  const [deleteAudio, setDeleteAudio] = useState(null);
  const [audioLoaded, setAudioLoaded] = useState(false);
  const [saveAudio, setSaveAudio] = useState(null);
  const [imageModal, setImageModal] = useState({ isOpen: false, imageSrc: '', imageAlt: '' });

  // Filter state
  const [filters, setFilters] = useState({
    status: 'all', // all, flagged, incorrect, correct
    domain: 'all',
    questionType: 'all',
    score: 'all', // all, high (80+), medium (60-79), low (0-59)
    dateRange: 'all' // all, today, week, month
  });
  const [showFilters, setShowFilters] = useState(false);

  // Quiz edit filter state
  const [quizFilters, setQuizFilters] = useState({
    status: 'all', // all, correct, incorrect, flagged
    domain: 'all',
    questionType: 'all',
    difficulty: 'all'
  });
  const [showQuizFilters, setShowQuizFilters] = useState(false);

  const celebrationCheckedRef = useRef(false);
  const celebrationSessionRef = useRef(null);

  const handleCopyId = (questionId, event) => {
    event.stopPropagation();
    navigator.clipboard.writeText(questionId).then(() => {
      // Show a brief notification
      const notification = document.createElement('div');
      notification.textContent = 'ID copied to clipboard!';
      notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #10b981;
        color: white;
        padding: 8px 16px;
        border-radius: 8px;
        font-size: 14px;
        z-index: 9999;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      `;
      document.body.appendChild(notification);
      setTimeout(() => {
        document.body.removeChild(notification);
      }, 2000);
    }).catch(err => {
      console.error('Failed to copy ID:', err);
    });
  };

  // Get location to check for celebration state
  const location = useLocation();

  // Initialize celebration audio
  useEffect(() => {
    const audio = new Audio(quizFinishedSound);
    audio.volume = 0.5;
    
    // Wait for audio to be loaded before setting it
    audio.addEventListener('canplaythrough', () => {
      setCelebrationAudio(audio);
      setAudioLoaded(true);
    });
    
    // Load the audio
    audio.load();
    
    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, []);

  // Initialize delete audio
  useEffect(() => {
    const audio = new Audio(deletedQuestionOrQuizSound);
    audio.volume = 0.4;
    setDeleteAudio(audio);
    
    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, []);

  // Initialize save audio
  useEffect(() => {
    const audio = new Audio(addedOrEditedNewQuestionSound);
    audio.volume = 0.4;
    setSaveAudio(audio);
    
    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, []);

  // Check for celebration state from navigation - BULLETPROOF single trigger
  useEffect(() => {
    if (location.state?.showCelebration && audioLoaded && celebrationAudio) {
      const celebrationId = location.state.celebrationId || `celebration-${Date.now()}`;
      
      // Only proceed if this is a NEW celebration session
      if (celebrationSessionRef.current !== celebrationId) {
        celebrationSessionRef.current = celebrationId;
        
        const hasShownThisCelebration = sessionStorage.getItem(`satlog-celebration-${celebrationId}`);
        
        if (!hasShownThisCelebration) {
          // Mark this specific celebration as shown
          sessionStorage.setItem(`satlog-celebration-${celebrationId}`, 'true');
          
          // Start celebration ONCE
          setShowCelebration(true);
          
          // Create a fresh audio instance for this celebration
          if (soundEnabled) {
            const freshAudio = new Audio(quizFinishedSound);
            freshAudio.volume = 0.5;
            freshAudio.play().catch(error => {
              // Audio play failed
            });
          }
        }
      }
      
      // Always clear the navigation state to prevent repeated triggers
      window.history.replaceState({}, document.title);
    }
  }, [location.state, celebrationAudio, audioLoaded]);

  // Use new QuizManager
  const { 
    quizManager, 
    allQuizzes, 
    allQuizzesLoading,
    inProgressQuizzes: inProgressQuizzesRaw,
    completedQuizzes: completedQuizzesRaw
  } = useQuizManager();
  
  // Local state for immediate UI updates
  const [localInProgressQuizzes, setLocalInProgressQuizzes] = useState([]);
  const [localCompletedQuizzes, setLocalCompletedQuizzes] = useState([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  
  // Memoize particle effect to avoid recreating on every render
  const particleEffect = useMemo(() => 
    [...Array(15)].map((_, i) => {
      const left = Math.random() * 100;
      const top = Math.random() * 100;
      const delay = Math.random() * 3;
      const duration = 2 + Math.random() * 2;
      const size = Math.random() * 3 + 1;
      
      return {
        id: i,
        left: `${left}%`,
        top: `${top}%`,
        size: `${size}px`,
        delay: `${delay}s`,
        duration: `${duration}s`
      };
    }), [isDarkMode]
  );
  
  const { 
    data: questionAnswers, 
    upsertData: upsertQuestionAnswers 
  } = useQuestionAnswers();

  // Get user for points
  const { user } = useAuth();

  // Award points and show animation
  const awardPointsAndAnimate = async (actionType, additionalData = {}) => {
    if (!user?.id) return;
    
    try {
      const result = await awardPoints(user.id, actionType, additionalData);
      if (result.success && result.pointsAwarded !== 0) {

        setPointsAnimation({
          show: true,
          points: result.pointsAwarded,
          action: actionType
        });
      }
    } catch (error) {
      // Error awarding points
    }
  };

  // Handle points animation completion
  const handlePointsAnimationComplete = () => {
    setPointsAnimation({ show: false, points: 0, action: '' });
  };

  // Image modal handlers
  const handleImageClick = (imageSrc, imageAlt) => {
    setImageModal({ isOpen: true, imageSrc, imageAlt });
  };

  const handleCloseImageModal = () => {
    setImageModal({ isOpen: false, imageSrc: '', imageAlt: '' });
  };

  // Handle celebration completion
  const handleCelebrationComplete = () => {
    setShowCelebration(false);
    // Clean up celebration session
    celebrationSessionRef.current = null;
  };

  // Celebration Animation Component
  const CelebrationAnimation = () => {
    const [confetti, setConfetti] = useState([]);
    const animationStartedRef = useRef(false);
    const confettiIntervalRef = useRef(null);
    const hideTimeoutRef = useRef(null);
    const celebrationIdRef = useRef(null);

    useEffect(() => {
      if (showCelebration) {
        // Only start if not already running
        if (!animationStartedRef.current) {
          animationStartedRef.current = true;
          
          // Create confetti particles with better physics
          const confettiParticles = Array.from({ length: 80 }, (_, i) => ({
            id: i,
            x: Math.random() * window.innerWidth,
            y: -20,
            vx: (Math.random() - 0.5) * 6,
            vy: Math.random() * 2 + 1,
            color: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'][Math.floor(Math.random() * 10)],
            size: Math.random() * 8 + 4,
            rotation: Math.random() * 360,
            rotationSpeed: (Math.random() - 0.5) * 8,
            gravity: 0.08,
            wind: (Math.random() - 0.5) * 0.02
          }));

          setConfetti(confettiParticles);

          // Animate confetti with smoother physics
          const animateConfetti = () => {
            setConfetti(prev => prev.map(particle => ({
              ...particle,
              x: particle.x + particle.vx,
              y: particle.y + particle.vy,
              vy: particle.vy + particle.gravity,
              vx: particle.vx + particle.wind,
              rotation: particle.rotation + particle.rotationSpeed
            })).filter(particle => particle.y < window.innerHeight + 100));
          };

          // Much faster animation interval for smoother movement
          confettiIntervalRef.current = setInterval(animateConfetti, 16); // ~60fps

          // Auto-hide celebration after 4 seconds
          hideTimeoutRef.current = setTimeout(() => {
            handleCelebrationComplete();
          }, 4000);
        } else {
          // Celebration animation already running - skipping restart
        }
      } else {
        // Clean up when celebration ends
        if (animationStartedRef.current) {
          animationStartedRef.current = false;
          
          // Clear intervals and timeouts
          if (confettiIntervalRef.current) {
            clearInterval(confettiIntervalRef.current);
            confettiIntervalRef.current = null;
          }
          if (hideTimeoutRef.current) {
            clearTimeout(hideTimeoutRef.current);
            hideTimeoutRef.current = null;
          }
          
          setConfetti([]);
        }
      }

      // Cleanup on unmount
      return () => {
        if (confettiIntervalRef.current) {
          clearInterval(confettiIntervalRef.current);
        }
        if (hideTimeoutRef.current) {
          clearTimeout(hideTimeoutRef.current);
        }
      };
    }, [showCelebration]);

    // Debug re-renders
    useEffect(() => {
      if (showCelebration) {
        // CelebrationAnimation re-rendered while celebration active
      }
    });

    return (
      <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
        {/* Confetti */}
        {confetti.map(particle => (
          <div
            key={particle.id}
            className="absolute rounded-full"
            style={{
              left: `${particle.x}px`,
              top: `${particle.y}px`,
              backgroundColor: particle.color,
              width: `${particle.size}px`,
              height: `${particle.size}px`,
              transform: `rotate(${particle.rotation}deg)`,
              opacity: 0.9,
              willChange: 'transform, left, top'
            }}
          />
        ))}
      </div>
    );
  };

  // Defensive: always use arrays
  useEffect(() => {
    if (!Array.isArray(inProgressQuizzesRaw) || !Array.isArray(completedQuizzesRaw)) {
      // One of the quiz arrays is not an array
    }
  }, [inProgressQuizzesRaw, completedQuizzesRaw]);

  // Sync local state with QuizManager state
  useEffect(() => {
    setLocalInProgressQuizzes(Array.isArray(inProgressQuizzesRaw) ? inProgressQuizzesRaw : []);
    setLocalCompletedQuizzes(Array.isArray(completedQuizzesRaw) ? completedQuizzesRaw : []);
  }, [inProgressQuizzesRaw, completedQuizzesRaw]);

  // Avoid forcing a refresh on mount to prevent extra RPC calls/flicker when backend is slow

  // Handle initial loading state
  useEffect(() => {
    if (!allQuizzesLoading && (Array.isArray(inProgressQuizzesRaw) || Array.isArray(completedQuizzesRaw))) {
      setIsInitialLoading(false);
    }
  }, [allQuizzesLoading, inProgressQuizzesRaw, completedQuizzesRaw]);

  // Quiz view: delay bar reveal by 1s for a clean entrance
  useEffect(() => {
    if (!editingQuiz?.id) {
      setOverviewRevealed(false);
      return;
    }
    setOverviewRevealed(false);
    const t = setTimeout(() => setOverviewRevealed(true), 50);
    return () => clearTimeout(t);
  }, [editingQuiz?.id]);

  // Debug: Track all component re-renders
  const renderCountRef = useRef(0);
  renderCountRef.current++;
  
  useEffect(() => {
    // QuizHistory render tracking removed
  });

  // De-duplicate quizzes by ID to prevent duplicates from transient data issues
  const dedupeById = (items) => {
    const seen = new Set();
    const result = [];
    for (const item of Array.isArray(items) ? items : []) {
      const key = String(item?.id);
      if (!seen.has(key)) {
        seen.add(key);
        result.push(item);
      }
    }
    return result;
  };

  const inProgressQuizzes = dedupeById(localInProgressQuizzes);
  const completedQuizzes = dedupeById(localCompletedQuizzes);

  // One-time background cleanup: if duplicates exist in the unified array, persist a deduped version
  useEffect(() => {
    try {
      if (quizManager && Array.isArray(allQuizzes)) {
        const dedupedAll = dedupeById(allQuizzes);
        if (dedupedAll.length !== allQuizzes.length) {
          // Fire-and-forget; don't block UI
          quizManager.updateQuizzes(dedupedAll).catch(() => {});
        }
      }
    } catch {}
  }, [quizManager, allQuizzes]);

  // Ensure both arrays are properly formatted
  const inProgressQuizzesArray = inProgressQuizzes;
  const quizHistoryArray = completedQuizzes;

  // Combine both completed and in-progress quizzes (for legacy code, not used in rendering)
  const allQuizData = [
    ...quizHistoryArray,
    ...inProgressQuizzesArray.map(quiz => ({ ...quiz, isInProgress: true }))
  ];

  const handleEditQuiz = (quiz) => {
    // Only allow editing completed quizzes, not in-progress ones
    if (quiz.isInProgress) {
      alert('Cannot edit in-progress quizzes. Please complete the quiz first.');
      return;
    }
    
    // Initialize editing answers with current user answers converted to letters
    const initialEditingAnswers = {};
    quiz.questions.forEach(question => {
      if (question.userAnswer) {
        // Convert user answer to letter format if it's text
        let userAnswerLetter = question.userAnswer;
        
        // If the user answer is not already a letter, find the corresponding letter
        if (!['A', 'B', 'C', 'D'].includes(question.userAnswer)) {
          const choices = question.answerChoices || {};
          for (const [letter, text] of Object.entries(choices)) {
            if (text === question.userAnswer) {
              userAnswerLetter = letter;
              break;
            }
          }
          
          // Fallback: check options array
          if (!['A', 'B', 'C', 'D'].includes(userAnswerLetter) && question.options) {
            const answerIndex = question.options.findIndex(option => option === question.userAnswer);
            if (answerIndex !== -1) {
              userAnswerLetter = ['A', 'B', 'C', 'D'][answerIndex];
            }
          }
        }
        
        initialEditingAnswers[question.id] = userAnswerLetter;
      }
    });
    
    setEditingQuiz(quiz);
    setEditingAnswers(initialEditingAnswers);
    setSelectedQuestionIndex(0);
    setExpandedExplanations(new Set());
  };



  const handleDeleteQuiz = (quiz) => {
    setShowDeleteConfirm(quiz);
  };

  const { addUndoAction } = useUndo();

  const confirmDeleteQuiz = async () => {
    if (!showDeleteConfirm) return;
    
    const quizToDelete = showDeleteConfirm;
    
    // Immediately hide modal and remove quiz from UI for instant feedback
    setShowDeleteConfirm(null);
    setIsDeletingQuiz(false);
    
    // Store the original state for potential undo
    const originalInProgress = localInProgressQuizzes;
    const originalCompleted = localCompletedQuizzes;
    
    // Immediately remove the quiz from local state for instant visual feedback
    setLocalInProgressQuizzes(prev => prev.filter(q => q.id !== quizToDelete.id));
    setLocalCompletedQuizzes(prev => prev.filter(q => q.id !== quizToDelete.id));
    
    // Play delete sound immediately
    if (deleteAudio && soundEnabled) {
      deleteAudio.currentTime = 0;
      deleteAudio.play().catch(error => {
        // Delete audio play failed
      });
    }
    
    // Immediately delete from database for persistence
    try {
      await quizManager.deleteQuiz(quizToDelete.id);
      
      // Only update question answers if there are actually answers to remove
      if (questionAnswers && quizToDelete.questions && Object.keys(questionAnswers).length > 0) {
        const updatedAnswers = { ...questionAnswers };
        let hasChanges = false;
        
        // Only process questions that actually have answers in the database
        quizToDelete.questions.forEach(question => {
          if (updatedAnswers[question.id] && updatedAnswers[question.id].length > 0) {
            const originalLength = updatedAnswers[question.id].length;
            updatedAnswers[question.id] = updatedAnswers[question.id].filter(
              answer => answer.quizId !== quizToDelete.id
            );
            if (updatedAnswers[question.id].length !== originalLength) {
              hasChanges = true;
            }
            // Remove empty arrays
            if (updatedAnswers[question.id].length === 0) {
              delete updatedAnswers[question.id];
            }
          }
        });
        
        // Only call upsertQuestionAnswers if there were actual changes
        if (hasChanges) {
          // Fire and forget - don't wait for this operation
          upsertQuestionAnswers(updatedAnswers).catch(error => {
            // Failed to update question answers
          });
        }
      }
    } catch (error) {
    
      // If database deletion fails, restore the UI
      setLocalInProgressQuizzes(originalInProgress);
      setLocalCompletedQuizzes(originalCompleted);
      alert('Failed to delete quiz. Please try again.');
      return;
    }
    
    // Add to undo stack
    addUndoAction({
      id: `quiz-${quizToDelete.id}-${Date.now()}`,
      type: 'quiz',
      data: {
        quiz: quizToDelete,
        originalInProgress,
        originalCompleted,
        questionAnswers: questionAnswers
      },
      onUndo: async (data) => {
        // Restore the quiz to the UI and database
        setLocalInProgressQuizzes(data.originalInProgress);
        setLocalCompletedQuizzes(data.originalCompleted);
        
        // Re-add the quiz to the database
        try {
          await quizManager.addQuiz(data.quiz);
        } catch (error) {
         
        }
      },
      onConfirm: () => {
        // The deletion is already done, just confirm it
      }
    });
  };

  const cancelDeleteQuiz = () => {
    setShowDeleteConfirm(null);
  };

  const handleResetNumbering = () => {
    setShowResetConfirm(true);
  };

  const handleDeleteAllQuizzes = () => {
    setShowDeleteAllConfirm(true);
  };

  const confirmDeleteAllQuizzes = async () => {
    setIsDeletingAllQuizzes(true);
    try {
      if (!quizManager) return;

      // Play delete sound
      if (deleteAudio && soundEnabled) {
        deleteAudio.currentTime = 0;
        deleteAudio.play().catch(error => {
          // Delete audio play failed
        });
      }

      await quizManager.deleteAllQuizzes();

      // Clear question answers mapping if desired
      if (questionAnswers) {
        await upsertQuestionAnswers({});
      }

      setShowDeleteAllConfirm(false);
    } catch (err) {
      alert('Failed to delete all quizzes. Please try again.');
    } finally {
      setIsDeletingAllQuizzes(false);
    }
  };

  const cancelDeleteAllQuizzes = () => setShowDeleteAllConfirm(false);

  const confirmResetNumbers = async () => {
    setIsResettingNumbers(true);
    try {
      if (!quizManager) return;

      // Reset the numbering system by clearing all quizzes
      await quizManager.deleteAllQuizzes();

      setShowResetConfirm(false);
    } catch (err) {
      alert('Failed to reset quiz numbers. Please try again.');
    } finally {
      setIsResettingNumbers(false);
    }
  };

  const cancelResetNumbers = () => setShowResetConfirm(false);

  // Helper function to clean answer choices that start with letter prefixes
  const cleanAnswerChoice = (choice) => {
    if (!choice || typeof choice !== 'string') return choice;
    
    // Remove common letter prefixes like "A)", "b)", "c)", "d)" from the beginning of choices
    const cleaned = choice.replace(/^[A-Da-d]\)\s*/, '');
    return cleaned;
  };

  // Helper function to get specific tips for question types
  const getTipsForQuestionType = (questionType) => {
    const type = questionType.toLowerCase();
    
    if (type.includes('multiple choice') || type.includes('mcq')) {
      return ['Read all options before selecting', 'Eliminate obviously wrong answers', 'Look for keywords in the question'];
    } else if (type.includes('true/false') || type.includes('boolean')) {
      return ['Look for absolute words like "always" or "never"', 'Consider exceptions to statements', 'Read the entire statement carefully'];
    } else if (type.includes('fill in the blank') || type.includes('completion')) {
      return ['Pay attention to grammar and context', 'Look for clues in surrounding text', 'Consider the logical flow'];
    } else if (type.includes('matching')) {
      return ['Start with items you know for sure', 'Cross out used matches', 'Look for patterns or relationships'];
    } else if (type.includes('short answer') || type.includes('essay')) {
      return ['Plan your response before writing', 'Include key terms and concepts', 'Support your answer with evidence'];
    } else if (type.includes('problem solving') || type.includes('calculation')) {
      return ['Show your work step by step', 'Check your calculations', 'Verify your answer makes sense'];
    } else if (type.includes('reading comprehension') || type.includes('passage')) {
      return ['Read the passage first, then the questions', 'Look for evidence in the text', 'Don\'t rely on outside knowledge'];
    } else if (type.includes('vocabulary') || type.includes('word meaning')) {
      return ['Use context clues from surrounding text', 'Look for word roots and prefixes', 'Consider the tone of the passage'];
    } else if (type.includes('grammar') || type.includes('syntax')) {
      return ['Read the sentence aloud', 'Check subject-verb agreement', 'Look for parallel structure'];
    } else if (type.includes('data interpretation') || type.includes('graph') || type.includes('chart')) {
      return ['Read the title and labels carefully', 'Look for trends and patterns', 'Check the scale and units'];
    } else {
      return ['Read the question carefully', 'Look for key words and phrases', 'Eliminate obviously wrong answers', 'Double-check your work'];
    }
  };

  // Helper function to get a random DSAT tip for a question type
  const getDSATTip = (questionType) => {
    const type = questionType.toLowerCase();
    
    // Map question types to DSAT categories
    let dsatCategory = '';
    if (type.includes('central ideas') || type.includes('main idea') || type.includes('details')) {
      dsatCategory = 'Central Ideas and Details';
    } else if (type.includes('inference') || type.includes('infer')) {
      dsatCategory = 'Inferences';
    } else if (type.includes('evidence') || type.includes('command')) {
      dsatCategory = 'Command of Evidence';
    } else if (type.includes('vocabulary') || type.includes('word') || type.includes('context')) {
      dsatCategory = 'Words in Context';
    } else if (type.includes('structure') || type.includes('purpose') || type.includes('text structure')) {
      dsatCategory = 'Text Structure and Purpose';
    } else if (type.includes('cross') || type.includes('connection') || type.includes('compare')) {
      dsatCategory = 'Cross-Text Connections';
    } else if (type.includes('rhetorical') || type.includes('synthesis')) {
      dsatCategory = 'Rhetorical Synthesis';
    } else if (type.includes('transition')) {
      dsatCategory = 'Transitions';
    } else if (type.includes('boundary') || type.includes('punctuation')) {
      dsatCategory = 'Boundaries';
    } else if (type.includes('form') || type.includes('sense')) {
      dsatCategory = 'Form, Structure, and Sense';
    } else {
      dsatCategory = 'Central Ideas and Details'; // Default
    }
    
    // Return a random tip number (1-15) for the category
    const tipNumber = Math.floor(Math.random() * 15) + 1;
    return `${dsatCategory} Tip ${tipNumber}`;
  };

  // Helper function to get the actual DSAT tip content
  const getDSATTipContent = (questionType) => {
    const type = questionType.toLowerCase();
    
    // Map question types to DSAT categories and return actual tip content
    if (type.includes('central ideas') || type.includes('main idea') || type.includes('details')) {
      return "If your accuracy is under 80% on Central Ideas and Details, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Central Ideas and Details questions.";
    } else if (type.includes('inference') || type.includes('infer')) {
      return "If your accuracy is under 80% on Inferences, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Inferences questions.";
    } else if (type.includes('evidence') || type.includes('command')) {
      return "If your accuracy is under 80% on Command of Evidence, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Command of Evidence questions.";
    } else if (type.includes('vocabulary') || type.includes('word') || type.includes('context')) {
      return "If your accuracy is under 80% on Words in Context, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Words in Context questions.";
    } else if (type.includes('structure') || type.includes('purpose') || type.includes('text structure')) {
      return "If your accuracy is under 80% on Text Structure and Purpose, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Text Structure and Purpose questions.";
    } else if (type.includes('cross') || type.includes('connection') || type.includes('compare')) {
      return "If your accuracy is under 80% on Cross-Text Connections, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Cross-Text Connections questions.";
    } else if (type.includes('rhetorical') || type.includes('synthesis')) {
      return "If your accuracy is under 80% on Rhetorical Synthesis, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Rhetorical Synthesis questions.";
    } else if (type.includes('transition')) {
      return "If your accuracy is under 80% on Transitions, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Transitions questions.";
    } else if (type.includes('boundary') || type.includes('punctuation')) {
      return "If your accuracy is under 80% on Boundaries, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Boundaries questions.";
    } else if (type.includes('form') || type.includes('sense')) {
      return "If your accuracy is under 80% on Form, Structure, and Sense, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Form, Structure, and Sense questions.";
    } else {
      return "If your accuracy is under 80% on Central Ideas and Details, it usually means you are missing an important skill in reading or answering. Think about what the question is really asking. Slow down and break the passage into small parts. Underline or note key words that match the question type. Always check if your answer choice is too narrow, too broad, or not directly supported by the passage. A helpful trick is to make a quick prediction before looking at the choices. This way, you won't get tricked by answers that sound right but don't fully match. With steady practice and focus on the main idea, you will improve your accuracy in Central Ideas and Details questions.";
    }
  };

  // Helper function to get the correct answer letter for a question
  const getCorrectAnswerLetter = (question) => {
    if (!question.answerChoices && !question.options) {
      return null;
    }
    
    const choices = question.answerChoices || {};
    const options = question.options || [];
    
    // Check if correctAnswer is already a letter (A, B, C, D)
    if (['A', 'B', 'C', 'D'].includes(question.correctAnswer)) {
      return question.correctAnswer;
    }
    
    // Find which letter corresponds to the correct answer text
    for (const [letter, text] of Object.entries(choices)) {
      if (text === question.correctAnswer) {
        return letter;
      }
    }
    
    // Fallback: check options array
    const correctIndex = options.findIndex(option => option === question.correctAnswer);
    if (correctIndex !== -1) {
      const letter = ['A', 'B', 'C', 'D'][correctIndex];
      return letter;
    }
    
    return null;
  };

  const handleAnswerChange = (questionId, newAnswer) => {
    setEditingAnswers(prev => {
      const updated = {
        ...prev,
        [questionId]: newAnswer
      };
      
      return updated;
    });
  };

  const handleSaveChanges = async () => {
    if (!editingQuiz || !editingQuiz.questions) {
      return;
    }

    setIsSaving(true);

    try {
      // Build updated questions with current answers
      const updatedQuestions = editingQuiz.questions.map((question, index) => {
        // Get current answer, converting from text to letter format if needed
        let currentAnswer = editingAnswers.hasOwnProperty(question.id) 
          ? editingAnswers[question.id] 
          : question.userAnswer;
        
        // Ensure the current answer is in letter format
        if (currentAnswer && !['A', 'B', 'C', 'D'].includes(currentAnswer)) {
          const choices = question.answerChoices || {};
          for (const [letter, text] of Object.entries(choices)) {
            if (text === currentAnswer) {
              currentAnswer = letter;
              break;
            }
          }
          
          // Fallback: check options array
          if (!['A', 'B', 'C', 'D'].includes(currentAnswer) && question.options) {
            const answerIndex = question.options.findIndex(option => option === currentAnswer);
            if (answerIndex !== -1) {
              currentAnswer = ['A', 'B', 'C', 'D'][answerIndex];
            }
          }
        }
        
        const correctLetter = getCorrectAnswerLetter(question);
        
        return {
          ...question,
          userAnswer: currentAnswer,
          isCorrect: currentAnswer === correctLetter
        };
      });

      // Calculate new statistics
      const correctCount = updatedQuestions.filter(q => q.isCorrect).length;
      const totalQuestions = updatedQuestions.length;
      const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

      // Create updated quiz
      const updatedQuiz = {
        ...editingQuiz,
        questions: updatedQuestions,
        score: score,
        correctAnswers: correctCount,
        totalQuestions: totalQuestions,
        lastModified: new Date().toISOString()
      };

      // Check if answers were actually changed before making database calls
      const originalAnswers = editingQuiz.questions.reduce((acc, q) => {
        acc[q.id] = q.userAnswer;
        return acc;
      }, {});
      
      const hasChanges = Object.keys(editingAnswers).some(key => 
        editingAnswers[key] !== originalAnswers[key]
      );

      // Use QuizManager to update the quiz (this is the main save operation)
      await quizManager.updateQuiz(editingQuiz.id, updatedQuiz);
      
      // Play save sound immediately after successful save
      if (saveAudio && soundEnabled) {
        saveAudio.currentTime = 0;
        saveAudio.play().catch(error => {
          // Save audio play failed
        });
      }
      
      // Only do additional operations if there were actual changes (non-blocking)
      if (hasChanges) {
        // Increment the local edit counter
        handleQuizEdit();
        
        // Run points animation non-blocking (don't await it)
        awardPointsAndAnimate('EDIT_ANSWER').catch(error => {
          // Points animation failed
        });
        
        // Update question answers for analytics (non-blocking)
        const currentAnswers = questionAnswers || {};
        const updatedAnswers = { ...currentAnswers };
        
        updatedQuestions.forEach(question => {
          if (question.userAnswer) {
            if (!updatedAnswers[question.id]) {
              updatedAnswers[question.id] = [];
            }
            
            // Remove existing answer for this quiz
            updatedAnswers[question.id] = updatedAnswers[question.id].filter(
              answer => answer.quizId !== editingQuiz.id
            );
            
            // Add new answer
            updatedAnswers[question.id].push({
              quizId: editingQuiz.id,
              answer: question.userAnswer,
              isCorrect: question.isCorrect,
              date: editingQuiz.date || new Date().toISOString()
            });
          }
        });
        
        // Run analytics update non-blocking
        upsertQuestionAnswers(updatedAnswers).catch(error => {
        });
      }
      
      // Exit edit mode and show updated quiz immediately
      setEditingQuiz(null);
      setEditingAnswers({});
      
    } catch (error) {
      alert('Error saving changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setEditingQuiz(null);
    setEditingAnswers({});
    setSelectedQuestionIndex(0);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatTime = (seconds) => {
    if (!seconds && seconds !== 0) return 'N/A';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  };

  // Get quiz display number - fix the "a" issue
  const getQuizDisplayNumber = (quiz) => {
    if (quiz.quizNumber && typeof quiz.quizNumber === 'number') {
      return quiz.quizNumber;
    }
    
    // Fallback: use index + 1 if quiz number is missing or invalid
    const allQuizzesSorted = [...allQuizData].sort((a, b) => new Date(a.date || a.lastUpdated) - new Date(b.date || b.lastUpdated));
    const index = allQuizzesSorted.findIndex(q => q.id === quiz.id);
    return index >= 0 ? index + 1 : 1;
  };

  // Separate in-progress and completed quizzes, sort by latest first
  const inProgressQuizzesSorted = inProgressQuizzes
    .sort((a, b) => new Date(b.lastUpdated || b.date) - new Date(a.lastUpdated || a.date));

  // Sort completed quizzes by latest first
  const completedQuizzesSorted = completedQuizzes
    .sort((a, b) => new Date(b.date || b.lastUpdated) - new Date(a.date || a.lastUpdated));

  // Group quizzes by date
  const groupQuizzesByDate = (quizzes) => {
    const groups = {};
    
    quizzes.forEach(quiz => {
      const date = new Date(quiz.date || quiz.lastUpdated);
      const dateKey = date.toDateString(); // This gives us "Mon Dec 25 2023" format
      const today = new Date().toDateString();
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toDateString();
      
      let displayDate;
      if (dateKey === today) {
        displayDate = 'Today';
      } else if (dateKey === yesterday) {
        displayDate = 'Yesterday';
      } else {
        displayDate = date.toLocaleDateString('en-US', { 
          weekday: 'long', 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        });
      }
      
      if (!groups[displayDate]) {
        groups[displayDate] = [];
      }
      groups[displayDate].push(quiz);
    });
    
    // Sort groups by date (most recent first)
    return Object.entries(groups)
      .sort(([dateA], [dateB]) => {
        if (dateA === 'Today') return -1;
        if (dateB === 'Today') return 1;
        if (dateA === 'Yesterday') return -1;
        if (dateB === 'Yesterday') return 1;
        
        // For other dates, sort by actual date
        const dateAObj = new Date(dateA);
        const dateBObj = new Date(dateB);
        return dateBObj - dateAObj;
      })
      .map(([date, quizzes]) => ({ date, quizzes }));
  };

  // Group in-progress and completed quizzes by date
  const inProgressQuizzesGrouped = groupQuizzesByDate(inProgressQuizzesSorted);
  const completedQuizzesGrouped = groupQuizzesByDate(completedQuizzesSorted);

    if (editingQuiz && editingQuiz.questions) {
    // Calculate real-time statistics using current answers
    const updatedQuestions = editingQuiz.questions.map(question => {
      // Use editing answer if available, otherwise convert original user answer to letter format
      let currentAnswer = editingAnswers[question.id];
      
      if (currentAnswer === undefined) {
        // Convert original user answer to letter format
        currentAnswer = question.userAnswer;
        if (currentAnswer && !['A', 'B', 'C', 'D'].includes(currentAnswer)) {
          const choices = question.answerChoices || {};
          for (const [letter, text] of Object.entries(choices)) {
            if (text === currentAnswer) {
              currentAnswer = letter;
              break;
            }
          }
          
          // Fallback: check options array
          if (!['A', 'B', 'C', 'D'].includes(currentAnswer) && question.options) {
            const answerIndex = question.options.findIndex(option => option === currentAnswer);
            if (answerIndex !== -1) {
              currentAnswer = ['A', 'B', 'C', 'D'][answerIndex];
            }
          }
        }
      }
      
      const correctLetter = getCorrectAnswerLetter(question);
      
      return {
        ...question,
        userAnswer: currentAnswer,
        isCorrect: currentAnswer === correctLetter
      };
    });
    
    const correctCount = updatedQuestions.filter(q => q.isCorrect).length;
    const newScore = Math.round((correctCount / updatedQuestions.length) * 100);
    
    return (
      <div className="relative h-full overflow-hidden flex flex-col">
        {/* Background */}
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

        <style>{`
          .qv-bar { transition: width 2s cubic-bezier(0.22,1,0.36,1); }
          @keyframes qv-fadeup { from { opacity:0; transform:translateY(8px) } to { opacity:1; transform:translateY(0) } }
          .qv-card { animation: qv-fadeup 0.3s ease-out both; }
          .qh-html-content ul { list-style-type: disc; margin-left: 1.5rem; margin-top: 0.5rem; margin-bottom: 0.5rem; }
          .qh-html-content ol { list-style-type: decimal; margin-left: 1.5rem; margin-top: 0.5rem; margin-bottom: 0.5rem; }
          .qh-html-content li { margin-bottom: 0.25rem; }
          .qh-html-content p { margin-bottom: 0.5rem; }
          .qh-html-content strong { font-weight: 600; }
          .qh-html-content em { font-style: italic; }
          .qh-html-content u { text-decoration: underline; }
        `}</style>

        {/* Compact sticky header */}
        <div className="relative z-10 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 flex-shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-[15px] font-bold text-slate-900 dark:text-white">
                  Quiz #{getQuizDisplayNumber(editingQuiz)}
                </h1>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[12px] font-semibold tabular-nums ${
                  newScore >= 70 ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/50'
                  : newScore >= 40 ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-700/50'
                  : 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-700/50'
                }`}>{newScore}%</span>
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                {formatDate(editingQuiz.date)} · {editingQuiz.questions.length} questions
              </p>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <button onClick={() => { setEditingQuiz(null); setEditingAnswers({}); }} className="app-btn-secondary h-9 text-[13px] px-4">
                ← Back
              </button>
              <button onClick={handleSaveChanges} disabled={isSaving} className="app-btn-primary h-9 text-[13px] px-4 disabled:opacity-50">
                {isSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="relative z-10 flex-1 overflow-auto">
          <div className="w-full px-4 sm:px-6 py-4 max-w-4xl mx-auto space-y-4">

            {/* Compact 4-stat row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {/* Score */}
              <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl px-4 py-3 shadow-sm flex flex-col">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 flex-shrink-0">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Overall Score</p>
                </div>
                <div className="flex items-baseline gap-1.5 mb-1">
                  <span className={`text-[28px] font-bold tabular-nums leading-none ${
                    newScore >= 70 ? 'text-emerald-600 dark:text-emerald-400'
                    : newScore >= 40 ? 'text-amber-600 dark:text-amber-500'
                    : 'text-red-600 dark:text-red-400'
                  }`}>{newScore}<span className="text-sm font-normal ml-0.5 opacity-60">%</span></span>
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mb-3">Your total quiz performance score</p>
                <div className="mt-auto h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full qv-bar ${newScore >= 70 ? 'bg-emerald-500' : newScore >= 40 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: overviewRevealed ? `${newScore}%` : '0%', transitionDelay: '0s' }} />
                </div>
              </div>
              {/* Correct */}
              <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl px-4 py-3 shadow-sm flex flex-col">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 flex-shrink-0">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Correct Answers</p>
                </div>
                <div className="flex items-baseline gap-1.5 mb-1">
                  <span className="text-[28px] font-bold text-slate-900 dark:text-white tabular-nums leading-none">{correctCount}</span>
                  <span className="text-[13px] font-normal text-slate-400 dark:text-slate-500 opacity-80">correct</span>
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mb-3">Questions answered correctly</p>
                <div className="mt-auto h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full rounded-full qv-bar bg-emerald-500" style={{ width: overviewRevealed ? `${Math.round((correctCount / updatedQuestions.length) * 100)}%` : '0%', transitionDelay: '0.08s' }} />
                </div>
              </div>
              {/* Incorrect */}
              <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl px-4 py-3 shadow-sm flex flex-col">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 flex-shrink-0">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Incorrect Answers</p>
                </div>
                <div className="flex items-baseline gap-1.5 mb-1">
                  <span className="text-[28px] font-bold text-slate-900 dark:text-white tabular-nums leading-none">{updatedQuestions.length - correctCount}</span>
                  <span className="text-[13px] font-normal text-slate-400 dark:text-slate-500 opacity-80">incorrect</span>
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mb-3">Questions that need review</p>
                <div className="mt-auto h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full rounded-full qv-bar bg-red-500" style={{ width: overviewRevealed ? `${Math.round(((updatedQuestions.length - correctCount) / updatedQuestions.length) * 100)}%` : '0%', transitionDelay: '0.16s' }} />
                </div>
              </div>
              {/* Time — no bar, matches card height via flex */}
              <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl px-4 py-3 shadow-sm flex flex-col">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 flex-shrink-0">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Time Spent</p>
                </div>
                <div className="flex items-baseline gap-1.5 mb-1">
                  <span className="text-[28px] font-bold text-slate-900 dark:text-white tabular-nums leading-none">{formatTime(editingQuiz.timeSpent)}</span>
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mb-3">Total time taken for quiz</p>
                <div className="mt-auto h-1.5 bg-transparent rounded-full" />
              </div>
            </div>

            {/* Analytics panels */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Domain Accuracy */}
              <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4">
                <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3">Domain Accuracy</p>
                <div className="space-y-3">
                  {(() => {
                    const domainStats = {};
                    updatedQuestions.forEach(question => {
                      let domain = question.domain;
                      if (!domain) {
                        const s = question.section || '';
                        if (s.toLowerCase().includes('math')) domain = 'Mathematics';
                        else if (s.toLowerCase().includes('reading') || s.toLowerCase().includes('english')) domain = 'Reading & Writing';
                        else if (s.toLowerCase().includes('science')) domain = 'Science';
                        else if (s.toLowerCase().includes('history') || s.toLowerCase().includes('social')) domain = 'History & Social Studies';
                        else domain = s || 'Other';
                      }
                      if (!domainStats[domain]) domainStats[domain] = { correct: 0, total: 0 };
                      domainStats[domain].total++;
                      if (question.isCorrect) domainStats[domain].correct++;
                    });
                    return Object.entries(domainStats).map(([domain, stats], i) => {
                      const pct = Math.round((stats.correct / stats.total) * 100);
                      const barColor = pct >= 70 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-500' : 'bg-red-500';
                      const textColor = pct >= 70 ? 'text-emerald-600 dark:text-emerald-400' : pct >= 40 ? 'text-amber-600 dark:text-amber-400' : 'text-red-500 dark:text-red-400';
                      return (
                        <div key={domain}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[12px] font-medium text-slate-700 dark:text-slate-300 truncate pr-2">{domain}</span>
                            <span className={`text-[12px] font-semibold tabular-nums flex-shrink-0 ${textColor}`}>{pct}%</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full qv-bar ${barColor}`} style={{ width: overviewRevealed ? `${pct}%` : '0%', transitionDelay: `${Math.min(i * 0.06, 0.3)}s` }} />
                            </div>
                            <span className="text-[10px] text-slate-400 flex-shrink-0 tabular-nums">{stats.correct}/{stats.total}</span>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
              {/* Question Type Accuracy */}
              <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4">
                <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3">Question Type Accuracy</p>
                <div className="space-y-3">
                  {(() => {
                    const typeStats = {};
                    updatedQuestions.forEach(question => {
                      const type = question.questionType || 'Unknown';
                      if (!typeStats[type]) typeStats[type] = { correct: 0, total: 0 };
                      typeStats[type].total++;
                      if (question.isCorrect) typeStats[type].correct++;
                    });
                    return Object.entries(typeStats).map(([type, stats], i) => {
                      const pct = Math.round((stats.correct / stats.total) * 100);
                      const barColor = pct >= 70 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-500' : 'bg-red-500';
                      const textColor = pct >= 70 ? 'text-emerald-600 dark:text-emerald-400' : pct >= 40 ? 'text-amber-600 dark:text-amber-400' : 'text-red-500 dark:text-red-400';
                      return (
                        <div key={type}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[12px] font-medium text-slate-700 dark:text-slate-300 truncate pr-2">{type}</span>
                            <span className={`text-[12px] font-semibold tabular-nums flex-shrink-0 ${textColor}`}>{pct}%</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full qv-bar ${barColor}`} style={{ width: overviewRevealed ? `${pct}%` : '0%', transitionDelay: `${Math.min(i * 0.06, 0.3)}s` }} />
                            </div>
                            <span className="text-[10px] text-slate-400 flex-shrink-0 tabular-nums">{stats.correct}/{stats.total}</span>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>

            {/* Compact filter panel */}
            <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-[13px] font-semibold text-slate-800 dark:text-white">Questions</span>
                  <span className="text-[12px] text-slate-400 dark:text-slate-500 tabular-nums">
                    {(() => updatedQuestions.filter(q => {
                      if (quizFilters.status === 'correct' && !q.isCorrect) return false;
                      if (quizFilters.status === 'incorrect' && q.isCorrect) return false;
                      if (quizFilters.status === 'flagged' && !editingQuiz.flaggedQuestions?.includes(q.id)) return false;
                      if (quizFilters.domain !== 'all' && q.domain !== quizFilters.domain) return false;
                      if (quizFilters.questionType !== 'all' && q.questionType !== quizFilters.questionType) return false;
                      if (quizFilters.difficulty !== 'all' && q.difficulty !== quizFilters.difficulty) return false;
                      return true;
                    }).length)()}/{updatedQuestions.length}
                  </span>
                  {Object.values(quizFilters).some(v => v !== 'all') && (
                    <button onClick={() => setQuizFilters({ status: 'all', domain: 'all', questionType: 'all', difficulty: 'all' })} className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline">Clear</button>
                  )}
                </div>
                <button onClick={() => setShowQuizFilters(!showQuizFilters)} className="app-btn-ghost h-7 text-[11px] px-2.5 flex-shrink-0">
                  {showQuizFilters ? 'Hide' : 'Filter'}
                </button>
              </div>
              {showQuizFilters && (
                <div className="px-4 pb-4 pt-3 border-t border-slate-100 dark:border-slate-700/50">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">Status</label>
                      <select value={quizFilters.status} onChange={(e) => setQuizFilters(prev => ({ ...prev, status: e.target.value }))} className="app-select w-full">
                        <option value="all">All</option>
                        <option value="correct">Correct</option>
                        <option value="incorrect">Incorrect</option>
                        <option value="flagged">Flagged</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">Domain</label>
                      <select value={quizFilters.domain} onChange={(e) => setQuizFilters(prev => ({ ...prev, domain: e.target.value, questionType: 'all' }))} className="app-select w-full">
                        <option value="all">All</option>
                        {[...new Set(updatedQuestions.map(q => q.domain).filter(Boolean))].map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">Type</label>
                      <select value={quizFilters.questionType} onChange={(e) => setQuizFilters(prev => ({ ...prev, questionType: e.target.value }))} className="app-select w-full">
                        <option value="all">All</option>
                        {(() => {
                          if (quizFilters.domain !== 'all') {
                            const isMath = ['Algebra', 'Advanced Math', 'Problem Solving and Data Analysis', 'Geometry and Trigonometry'].includes(quizFilters.domain);
                            return getQuestionTypeOptionsByDomain(isMath ? SAT_SECTIONS.MATH : SAT_SECTIONS.READING_WRITING, quizFilters.domain)
                              .filter(t => updatedQuestions.some(q => q.questionType === t))
                              .map(t => <option key={t} value={t}>{t}</option>);
                          }
                          return [...new Set(updatedQuestions.map(q => q.questionType).filter(Boolean))].map(t => <option key={t} value={t}>{t}</option>);
                        })()}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">Difficulty</label>
                      <select value={quizFilters.difficulty} onChange={(e) => setQuizFilters(prev => ({ ...prev, difficulty: e.target.value }))} className="app-select w-full">
                        <option value="all">All</option>
                        {[...new Set(updatedQuestions.map(q => q.difficulty).filter(Boolean))].map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Question cards */}
            <div className="space-y-3">
              {(() => {
                const filteredQuestions = updatedQuestions.filter(q => {
                  if (quizFilters.status === 'correct' && !q.isCorrect) return false;
                  if (quizFilters.status === 'incorrect' && q.isCorrect) return false;
                  if (quizFilters.status === 'flagged' && !editingQuiz.flaggedQuestions?.includes(q.id)) return false;
                  if (quizFilters.domain !== 'all' && q.domain !== quizFilters.domain) return false;
                  if (quizFilters.questionType !== 'all' && q.questionType !== quizFilters.questionType) return false;
                  if (quizFilters.difficulty !== 'all' && q.difficulty !== quizFilters.difficulty) return false;
                  return true;
                });

                if (filteredQuestions.length === 0) {
                  return (
                    <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl p-8 text-center">
                      <p className="text-[13px] text-slate-500 dark:text-slate-400">No questions match the current filters.</p>
                      <button onClick={() => setQuizFilters({ status: 'all', domain: 'all', questionType: 'all', difficulty: 'all' })} className="mt-2 text-[12px] text-blue-600 dark:text-blue-400 hover:underline">Clear filters</button>
                    </div>
                  );
                }

                return filteredQuestions.map((question, index) => {
                  let currentAnswer = editingAnswers[question.id];
                  if (currentAnswer === undefined) {
                    currentAnswer = question.userAnswer;
                    if (currentAnswer && !['A', 'B', 'C', 'D'].includes(currentAnswer)) {
                      const choices = question.answerChoices || {};
                      for (const [letter, text] of Object.entries(choices)) {
                        if (text === currentAnswer) { currentAnswer = letter; break; }
                      }
                      if (!['A', 'B', 'C', 'D'].includes(currentAnswer) && question.options) {
                        const idx = question.options.findIndex(o => o === currentAnswer);
                        if (idx !== -1) currentAnswer = ['A', 'B', 'C', 'D'][idx];
                      }
                    }
                  }
                  const isQuestionCorrect = currentAnswer === getCorrectAnswerLetter(question);
                  const isFlagged = editingQuiz.flaggedQuestions?.includes(question.id);

                  return (
                    <div
                      key={question.id}
                      className={`bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 border-l-4 rounded-2xl overflow-hidden group qv-card ${
                        isQuestionCorrect ? 'border-l-emerald-400' : 'border-l-red-400'
                      }`}
                      style={{ animationDelay: `${Math.min(index * 40, 320)}ms` }}
                    >
                      {/* Card header row */}
                      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700/40 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[12px] font-semibold text-slate-400 dark:text-slate-500 w-5 flex-shrink-0">Q{index + 1}</span>
                          {question.questionType && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600">{question.questionType}</span>
                          )}
                          {question.difficulty && (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium ${
                              question.difficulty === 'Easy' ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400'
                              : question.difficulty === 'Medium' ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-500'
                              : 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
                            }`}>{question.difficulty}</span>
                          )}
                          <button
                            onClick={(e) => handleCopyId(question.id, e)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400"
                            title="Copy ID"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {isFlagged && <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-700/40">Flagged</span>}
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            isQuestionCorrect
                              ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400'
                              : 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
                          }`}>
                            {isQuestionCorrect ? '✓ Correct' : '✗ Incorrect'}
                          </span>
                        </div>
                      </div>

                      {/* Card body */}
                      <div className="px-4 py-4 space-y-3">
                        {question.passageImage && (
                          <img src={question.passageImage} alt="Passage" className="max-h-60 sm:max-h-72 rounded-xl border border-slate-200 dark:border-slate-600 w-full object-contain" />
                        )}
                        {question.passageText && (
                          <div className="qh-html-content text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed pb-3 border-b border-slate-100 dark:border-slate-700/40" dangerouslySetInnerHTML={{ __html: question.passageText }} />
                        )}
                        <div className="qh-html-content text-[13.5px] font-medium text-slate-900 dark:text-white leading-relaxed" dangerouslySetInnerHTML={{ __html: question.questionText }} />

                        {/* Answer choices */}
                        <div className="space-y-1.5">
                          {['A', 'B', 'C', 'D'].map((choice, optionIndex) => {
                            const answerText = question.answerChoices ? question.answerChoices[choice] : (question.options && question.options[optionIndex]);
                            const cleanedAnswerText = cleanAnswerChoice(answerText);
                            const correctLetter = getCorrectAnswerLetter(question);
                            const isCorrectAnswer = choice === correctLetter;
                            const isUserAnswer = choice === currentAnswer;

                            let rowCls = 'bg-slate-50 dark:bg-slate-700/30 border-slate-200 dark:border-slate-600/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50';
                            let letterCls = 'bg-white dark:bg-slate-700 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-600';
                            let badge = null;

                            if (isUserAnswer && isCorrectAnswer) {
                              rowCls = 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-600/50 text-emerald-900 dark:text-emerald-100';
                              letterCls = 'bg-emerald-500 text-white border-transparent';
                              badge = <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex-shrink-0">Your answer · Correct</span>;
                            } else if (isUserAnswer && !isCorrectAnswer) {
                              rowCls = 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-600/50 text-red-900 dark:text-red-100';
                              letterCls = 'bg-red-500 text-white border-transparent';
                              badge = <span className="text-[10px] font-semibold text-red-500 dark:text-red-400 flex-shrink-0">Your answer</span>;
                            } else if (isCorrectAnswer) {
                              badge = <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex-shrink-0">Correct</span>;
                            }

                            return (
                              <label key={choice} className={`flex items-center justify-between px-3 py-2.5 rounded-xl border cursor-pointer transition-colors ${rowCls}`}>
                                <div className="flex items-center gap-3">
                                  <input type="radio" name={`question-${question.id}`} value={choice} checked={currentAnswer === choice} onChange={() => handleAnswerChange(question.id, choice)} className="sr-only" />
                                  <span className={`w-6 h-6 flex-shrink-0 flex items-center justify-center rounded-lg text-[11px] font-bold border ${letterCls}`}>{choice}</span>
                                  <span className="text-[13px]">{cleanedAnswerText}</span>
                                </div>
                                {badge && <div className="ml-3">{badge}</div>}
                              </label>
                            );
                          })}
                        </div>

                        {/* Explanation — collapsed by default */}
                        {(question.explanation || question.explanationImage) && (
                          <div className="rounded-xl border border-slate-200 dark:border-slate-700/50 overflow-hidden">
                            <button
                              onClick={() => setExpandedExplanations(prev => {
                                const next = new Set(prev);
                                if (next.has(question.id)) next.delete(question.id); else next.add(question.id);
                                return next;
                              })}
                              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-700/40 flex items-center justify-between gap-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors"
                            >
                              <div className="flex items-center gap-2">
                                <svg className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Explanation</span>
                              </div>
                              <svg
                                className={`w-3.5 h-3.5 text-slate-400 flex-shrink-0 transition-transform duration-200 ${expandedExplanations.has(question.id) ? 'rotate-180' : ''}`}
                                fill="none" stroke="currentColor" viewBox="0 0 24 24"
                              ><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            </button>
                            {expandedExplanations.has(question.id) && (
                              <div className="px-3.5 py-3 bg-white dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700/40">
                                {question.explanationImage && (
                                  <img src={question.explanationImage} alt="Explanation" className="max-h-48 w-auto rounded-lg mb-2.5 border border-slate-200 dark:border-slate-600 cursor-pointer hover:opacity-90 transition-opacity" onClick={() => handleImageClick(question.explanationImage, 'Explanation')} />
                                )}
                                {question.explanation && (
                                  <div className="qh-html-content text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed" dangerouslySetInnerHTML={{ __html: question.explanation }} />
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full overflow-hidden flex flex-col">
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className={`absolute inset-0 ${isDarkMode ? 'bg-[#0b1120]' : 'bg-[#F9FAFB]'}`} />
        {!isDarkMode && (
          <>
            <div className="absolute -top-24 left-[12%] h-[500px] w-[500px] rounded-full bg-blue-100/50 blur-[120px]" />
            <div className="absolute top-[40%] right-[5%] h-[480px] w-[480px] rounded-full bg-indigo-100/40 blur-[110px]" />
            <div className="absolute top-[70%] left-[5%] h-[400px] w-[400px] rounded-full bg-sky-100/35 blur-[100px]" />
          </>
        )}
        {isDarkMode ? (
          <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(circle, #334155 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
        ) : (
          <div className="absolute inset-0 opacity-[0.4] [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:28px_28px]" />
        )}
      </div>
      <div className="relative z-10 h-full overflow-hidden flex flex-col">
      <style>{`
        .qh-html-content ul { list-style-type: disc; margin-left: 1.5rem; margin-top: 0.5rem; margin-bottom: 0.5rem; }
        .qh-html-content ol { list-style-type: decimal; margin-left: 1.5rem; margin-top: 0.5rem; margin-bottom: 0.5rem; }
        .qh-html-content li { margin-bottom: 0.25rem; }
        .qh-html-content p { margin-bottom: 0.5rem; }
        .qh-html-content strong { font-weight: 600; }
        .qh-html-content em { font-style: italic; }
        .qh-html-content u { text-decoration: underline; }
      `}</style>

      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-5 flex-shrink-0">
        <h1 className="text-[22px] font-bold text-slate-900 dark:text-white tracking-tight">Quiz History</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Review your quiz results and track your progress over time.
        </p>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        <div className="h-full px-4 sm:px-6 py-5 pb-20 sm:pb-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto h-full flex flex-col min-h-0">
          {(allQuizzesLoading || isInitialLoading) ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-4">
                <NewtonsCradle size="lg" />
                <div className="space-y-2 mt-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Loading Quiz History...</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Retrieving your completed and in-progress quizzes
                  </p>
                </div>
              </div>
            </div>
          ) : (allQuizData.length === 0) ? (
            <div className="bg-white dark:bg-gray-800 rounded-lg p-4 sm:p-6 text-center transition-colors duration-300">
              <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4 transition-colors duration-300">
                <svg className="w-8 h-8 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2 transition-colors duration-300">No quiz history yet</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm transition-colors duration-300">Complete your first quiz to see your results here.</p>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-6">


              {/* In Progress Quizzes Section */}
              {inProgressQuizzesGrouped.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">In Progress</h2>
                    <span className="app-badge app-badge-warning">{inProgressQuizzesSorted.length}</span>
                  </div>
                  <div className="space-y-3">
                    {inProgressQuizzesGrouped.map((group) => (
                      <div key={`ip-${group.date}`} className="space-y-2">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" aria-hidden />
                          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">{group.date}</span>
                          <span className="text-[11px] text-emerald-600 dark:text-emerald-400">{group.quizzes.length} quiz{group.quizzes.length !== 1 ? 'zes' : ''}</span>
                        </div>
                        <div className="space-y-2">
                          {group.quizzes.map((quiz) => (
                            <div key={`ip-${String(quiz.id)}`} className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 border-l-4 border-l-amber-400 rounded-xl hover:shadow-sm transition-shadow overflow-hidden">
                              <div className="p-4">
                                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                                  <div className="flex-1">
                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                      <h3 className="text-[14px] font-medium text-slate-900 dark:text-white">
                                        Quiz #{getQuizDisplayNumber(quiz)} · {formatDate(quiz.lastUpdated || quiz.date)}
                                      </h3>
                                      <span className="app-badge app-badge-warning">In Progress</span>
                                    </div>
                                    <p className="text-[13px] text-slate-500 dark:text-slate-400">
                                      {quiz.questions.length} questions · {Object.keys(quiz.userAnswers || {}).length}/{quiz.questions.length} answered
                                    </p>
                                    <p className="text-[12px] text-slate-400 dark:text-slate-500 mt-0.5">
                                      Last updated {new Date(quiz.lastUpdated || quiz.date).toLocaleString()}
                                    </p>
                                  </div>
                                  <div className="flex gap-2 sm:ml-4">
                                    <button onClick={() => onResumeQuiz(quiz)} className="app-btn-primary h-8 text-[12px] px-3">Resume</button>
                                    <button onClick={() => handleDeleteQuiz(quiz)} className="app-btn-danger h-8 text-[12px] px-3">Delete</button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Completed Quizzes Section */}
              {completedQuizzesGrouped.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">Completed</h2>
                    <span className="app-badge app-badge-blue">{completedQuizzesSorted.length}</span>
                  </div>
                  <div className="space-y-3">
                    {completedQuizzesGrouped.map((group) => (
                      <div key={`comp-${group.date}`} className="space-y-2">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" aria-hidden />
                          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">{group.date}</span>
                          <span className="text-[11px] text-emerald-600 dark:text-emerald-400">{group.quizzes.length} quiz{group.quizzes.length !== 1 ? 'zes' : ''}</span>
                        </div>
                        <div className="space-y-2">
                          {group.quizzes.map((quiz) => (
                            <div key={`comp-${String(quiz.id)}`} className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 border-l-4 border-l-emerald-500 rounded-xl hover:shadow-sm transition-shadow overflow-hidden">
                              <div className="p-4">
                                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                                  <div className="flex-1">
                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                      <h3 className="text-[14px] font-medium text-slate-900 dark:text-white">
                                        Quiz #{getQuizDisplayNumber(quiz)} · {formatDate(quiz.date)}
                                      </h3>
                                      <span className={`app-badge ${
                                        quiz.score >= 80 ? 'app-badge-success' : 
                                        quiz.score >= 60 ? 'app-badge-warning' : 'app-badge-danger'
                                      }`}>{quiz.score}%</span>
                                    </div>
                                    <p className="text-[13px] text-slate-500 dark:text-slate-400">
                                      {quiz.questions.length} questions ·{' '}
                                      {quiz.questions.filter(q => {
                                        const correctAnswer = getCorrectAnswerLetter(q);
                                        return q.userAnswer === correctAnswer;
                                      }).length} correct ·{' '}
                                      {quiz.timeSpent ? formatTime(quiz.timeSpent) : 'No time recorded'}
                                    </p>
                                  </div>
                                  <div className="flex gap-2 sm:ml-4">
                                    <button onClick={() => handleEditQuiz(quiz)} className="app-btn-secondary h-8 text-[12px] px-3">View</button>
                                    <button onClick={() => handleDeleteQuiz(quiz)} className="app-btn-danger h-8 text-[12px] px-3">Delete</button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Points Animation */}
      {pointsAnimation.show && (
        <PointsAnimation
          pointsAwarded={pointsAnimation.points}
          actionType={pointsAnimation.action}
          onComplete={handlePointsAnimationComplete}
        />
      )}

      {/* Image Modal */}
      <ImageModal
        isOpen={imageModal.isOpen}
        imageSrc={imageModal.imageSrc}
        imageAlt={imageModal.imageAlt}
        onClose={handleCloseImageModal}
      />



              {/* Celebration Animation */}
        {showCelebration && <CelebrationAnimation />}

      {/* Reset Numbering Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={cancelResetNumbers}
          />
          
          {/* Modal Content */}
          <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-md w-full">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">Reset Quiz Numbers</h3>
              <button onClick={cancelResetNumbers} className="app-btn-ghost w-8 h-8 p-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-[13.5px] text-slate-600 dark:text-slate-400">The next quiz you create will be numbered 1. Existing quiz numbers remain unchanged.</p>
              <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-lg p-3.5">
                <p className="text-[13px] text-amber-800 dark:text-amber-300">This resets the numbering sequence for future quizzes only.</p>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex gap-3">
              <button onClick={cancelResetNumbers} className="app-btn-secondary flex-1 justify-center">Cancel</button>
              <button onClick={confirmResetNumbers} disabled={isResettingNumbers} className="app-btn-primary flex-1 justify-center bg-amber-600 hover:bg-amber-700 disabled:opacity-50">
                {isResettingNumbers ? 'Resetting…' : 'Reset Numbers'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Confirmation Modal */}
      {showDeleteAllConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={cancelDeleteAllQuizzes} />
          <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-md w-full">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">Delete All Quizzes</h3>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-[13.5px] text-slate-600 dark:text-slate-400">This will permanently remove every quiz, including in-progress and completed ones.</p>
              <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-lg p-3.5">
                <p className="text-[13px] text-red-700 dark:text-red-400">This action cannot be undone.</p>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex gap-3">
              <button onClick={cancelDeleteAllQuizzes} disabled={isDeletingAllQuizzes} className="app-btn-secondary flex-1 justify-center disabled:opacity-50">Cancel</button>
              <button onClick={confirmDeleteAllQuizzes} disabled={isDeletingAllQuizzes} className="app-btn-primary flex-1 justify-center bg-red-600 hover:bg-red-700 disabled:opacity-50">
                {isDeletingAllQuizzes ? 'Deleting…' : 'Delete All'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Quiz Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={cancelDeleteQuiz} />
          <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 max-w-sm w-full">
            {/* Header */}
            <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800/50 flex items-center justify-center flex-shrink-0">
                  <svg className="w-[17px] h-[17px] text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </div>
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                  {showDeleteConfirm.isInProgress ? 'Delete In-Progress Quiz' : 'Delete Quiz'}
                </h3>
              </div>
              <button
                onClick={cancelDeleteQuiz}
                className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-600"
              >
                <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            {/* Body */}
            <div className="px-6 pb-5 space-y-3">
              <p className="text-[13.5px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {showDeleteConfirm.isInProgress
                  ? 'All your progress on this quiz will be permanently lost.'
                  : 'This quiz and all its recorded answers will be permanently removed.'
                }
              </p>
              <div className="flex items-start gap-2.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/40 rounded-xl px-3.5 py-3">
                <svg className="w-4 h-4 text-red-500 dark:text-red-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                <p className="text-[12.5px] text-red-700 dark:text-red-300">This action cannot be undone.</p>
              </div>
            </div>
            {/* Footer */}
            <div className="px-6 pb-6 flex gap-2.5">
              <button onClick={cancelDeleteQuiz} disabled={isDeletingQuiz} className="app-btn-secondary flex-1 justify-center h-9 text-[13px] disabled:opacity-50">Cancel</button>
              <button
                onClick={confirmDeleteQuiz}
                disabled={isDeletingQuiz}
                className="flex-1 h-9 text-[13px] font-semibold rounded-xl px-4 flex items-center justify-center gap-2 transition-colors disabled:opacity-50 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1"
              >
                {isDeletingQuiz ? 'Deleting…' : 'Delete Quiz'}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default QuizHistory; 
