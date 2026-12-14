// Log personal mistakes or manage the global catalog (when embedded in AdminPage).
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  SAT_SECTIONS, 
  MATH_DOMAINS,
  READING_WRITING_DOMAINS,
  getDomainOptions, 
  getQuestionTypeOptions, 
  getQuestionTypeOptionsByDomain, 
  DIFFICULTY_LEVELS, 
  ANSWER_CHOICES 
} from '../lib/constants/satDomains';
import AnimatedList from '../components/common/AnimatedList';
import { useAuth } from '../contexts/AuthContext';
import { useDarkMode } from '../contexts/DarkModeContext';
import { awardPoints, POINTS_CONFIG } from '../lib/userPoints';
import PointsAnimation from '../components/common/PointsAnimation';
import { formatRelativeTime, stripHtmlTags } from '../lib/utils';
import {
  downloadSatQuestionBankPdf,
  SAT_PDF_EXPORT_MODE,
} from '../lib/export/questionBankPdfExport';
import ImageModal from '../components/common/ImageModal';
import { useSoundSettings } from '../contexts/SoundSettingsContext';
import RichNotesEditor from '../components/ui/RichNotesEditor';
import NewtonsCradle from '../components/ui/NewtonsCradle';
import { sanitizeHtml } from '../lib/sanitizeHtml';
import { parseAnswerChoicesPaste } from '../lib/parseAnswerChoicesPaste';
import { parseMultipleSatQuestionBankPastes } from '../lib/parseSatQuestionBankPaste';
import { reflowPreservingParagraphBreaks } from '../lib/reflowSoftWrappedText';
import { filterPreviewsByLocalNeedle } from '../lib/previewText';
import { useQuestionBankDeepSearch } from '../hooks/useQuestionBankDeepSearch';
import {
  fetchUserQuestionDetail,
  fetchCatalogQuestionDetail,
  fetchUserQuestionDetails,
  hydrateQuestionImagesForQuestion,
  hydrateQuestionImagesForQuestions,
} from '../lib/questionDetailFetch';

// Import sound files
import addedOrEditedNewQuestionSound from '../assets/audio/addedOrEditedNewQuestion.wav';
import deletedQuestionOrQuizSound from '../assets/audio/deltedQuestionOrQuiz.wav';

// Helper: Levenshtein distance for fuzzy matching of question types
const levenshteinDistance = (a = "", b = "") => {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
};

// after Levenshtein helper add generic fuzzy chooser
const fuzzyChoose = (raw, candidates, threshold = 0.45) => {
  const clean = (raw || '').toLowerCase().replace(/[^a-z\s&+/]/g, '').trim();
  let best = null, bestScore = 0;
  for (const cand of candidates) {
    const dist = levenshteinDistance(clean, cand.toLowerCase());
    const sim = 1 - dist / Math.max(clean.length || 1, cand.length);
    if (sim > bestScore) {
      bestScore = sim;
      best = cand;
    }
  }
  return bestScore >= threshold ? best : null;
};

const LS_CATALOG_DEFAULT_SECTION = 'satlog-admin-catalog-default-section';
const LS_CATALOG_DEFAULT_DOMAIN = 'satlog-admin-catalog-default-domain';
const LS_CATALOG_DEFAULT_QUESTION_TYPE = 'satlog-admin-catalog-default-question-type';
const LS_CATALOG_DEFAULT_DIFFICULTY = 'satlog-admin-catalog-default-difficulty';
const LS_CATALOG_DEFAULT_BLUEBOOK = 'satlog-admin-catalog-default-bluebook';

function readStoredCatalogDifficulty() {
  try {
    const v = localStorage.getItem(LS_CATALOG_DEFAULT_DIFFICULTY);
    if (v && Object.values(DIFFICULTY_LEVELS).includes(v)) return v;
  } catch {
    /* ignore */
  }
  return DIFFICULTY_LEVELS.MEDIUM;
}

const isPassageContentEmpty = (passageText, passageImage) =>
  !stripHtmlTags(passageText || '').trim() && !passageImage;

function readStoredCatalogBluebook() {
  try {
    const v = localStorage.getItem(LS_CATALOG_DEFAULT_BLUEBOOK);
    if (v === 'true') return true;
    if (v === 'false') return false;
  } catch {
    /* ignore */
  }
  return false;
}

const QuestionLogger = ({ 
  questions, 
  loading = false, 
  onAddQuestion, 
  onUpdateQuestion, 
  onDeleteQuestion, 
  onBulkDeleteQuestions,
  onDeleteAllQuestions,
  headerTitle: headerTitleOverride,
  headerSubtitle: headerSubtitleOverride,
  listTitle: listTitleOverride,
  searchTerm = '',
  onSearchChange = null,
  hideSearchTips = false,
  enableCopyId = false,
  isGlobalCatalog = false,
}) => {
  // Ensure questions is always an array
  const questionsArray = Array.isArray(questions) ? questions : [];

  const catalogMetadataFromStorage = () => {
    if (!isGlobalCatalog) {
      return { section: SAT_SECTIONS.READING_WRITING, domain: '', questionType: '' };
    }
    try {
      const sectionRaw = localStorage.getItem(LS_CATALOG_DEFAULT_SECTION);
      const section =
        sectionRaw && Object.values(SAT_SECTIONS).includes(sectionRaw)
          ? sectionRaw
          : SAT_SECTIONS.READING_WRITING;
      const domains = getDomainOptions(section);
      const domainRaw = localStorage.getItem(LS_CATALOG_DEFAULT_DOMAIN);
      const domain = domainRaw && domains.includes(domainRaw) ? domainRaw : '';
      let questionType = '';
      if (domain) {
        const types = getQuestionTypeOptionsByDomain(section, domain);
        const qtRaw = localStorage.getItem(LS_CATALOG_DEFAULT_QUESTION_TYPE);
        questionType = qtRaw && types.includes(qtRaw) ? qtRaw : '';
      }
      return { section, domain, questionType };
    } catch {
      return { section: SAT_SECTIONS.READING_WRITING, domain: '', questionType: '' };
    }
  };

  const getFormDefaults = (overrides = {}) => {
    const meta = catalogMetadataFromStorage();
    return {
      section: meta.section,
      domain: meta.domain,
      questionType: meta.questionType,
      passageText: '',
      passageImage: null,
      passageImagePath: null,
      questionText: '',
      answerChoices: { A: '', B: '', C: '', D: '' },
      correctAnswer: 'A',
      explanation: '',
      explanationImage: null,
      explanationImagePath: null,
      difficulty: isGlobalCatalog ? readStoredCatalogDifficulty() : DIFFICULTY_LEVELS.MEDIUM,
      questionBankItemId: '',
      explanationVideoUrl: '',
      isBluebook: isGlobalCatalog ? readStoredCatalogBluebook() : false,
      ...overrides,
    };
  };

  const { user } = useAuth();
  const { isDarkMode } = useDarkMode();
  const { soundEnabled } = useSoundSettings();
  const [pointsAnimation, setPointsAnimation] = useState({ show: false, points: 0, action: '' });
  const [addEditAudio, setAddEditAudio] = useState(null);
  const [deleteAudio, setDeleteAudio] = useState(null);

  const [formData, setFormData] = useState(() => getFormDefaults());

  const [editingId, setEditingId] = useState(null);
  const [originalFormData, setOriginalFormData] = useState(null);
  const [filterSection, setFilterSection] = useState('All Sections');
  const [searchQuery, setSearchQuery] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvInput, setCsvInput] = useState('');
  const [csvError, setCsvError] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [csvCopied, setCsvCopied] = useState(false);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const actionsMenuRef = useRef(null);

  // Multi-question CSV import state
  const [csvQuestions, setCsvQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isImportMode, setIsImportMode] = useState(false);
  const [importProgress, setImportProgress] = useState({ total: 0, completed: 0 });
  const [showImportWarning, setShowImportWarning] = useState(false);
  const [showCancelImportConfirm, setShowCancelImportConfirm] = useState(false);
  const [importedQuestions, setImportedQuestions] = useState([]);
  // Track edited questions during import to preserve user changes
  const [editedQuestions, setEditedQuestions] = useState({});
  const [selectedQuestions, setSelectedQuestions] = useState(new Set());
  const [bulkSelectionMode, setBulkSelectionMode] = useState(false);
  // Prevent double-click on Finish Import
  const [isFinalizingImport, setIsFinalizingImport] = useState(false);
  // Bulk import state to prevent double submission
  const [isBulkImporting, setIsBulkImporting] = useState(false);
  // Track the currently selected question for editing (not bulk selection)
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState(-1);
  // Timer for updating relative timestamps every minute
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Image modal state
  const [imageModal, setImageModal] = useState({ isOpen: false, imageSrc: '', imageAlt: '' });

  // Debug useEffect to track importedQuestions state
  useEffect(() => {

  }, [importedQuestions]);

  // Update current time every minute for relative timestamp updates
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // Update every minute (60,000 ms)

    return () => clearInterval(interval);
  }, []);

  const searchCombined = (searchTerm ?? '') || searchQuery || '';

  const deepFilterSnapshot = useMemo(
    () => ({
      sourceUi: isGlobalCatalog ? 'Catalog' : 'Wrong Log',
      section: 'All',
      domain: 'All',
      questionType: 'All',
      difficulty: 'All',
    }),
    [isGlobalCatalog],
  )

  // Server search for 3+ character queries; shorter terms stay on local preview text.
  const { debouncedTerm, deepRows, deepLoading, fireEnter } = useQuestionBankDeepSearch({
    searchQuery: searchCombined,
    filters: deepFilterSnapshot,
    debounceMs: 600,
    minChars: 3,
    limit: 400,
    offset: 0,
  })

  // Initialize audio
  useEffect(() => {
    const addEditAudioInstance = new Audio(addedOrEditedNewQuestionSound);
    addEditAudioInstance.volume = 0.4;
    setAddEditAudio(addEditAudioInstance);
    
    const deleteAudioInstance = new Audio(deletedQuestionOrQuizSound);
    deleteAudioInstance.volume = 0.4;
    setDeleteAudio(deleteAudioInstance);
    
    return () => {
      if (addEditAudioInstance) {
        addEditAudioInstance.pause();
      }
      if (deleteAudioInstance) {
        deleteAudioInstance.pause();
      }
    };
  }, []);

  // Handle clicking outside the actions menu
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(event.target)) {
        setShowActionsMenu(false);
      }
    };

    if (showActionsMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showActionsMenu]);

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
      // Error handling
    }
  };

  // Handle points animation completion
  const handlePointsAnimationComplete = () => {
    setPointsAnimation({ show: false, points: 0, action: '' });
  };

  const passagePlainToEditorHtml = (plain) => {
    const reflowed = reflowPreservingParagraphBreaks(plain || '');
    if (!reflowed) return '';
    const paras = reflowed.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
    if (paras.length === 0) return '';
    const html = paras
      .map((p) => {
        const esc = p
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
        return `<p>${esc.replace(/\r?\n/g, '<br>')}</p>`;
      })
      .join('');
    return sanitizeHtml(html);
  };

  const syncSatPasteCatalogStorage = (parsed) => {
    if (!isGlobalCatalog || !parsed) return;
    try {
      if (parsed.section) localStorage.setItem(LS_CATALOG_DEFAULT_SECTION, parsed.section);
      if (parsed.domain) localStorage.setItem(LS_CATALOG_DEFAULT_DOMAIN, parsed.domain);
      if (parsed.questionType != null) {
        localStorage.setItem(LS_CATALOG_DEFAULT_QUESTION_TYPE, parsed.questionType);
      }
      if (parsed.difficulty) {
        localStorage.setItem(LS_CATALOG_DEFAULT_DIFFICULTY, parsed.difficulty);
      }
    } catch {
      /* ignore */
    }
  };

  const buildFormDataFromSatParsed = (parsed) => {
    const metaOverrides = {};
    if (parsed.section) metaOverrides.section = parsed.section;
    if (parsed.domain) metaOverrides.domain = parsed.domain;
    if (parsed.questionType != null && String(parsed.questionType).trim() !== '') {
      metaOverrides.questionType = parsed.questionType;
    }
    if (parsed.difficulty) metaOverrides.difficulty = parsed.difficulty;
    const base = getFormDefaults(metaOverrides);
    return {
      ...base,
      passageText: passagePlainToEditorHtml(parsed.passageText || ''),
      questionText: parsed.questionText ?? '',
      answerChoices: {
        A: '',
        B: '',
        C: '',
        D: '',
        ...(parsed.answerChoices || {}),
      },
      correctAnswer: parsed.correctAnswer ?? 'A',
      explanation: parsed.explanation ?? '',
      questionBankItemId: parsed.questionBankItemId ?? '',
    };
  };

  // SAT Question Bank paste format — one or many questions from a spreadsheet row.
  const applySatBankPaste = (parsed) => {
    const built = buildFormDataFromSatParsed(parsed);
    setFormData((prev) => ({
      ...built,
      passageImage: prev.passageImage,
      passageImagePath: prev.passageImagePath,
      explanationImage: prev.explanationImage,
      explanationImagePath: prev.explanationImagePath,
      explanationVideoUrl: prev.explanationVideoUrl,
    }));
    syncSatPasteCatalogStorage(parsed);
    setValidationErrors({});
  };

  const startSatBulkImport = (parsedList) => {
    if (!parsedList?.length) return;
    const forms = parsedList.map(buildFormDataFromSatParsed);
    setCsvQuestions(forms);
    setCurrentQuestionIndex(0);
    setFormData(forms[0]);
    setIsImportMode(true);
    setImportProgress({ total: forms.length, completed: 0 });
    setEditedQuestions({});
    setImportedQuestions([]);
    syncSatPasteCatalogStorage(parsedList[0]);
    setValidationErrors({});
  };

  const trySatBankPasteFromClipboard = (e) => {
    const text = e.clipboardData?.getData('text/plain');
    if (!text || text.length < 80) return false;
    const list = parseMultipleSatQuestionBankPastes(text);
    if (!list.length) return false;
    e.preventDefault();
    if (list.length >= 2) {
      startSatBulkImport(list);
    } else {
      applySatBankPaste(list[0]);
    }
    return true;
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => {
      let newFormData = { ...prev, [field]: value };

      if (field === 'section') {
        const domains = getDomainOptions(value);
        if (!domains.includes(newFormData.domain)) {
          newFormData = { ...newFormData, domain: '', questionType: '' };
        } else {
          const types = getQuestionTypeOptionsByDomain(value, newFormData.domain);
          if (newFormData.domain && types.length && !types.includes(newFormData.questionType)) {
            newFormData = { ...newFormData, questionType: '' };
          }
        }
      }

      if (field === 'domain') {
        newFormData = { ...newFormData, questionType: '' };
      }

      if (isGlobalCatalog) {
        try {
          if (field === 'section') {
            localStorage.setItem(LS_CATALOG_DEFAULT_SECTION, value);
            localStorage.setItem(LS_CATALOG_DEFAULT_DOMAIN, newFormData.domain);
            localStorage.setItem(LS_CATALOG_DEFAULT_QUESTION_TYPE, newFormData.questionType);
          } else if (field === 'domain') {
            localStorage.setItem(LS_CATALOG_DEFAULT_DOMAIN, value);
            localStorage.setItem(LS_CATALOG_DEFAULT_QUESTION_TYPE, '');
          } else if (field === 'questionType') {
            localStorage.setItem(LS_CATALOG_DEFAULT_QUESTION_TYPE, value);
          }
        } catch {
          /* ignore */
        }
      }

      return newFormData;
    });

    if (validationErrors[field]) {
      setValidationErrors((prev) => ({
        ...prev,
        [field]: false,
      }));
    }
  };

  const handleAnswerChoicesPaste = (e) => {
    if (trySatBankPasteFromClipboard(e)) return;
    const text = e.clipboardData?.getData('text/plain');
    const parsed = parseAnswerChoicesPaste(text);
    if (!parsed) return;
    e.preventDefault();
    setFormData((prev) => ({
      ...prev,
      answerChoices: {
        ...prev.answerChoices,
        ...parsed,
      },
    }));
    setValidationErrors((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(parsed)) {
        delete next[`answerChoice_${k}`];
      }
      return next;
    });
  };

  const handleAnswerChoiceChange = (choice, value) => {
    setFormData(prev => ({
      ...prev,
      answerChoices: {
        ...prev.answerChoices,
        [choice]: value
      }
    }));
    
    // Clear validation error for this answer choice when user starts typing
    const errorKey = `answerChoice_${choice}`;
    if (validationErrors[errorKey]) {
      setValidationErrors(prev => ({
        ...prev,
        [errorKey]: false
      }));
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    
    // Helper to detect if this is intended as a hidden question
    const isIntendedHiddenQuestion = () => {
      // Must have section, domain, and questionType
      if (!formData.section || !formData.domain || !formData.questionType) {
        return false;
      }
      
      // Check if all other fields are empty
      const passageTextEmpty = isPassageContentEmpty(formData.passageText, formData.passageImage);
      const questionTextEmpty = !formData.questionText || formData.questionText.trim() === '';
      const explanationEmpty = !formData.explanation || formData.explanation.trim() === '';
      
      // Check if all answer choices are empty
      const answerChoicesEmpty = !formData.answerChoices || 
        Object.values(formData.answerChoices).every(choice => !choice || String(choice).trim() === '');
      
      return passageTextEmpty && questionTextEmpty && 
             explanationEmpty && answerChoicesEmpty;
    };

    // Catalog admin: always require a full question (no legacy "hidden stub" rows).
    const isHidden = isGlobalCatalog ? false : isIntendedHiddenQuestion();
    
    // Validate form fields
    const errors = {};
    
    // Always validate section for all questions
    if (!formData.section) {
      errors.section = true;
    }
    
    // For Math section, domain and questionType are optional
    if (formData.section !== SAT_SECTIONS.MATH) {
      if (!formData.domain) {
        errors.domain = true;
      }
      if (!formData.questionType) {
        errors.questionType = true;
      }
    }

    if (isGlobalCatalog && !editingId) {
      if (!String(formData.questionBankItemId || '').trim()) {
        errors.questionBankItemId = true;
      }
    }
    
    // If not a hidden question, validate additional required fields
    if (!isHidden) {
      const passageEmpty = isPassageContentEmpty(formData.passageText, formData.passageImage);
      const questionEmpty = !String(formData.questionText || '').trim();

      if (formData.section === SAT_SECTIONS.MATH) {
        // Math: need passage/image or question text (not both)
        if (passageEmpty && questionEmpty) {
          errors.passageText = true;
          errors.questionText = true;
        }
      } else {
        if (passageEmpty) {
          errors.passageText = true;
        }
        if (questionEmpty) {
          errors.questionText = true;
        }
      }

      // For Math section, auto-fill empty answer choices with A, B, C, D
      if (formData.section === SAT_SECTIONS.MATH) {
        const choices = ['A', 'B', 'C', 'D'];
        choices.forEach((choice, index) => {
          if (!formData.answerChoices[choice] || String(formData.answerChoices[choice]).trim() === '') {
            formData.answerChoices[choice] = choice;
          }
        });
      } else {
        // For non-Math sections, check if any answer choice is empty
        const emptyChoices = Object.entries(formData.answerChoices)
          .filter(([key, value]) => !String(value ?? '').trim())
          .map(([key]) => key);
        
        if (emptyChoices.length > 0) {
          emptyChoices.forEach(choice => {
            errors[`answerChoice_${choice}`] = true;
          });
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    // Clear validation errors if validation passes
    setValidationErrors({});

    if (editingId) {
      // Perform the update operation immediately
      onUpdateQuestion(editingId, formData);
      
      // Play add/edit sound immediately
      if (addEditAudio && soundEnabled) {
        addEditAudio.currentTime = 0;
        addEditAudio.play().catch(error => {
        });
      }
      
      // Show animation and award points in the background
      awardPointsAndAnimate('EDIT_QUESTION').catch(error => {
        // Error handling
      });
      
      setEditingId(null);
      setOriginalFormData(null);
      setSelectedQuestionIndex(-1);
    } else {
      // Perform the add operation immediately
      onAddQuestion(formData);
      
      // Play add/edit sound immediately
      if (addEditAudio && soundEnabled) {
        addEditAudio.currentTime = 0;
        addEditAudio.play().catch(error => {
        });
      }
      
      // Show animation and award points in the background
      awardPointsAndAnimate('ADD_QUESTION').catch(error => {
        // Error handling
      });
    }

    // Only reset form if not in import mode
    if (!isImportMode) {
      setFormData(
        getFormDefaults({
          section: formData.section,
          domain: formData.domain,
          questionType: formData.questionType,
          difficulty: formData.difficulty,
          isBluebook: formData.isBluebook,
        })
      );
    }
  };

  const handleEdit = async (question, questionIndex = -1) => {
    setSelectedQuestionIndex(questionIndex);
    try {
      let loaded = { ...question };
      if (question.isPreviewOnly) {
        const row = isGlobalCatalog
          ? await fetchCatalogQuestionDetail(String(question.id))
          : await fetchUserQuestionDetail(String(question.id), { userId: user?.id });
        if (!row) {
          alert('Could not load this question. Check your connection and try again.');
          return;
        }
        loaded = row;
      }
      const hydrated = await hydrateQuestionImagesForQuestion(loaded);
      setEditingId(question.id);
      const questionData = {
        section: hydrated.section,
        domain: hydrated.domain,
        questionType: hydrated.questionType,
        passageText: hydrated.passageText,
        passageImage: hydrated.passageImage || null,
        passageImagePath: hydrated.passageImagePath || null,
        questionText: hydrated.questionText,
        answerChoices: hydrated.answerChoices || { A: '', B: '', C: '', D: '' },
        correctAnswer: hydrated.correctAnswer,
        explanation: hydrated.explanation,
        explanationImage: hydrated.explanationImage || null,
        explanationImagePath: hydrated.explanationImagePath || null,
        difficulty: hydrated.difficulty,
        questionBankItemId: hydrated.questionBankItemId ?? '',
        explanationVideoUrl: hydrated.explanationVideoUrl ?? '',
        isBluebook: hydrated.isBluebook ?? false,
      };
      setFormData(questionData);
      setOriginalFormData(questionData);
    } catch (e) {
      alert('Could not load this question. Check your connection and try again.');
    }
  };

  // Function to detect if form has changes
  const hasFormChanges = () => {
    if (!editingId || !originalFormData) return false;
    
    // Compare all form fields
    const fieldsToCompare = ['section', 'domain', 'questionType', 'passageText', 'passageImage', 'questionText', 'correctAnswer', 'explanation', 'explanationImage', 'difficulty', 'questionBankItemId', 'explanationVideoUrl', 'isBluebook'];
    
    for (let field of fieldsToCompare) {
      if (formData[field] !== originalFormData[field]) {
        return true;
      }
    }
    
    // Compare answer choices
    for (let choice of ['A', 'B', 'C', 'D']) {
      if (formData.answerChoices[choice] !== originalFormData.answerChoices[choice]) {
        return true;
      }
    }
    
    return false;
  };

  const handleDelete = async (id) => {
    // Perform the delete operation immediately
    onDeleteQuestion(id);
    
    // Play delete sound immediately
    if (deleteAudio && soundEnabled) {
      deleteAudio.currentTime = 0;
      deleteAudio.play().catch(error => {
      });
    }
    
    // Show animation and award points in the background
    awardPointsAndAnimate('DELETE_QUESTION').catch(error => {
    });
  };

  const generateRandomQuestion = () => {
    const sections = Object.values(SAT_SECTIONS);
    const randomSection = sections[Math.floor(Math.random() * sections.length)];
    const domains = getDomainOptions(randomSection);
    const questionTypes = getQuestionTypeOptions(randomSection);
    const difficulties = Object.values(DIFFICULTY_LEVELS);

    const samplePassages = {
      [SAT_SECTIONS.READING_WRITING]: [
        "The concept of artificial intelligence has evolved significantly since its inception in the 1950s. Early researchers believed that machines could be programmed to think like humans within a few decades. However, the complexity of human cognition proved far greater than initially anticipated. Today, AI systems excel in specific domains but still lack the general intelligence that characterizes human thinking.",
        "Climate change represents one of the most pressing challenges of our time. Rising global temperatures have led to melting ice caps, rising sea levels, and increasingly frequent extreme weather events. Scientists worldwide are working to develop innovative solutions, from renewable energy technologies to carbon capture systems, to mitigate the effects of climate change.",
        "The Renaissance period marked a significant transformation in European art, science, and culture. Artists like Leonardo da Vinci and Michelangelo revolutionized artistic techniques, while scientists such as Galileo challenged long-held beliefs about the universe. This period of intellectual awakening laid the foundation for modern scientific inquiry and artistic expression."
      ],
      [SAT_SECTIONS.MATH]: [
        "A company manufactures rectangular boxes with a length that is 3 inches more than the width and a height that is 2 inches less than the width. If the volume of the box is 60 cubic inches, we need to find the dimensions.",
        "In a coordinate plane, a parabola opens upward with its vertex at (-2, -8). The parabola passes through the point (1, 1). We need to determine the equation of this parabola and find where it intersects the x-axis.",
        "A population of bacteria doubles every 4 hours. If there are initially 500 bacteria in a culture, we need to model the growth and determine how many bacteria will be present after 24 hours."
      ]
    };

    const sampleQuestions = {
      [SAT_SECTIONS.READING_WRITING]: [
        "Which choice completes the text with the most logical and precise word or phrase?",
        "Based on the passage, what can be inferred about the author's perspective?",
        "The author most likely includes the information about early researchers to:",
        "Which choice provides the best evidence for the answer to the previous question?"
      ],
      [SAT_SECTIONS.MATH]: [
        "What are the dimensions of the box?",
        "What is the equation of the parabola?",
        "How many bacteria will be present after 24 hours?",
        "If the pattern continues, at what time will the population first exceed 10,000?"
      ]
    };

    const sampleAnswers = {
      [SAT_SECTIONS.READING_WRITING]: [
        ["remarkable", "significant", "ordinary", "questionable"],
        ["optimistic", "skeptical", "neutral", "confused"],
        ["provide context", "criticize their methods", "support their findings", "question their motives"],
        ["Lines 5-7", "Lines 12-15", "Lines 20-23", "Lines 28-30"]
      ],
      [SAT_SECTIONS.MATH]: [
        ["Width: 3 in, Length: 6 in, Height: 1 in", "Width: 4 in, Length: 7 in, Height: 2 in", "Width: 5 in, Length: 8 in, Height: 3 in", "Width: 2 in, Length: 5 in, Height: 0 in"],
        ["y = (x + 2)² - 8", "y = (x - 2)² + 8", "y = x² + 4x + 4", "y = x² - 4x - 4"],
        ["8,000 bacteria", "4,000 bacteria", "32,000 bacteria", "16,000 bacteria"],
        ["28 hours", "32 hours", "36 hours", "40 hours"]
      ]
    };

    const sampleExplanations = {
      [SAT_SECTIONS.READING_WRITING]: [
        "The context suggests that the development was noteworthy and important, making 'significant' the most appropriate choice.",
        "The author's tone throughout the passage indicates a balanced perspective on the topic.",
        "The mention of early researchers serves to establish the historical context for the current discussion.",
        "This section of the text directly supports the inference made in the previous question."
      ],
      [SAT_SECTIONS.MATH]: [
        "Let w = width. Then length = w + 3 and height = w - 2. Volume = w(w + 3)(w - 2) = 60. Solving gives w = 4.",
        "Using vertex form y = a(x - h)² + k with vertex (-2, -8) and point (1, 1), we can solve for a = 1.",
        "Using the formula P(t) = 500 × 2^(t/4), after 24 hours: P(24) = 500 × 2^6 = 500 × 64 = 32,000.",
        "Setting 500 × 2^(t/4) > 10,000 and solving: 2^(t/4) > 20, so t > 4 × log₂(20) ≈ 17.6 hours."
      ]
    };

    const passageIndex = Math.floor(Math.random() * samplePassages[randomSection].length);
    const answerSet = sampleAnswers[randomSection][passageIndex];
    const correctAnswerIndex = Math.floor(Math.random() * 4);
    const correctAnswer = ANSWER_CHOICES[correctAnswerIndex];

    setFormData(
      getFormDefaults({
        section: randomSection,
        domain: domains[Math.floor(Math.random() * domains.length)],
        questionType: questionTypes[Math.floor(Math.random() * questionTypes.length)],
        passageText: samplePassages[randomSection][passageIndex],
        passageImage: null,
        questionText: sampleQuestions[randomSection][passageIndex],
        answerChoices: {
          A: answerSet[0],
          B: answerSet[1],
          C: answerSet[2],
          D: answerSet[3],
        },
        correctAnswer: correctAnswer,
        explanation: sampleExplanations[randomSection][passageIndex],
        difficulty: difficulties[Math.floor(Math.random() * difficulties.length)],
      })
    );
  };

  const filteredQuestions = useMemo(() => {
    const immediateRaw = (searchTerm || searchQuery || '').trim();
    const immediateLower = immediateRaw.toLowerCase();

    const safeGetTime = (q) => {
      const val = q.createdAt || q.date || q.lastUpdated || 0;
      const t = new Date(val).getTime();
      return Number.isNaN(t) ? 0 : t;
    };

    const sortNewestFirst = (rows) =>
      [...rows].sort((a, b) => {
        const diff = safeGetTime(b) - safeGetTime(a);
        if (diff !== 0) return diff;
        if (typeof b.id === 'number' && typeof a.id === 'number') {
          return b.id - a.id;
        }
        return 0;
      });

    const applyHidden = (rows) =>
      immediateLower.includes('hidden') ? rows : rows.filter((q) => !q.hidden);

    let base = [...questionsArray];

    if (immediateRaw) {
      const idQuery = immediateRaw.replace(/^question\s*id\s*:\s*/i, '').trim();
      const cleanQuery = idQuery.replace(/[,\s]/g, '');
      if (/^[a-zA-Z0-9\-]+$/.test(cleanQuery) && idQuery.length >= 3) {
        const ids = idQuery.split(/[,\s]+/).filter((id) => id.trim());
        base =
          ids.length === 0
            ? base
            : base.filter((question) =>
                ids.some((rawId) => {
                  const searchId = rawId.trim().toLowerCase();
                  const questionId = question.id ? String(question.id).toLowerCase() : '';
                  const bankId = String(question.questionBankItemId || '').toLowerCase();
                  return (
                    (questionId && questionId.includes(searchId)) ||
                    (bankId && (bankId === searchId || bankId.includes(searchId)))
                  );
                }),
              );
        return sortNewestFirst(applyHidden(base));
      }
    }

    const localPool = immediateRaw ? filterPreviewsByLocalNeedle(base, immediateRaw) : base;
    const pool =
      immediateRaw.length >= 3 && deepRows !== null ? deepRows : localPool;

    return sortNewestFirst(applyHidden(pool));
  }, [questionsArray, searchQuery, searchTerm, deepRows, debouncedTerm]);

  // Prepare questions for AnimatedList - use useMemo for performance and currentTime dependency
  const questionItems = useMemo(() => {
    return filteredQuestions.map((question) => {
      const previewLine =
        (question.previewText && String(question.previewText).trim()) ||
        `${[question.domain, question.questionType].filter(Boolean).join(' · ')}`.trim() ||
        'Question';

      const hiddenIndicator = question.hidden ? ' 🔒' : '';

      const timeStamp =
        question.createdAt || question.lastUpdated
          ? ` • ${formatRelativeTime(question.createdAt || question.lastUpdated)}`
          : '';

      return {
        text: `${question.section} | ${previewLine}${hiddenIndicator}${timeStamp}`,
        question,
      };
    });
  }, [filteredQuestions, currentTime]);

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
    });
  };

  const handleQuestionSelect = (item, index) => {
    if (isImportMode) {
      setShowImportWarning(true);
      return;
    }
    
    const selectedQuestion = item.question || filteredQuestions[index];
    
    if (bulkSelectionMode) {
      // In bulk selection mode, toggle selection instead of editing
      handleQuestionSelection(selectedQuestion.id);
    } else {
      // Normal mode - edit the question
      handleEdit(selectedQuestion, index);
    }
  };

  // Custom render function for question items with copy ID button
  const renderQuestionItem = (item, index, { isSelected, isHovered, isBulkSelected, className }) => {
    const question = item.question;
    return (
      <div className={`item ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''} ${isBulkSelected ? 'bulk-selected' : ''} ${className} flex items-center justify-between group`}>
        <p className="item-text flex-1">{item.text}</p>
        {enableCopyId && (
          <button
            onClick={(e) => handleCopyId(question.id, e)}
            className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 ml-2 p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            title="Copy Question ID"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </button>
        )}
      </div>
    );
  };

  // Bulk selection handlers
  const handleBulkSelectionToggle = () => {
    setBulkSelectionMode(!bulkSelectionMode);
    if (bulkSelectionMode) {
      setSelectedQuestions(new Set());
    }
  };

  const handleQuestionSelection = (questionId) => {
    const newSelected = new Set(selectedQuestions);
    if (newSelected.has(questionId)) {
      newSelected.delete(questionId);
    } else {
      newSelected.add(questionId);
    }
    setSelectedQuestions(newSelected);
  };

  const handleSelectAll = () => {
    const allIds = filteredQuestions.map(q => q.id);
    setSelectedQuestions(new Set(allIds));
  };

  const handleSelectNone = () => {
    setSelectedQuestions(new Set());
  };

  const handleBulkDelete = async () => {
    if (selectedQuestions.size === 0) return;
    
    const confirmed = window.confirm(
      `Are you sure you want to delete ${selectedQuestions.size} selected question${selectedQuestions.size > 1 ? 's' : ''}? This action cannot be undone.`
    );
    
    if (!confirmed) return;

    try {
      const deleteIds = Array.from(selectedQuestions);
      const deleteCount = deleteIds.length;

      // Play delete sound immediately
      if (deleteAudio && soundEnabled) {
        deleteAudio.currentTime = 0;
        deleteAudio.play().catch(error => {
        });
      }

      // Perform bulk deletion immediately
      if (onBulkDeleteQuestions) {
        onBulkDeleteQuestions(deleteIds);
      } else {
        // Fallback: delete sequentially
        for (const qid of deleteIds) {
          onDeleteQuestion(qid);
        }
      }

      // Clear selection state & exit bulk mode immediately
      setSelectedQuestions(new Set());
      setBulkSelectionMode(false);

      // Show animation and award points in the background
      const totalDeducted = POINTS_CONFIG.DELETE_QUESTION * deleteCount; // negative value
      setPointsAnimation({
        show: true,
        points: totalDeducted,
        action: 'DELETE_QUESTION'
      });

      // Deduct points in backend silently in the background
      if (user?.id) {
        for (let i = 0; i < deleteCount; i++) {
          try {
            awardPoints(user.id, 'DELETE_QUESTION').catch(err => {
            });
          } catch (err) {
          }
        }
      }
    } catch (error) {
      alert('Error deleting questions. Please try again.');
    }
  };

  // Advanced CSV cleaning and parsing
  const cleanCSV = (csvString) => {
    // First, parse the CSV respecting quotes
    const parseCSV = (csvString) => {
      const result = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < csvString.length; i++) {
        const char = csvString[i];
        
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      
      result.push(current.trim());
      
      // Strip quotes from beginning and end of each field
      return result.map(field => {
        if (field.startsWith('"') && field.endsWith('"')) {
          return field.slice(1, -1);
        }
        return field;
      });
    };

    // Normalize section
    const normalizeSection = (input) => {
      const sectionOptions = Object.values(SAT_SECTIONS);
      const match = fuzzyChoose(input, sectionOptions, 0.3);
      return match || SAT_SECTIONS.READING_WRITING;
    };

    // Normalize domain
    const normalizeDomain = (input, section) => {
      const domainOptions = section === SAT_SECTIONS.MATH
        ? Object.values(MATH_DOMAINS)
        : [...Object.values(READING_WRITING_DOMAINS), ...Object.values(MATH_DOMAINS)];
      const match = fuzzyChoose(input, domainOptions, 0.35);
      return match || (section === SAT_SECTIONS.MATH ? 'Algebra' : 'Information and Ideas');
    };

    // Normalize question type
    const normalizeQuestionType = (input) => {
      // Re-usable cleaner for stray control characters
      const scrub = (str = '') =>
        str.replace(/[\u0000-\u001F\u007F-\u009F]/g, '') // remove all C0 / C1 control chars
           .replace(/\s+/g, ' ')                           // collapse whitespace
           .trim();

      // Map pasted College Board labels to our internal question-type names.
      const typeMap = {
        // Reading and Writing question types - Information and Ideas
        'main idea': 'Main Idea',
        'inference': 'Inferences',  // Map to plural form as defined in data.js
        'inferences': 'Inferences', // Keep plural form
        'supporting evidence': 'Supporting Evidence',
        'detail': 'Detail',
        'central ideas and details': 'Central Ideas and Details',
        'command of evidence': 'Command of Evidence',
        
        // Reading and Writing question types - Craft and Structure
        'words in context': 'Words in Context',
        'text structure': 'Text Structure',
        'text structure and purpose': 'Text Structure and Purpose',
        'purpose': 'Purpose',
        'cross-text connections': 'Cross-Text Connections',
        'structure and purpose': 'Structure and Purpose',
        
        // Reading and Writing question types - Expression of Ideas
        'rhetorical synthesis': 'Rhetorical Synthesis',
        'transitions': 'Transitions',
        'conciseness': 'Conciseness',
        'precision': 'Precision',
        'modifier placement': 'Modifier Placement',
        'logical comparison': 'Logical Comparison',
        
        // Reading and Writing question types - Standard English Conventions
        'punctuation': 'Punctuation',
        'sentence boundaries': 'Sentence Boundaries',
        'verb tense and agreement': 'Verb Tense and Agreement',
        'pronouns and modifiers': 'Pronouns and Modifiers',
        'punctuation usage': 'Punctuation Usage',
        'boundaries': 'Boundaries',  // Match data.js exactly
        'form structure and sense': 'Form, Structure, and Sense',  // Match data.js exactly
        
        // Math question types - Algebra
        'linear equations': 'Linear equations in one variable',  // Match data.js exactly
        'linear functions': 'Linear functions',
        'linear equations in two variables': 'Linear equations in two variables',
        'systems of two linear equations in two variables': 'Systems of two linear equations in two variables',
        'linear inequalities in one or two variables': 'Linear inequalities in one or two variables',
        'inequalities': 'Linear inequalities in one or two variables',
        'systems of equations': 'Systems of two linear equations in two variables',
        'linear/quadratic equations': 'Linear equations in one variable',
        
        // Math question types - Advanced Math
        'quadratics': 'Nonlinear functions',
        'rational expressions': 'Equivalent expressions',
        'radical equations': 'Nonlinear equations in one variable and systems of equations in two variables',
        'functions': 'Nonlinear functions',
        'nonlinear functions': 'Nonlinear functions',
        'nonlinear equations': 'Nonlinear equations in one variable and systems of equations in two variables',
        'equivalent expressions': 'Equivalent expressions',
        
        // Math question types - Problem Solving and Data Analysis
        'ratios and proportions': 'Ratios, rates, proportional relationships, and units',
        'unit conversions': 'Ratios, rates, proportional relationships, and units',
        'data interpretation': 'One-variable data: Distributions and measures of center and spread',
        'statistics': 'One-variable data: Distributions and measures of center and spread',
        'percentages': 'Percentages',
        'probability': 'Probability and conditional probability',
        'scatterplots': 'Two-variable data: Models and scatterplots',
        'inference from sample statistics': 'Inference from sample statistics and margin of error',
        'evaluating statistical claims': 'Evaluating statistical claims: Observational studies and experiments',
        
        // Math question types - Geometry and Trigonometry
        'angles': 'Lines, angles, and triangles',
        'circles': 'Circles',
        'area/volume': 'Area and volume',
        'trigonometric functions': 'Right triangles and trigonometry',
        'geometry': 'Lines, angles, and triangles',
        'trigonometry': 'Right triangles and trigonometry',
        'right triangles': 'Right triangles and trigonometry',
        'lines angles and triangles': 'Lines, angles, and triangles',
        'area and volume': 'Area and volume',
        
        // Additional mappings for common variations
        'linear': 'Linear equations in one variable',
        'quadratic': 'Nonlinear functions',
        'ratio': 'Ratios, rates, proportional relationships, and units',
        'proportion': 'Ratios, rates, proportional relationships, and units',
        'data': 'One-variable data: Distributions and measures of center and spread',
        'statistical': 'One-variable data: Distributions and measures of center and spread',
        'geometric': 'Lines, angles, and triangles',
        'trig': 'Right triangles and trigonometry',
        'trigonometric': 'Right triangles and trigonometry',
        'word': 'Words in Context',
        'context': 'Words in Context',
        'sentence': 'Boundaries',
        'boundary': 'Boundaries',
        'verb': 'Form, Structure, and Sense',
        'agreement': 'Form, Structure, and Sense',
        'pronoun': 'Form, Structure, and Sense',
        'modifier': 'Form, Structure, and Sense',
        'transition': 'Transitions',
        'synthesis': 'Rhetorical Synthesis',
        'rhetorical': 'Rhetorical Synthesis',
        'main': 'Main Idea',
        'idea': 'Main Idea',
        'evidence': 'Supporting Evidence',
        'supporting': 'Supporting Evidence',
        'structure': 'Text Structure',
        'text': 'Text Structure',
        'cross': 'Cross-Text Connections',
        'connection': 'Cross-Text Connections',
        'command evidence': 'Command of Evidence',
      };
      
      // Prepare lower-cased, cleaned version once
      const clean = scrub(input).toLowerCase().replace(/[^a-z\s-]/g, '').trim();
      
      // First try exact match
      if (typeMap[clean]) {
        return typeMap[clean];
      }
      
      // Try plural stripping (e.g. "inferences" → "inference")
      if (clean.endsWith('s')) {
        const singular = clean.slice(0, -1);
        if (typeMap[singular]) {
          return typeMap[singular];
        }
      }
      
      // Try keyword matching for complex phrases
      if (clean.includes('command of evidence')) {
        return 'Command of Evidence';
      }
      
      if (clean.includes('text structure') && clean.includes('purpose')) {
        return 'Text Structure and Purpose';
      }
      
      if (clean.includes('cross-text')) {
        return 'Cross-Text Connections';
      }
      
      if (clean.includes('central ideas')) {
        return 'Central Ideas and Details';
      }
      
      if (clean.includes('words in context')) {
        return 'Words in Context';
      }
      
      if (clean.includes('inference')) {
        return 'Inference';
      }
      
      // ------------------ Generic fuzzy matching (re-uses helper) ------------------
      const candidates = [...new Set(Object.values(typeMap))];
      const fuzzy = fuzzyChoose(clean, candidates, 0.3); // slightly more forgiving threshold
      if (fuzzy) {
        return fuzzy;
      }
      
      // Fallback
      return 'Words in Context';
    };

    // Normalize difficulty
    const normalizeDifficulty = (input) => {
      const clean = (input || '').toLowerCase().replace(/[^a-z]/g, '').trim();
      
      const difficultyMap = {
        'easy': 'Easy',
        'ez': 'Easy',
        'eazy': 'Easy',
        'easyyy': 'Easy',
        'medium': 'Medium',
        'med': 'Medium',
        'meh': 'Medium',
        'hard': 'Hard',
        'hrd': 'Hard',
        'difficult': 'Hard'
      };
      
      return difficultyMap[clean] || 'Medium';
    };

    try {
      const rawValues = parseCSV(csvString);
      
      // Support both hidden questions (3 fields) and complete questions (11+ fields)
      if (rawValues.length < 3) {
        throw new Error(`CSV must have at least 3 fields for hidden questions or 11+ fields for complete questions. Found ${rawValues.length} fields.`);
      }

      // Extract required fields (always present)
      const rawSection = rawValues[0];
      const rawDomain = rawValues[1];
      const rawQuestionType = rawValues[2];
      
      const normalizedSection = normalizeSection(rawSection);
      const normalizedDomain = normalizeDomain(rawDomain, normalizedSection);
      const normalizedQuestionType = normalizeQuestionType(rawQuestionType);
      
      // If only 3 fields provided, create hidden question
      if (rawValues.length === 3) {
        return {
          section: normalizedSection,
          domain: normalizedDomain,
          questionType: normalizedQuestionType,
          passageText: '',
          questionText: '',
          answerChoices: { A: '', B: '', C: '', D: '' },
          correctAnswer: 'A',
          explanation: '',
          explanationImage: null,
          difficulty: DIFFICULTY_LEVELS.MEDIUM
        };
      }

      // For complete questions, require at least 11 fields
      if (rawValues.length < 11) {
        throw new Error(`CSV must have at least 11 fields for complete questions. Found ${rawValues.length} fields.`);
      }

      // Extract remaining values for complete questions
      const [, , , rawPassage, rawQuestion, rawA, rawB, rawC, rawD, rawCorrect, rawExplanation, rawDifficulty] = rawValues;
      
      const normalizedDifficulty = normalizeDifficulty(rawDifficulty);
      
      // Validate correct answer
      const correct = (rawCorrect || 'A').toUpperCase().replace(/[^ABCD]/g, 'A');
      
      // Extract image data and text from passage content
      let passageText = rawPassage || '';
      let passageImage = null;
      let passageImagePath = null;
      
      // Check for image data markers
      const imageMarker = '[IMAGE_DATA]';
      const imageEndMarker = '[/IMAGE_DATA]';
      
      if (passageText.includes(imageMarker) && passageText.includes(imageEndMarker)) {
        const imageStartIndex = passageText.indexOf(imageMarker);
        const imageEndIndex = passageText.indexOf(imageEndMarker) + imageEndMarker.length;
        
        // Extract image data
        const imageDataWithMarkers = passageText.substring(imageStartIndex, imageEndIndex);
        const imageData = imageDataWithMarkers.replace(imageMarker, '').replace(imageEndMarker, '');
        
        // Validate that it's a proper data URL
        if (imageData.startsWith('data:image/')) {
          passageImage = imageData;
        } else if (/^(users|catalog)\//i.test(imageData)) {
          passageImagePath = imageData;
        } else if (/^https?:\/\//i.test(imageData)) {
          passageImage = imageData;
        }
        
        // Remove image data from passage text
        passageText = passageText.substring(0, imageStartIndex) + passageText.substring(imageEndIndex);
        passageText = passageText.trim();
      }

      // Extract image data and text from explanation content
      let explanationText = rawExplanation || '';
      let explanationImage = null;
      let explanationImagePath = null;
      
      if (explanationText.includes(imageMarker) && explanationText.includes(imageEndMarker)) {
        const imageStartIndex = explanationText.indexOf(imageMarker);
        const imageEndIndex = explanationText.indexOf(imageEndMarker) + imageEndMarker.length;
        
        // Extract image data
        const imageDataWithMarkers = explanationText.substring(imageStartIndex, imageEndIndex);
        const imageData = imageDataWithMarkers.replace(imageMarker, '').replace(imageEndMarker, '');
        
        // Validate that it's a proper data URL
        if (imageData.startsWith('data:image/')) {
          explanationImage = imageData;
        } else if (/^(users|catalog)\//i.test(imageData)) {
          explanationImagePath = imageData;
        } else if (/^https?:\/\//i.test(imageData)) {
          explanationImage = imageData;
        }
        
        // Remove image data from explanation text
        explanationText = explanationText.substring(0, imageStartIndex) + explanationText.substring(imageEndIndex);
        explanationText = explanationText.trim();
      }
      
      return {
        section: normalizedSection,
        domain: normalizedDomain,
        questionType: normalizedQuestionType,
        passageText: passageText,
        passageImage: passageImage,
        passageImagePath: passageImagePath,
        questionText: rawQuestion || '',
        answerChoices: {
          A: rawA || '',
          B: rawB || '',
          C: rawC || '',
          D: rawD || ''
        },
        correctAnswer: correct,
        explanation: explanationText,
        explanationImage: explanationImage,
        explanationImagePath: explanationImagePath,
        difficulty: normalizedDifficulty
      };
      
    } catch (error) {
      throw new Error(`CSV parsing error: ${error.message}`);
    }
  };

  // CSV parsing and form filling
  const handleCsvFill = () => {
    setCsvError('');
    
    try {
      // Apply exclamation-to-comma conversion for single CSV entries
      const processedCsvInput = convertExclamationToComma(csvInput);
      const cleanedData = cleanCSV(processedCsvInput);
      
      setFormData(cleanedData);
      setShowCsvModal(false);
      setCsvInput('');
      
    } catch (error) {
      setCsvError(error.message);
    }
  };

  // Convert exclamation marks back to commas for display
  const convertExclamationToComma = (text) => {
    if (!text) return text;
    return text.replace(/!/g, ',');
  };

  // Validate CSV format before processing
  const validateCSVFormat = (csvString) => {
    const lines = csvString.trim().split('\n').filter(line => line.trim() !== '');
    const issues = [];
    
    for (let i = 0; i < lines.length; i++) {
      const lineNumber = i + 1;
      const line = lines[i].trim();
      
      if (!line) continue;
      
      // Count fields properly (respecting quotes)
      let fieldCount = 0;
      let inQuotes = false;
      
      for (let j = 0; j < line.length; j++) {
        const char = line[j];
        
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          fieldCount++;
        }
      }
      fieldCount++; // Count the last field
      
      // Support both hidden questions (3 fields) and complete questions (11+ fields)
      if (fieldCount < 3) {
        const preview = line.length > 50 ? line.substring(0, 50) + '...' : line;
        issues.push(`Line ${lineNumber}: Insufficient fields (${fieldCount}). Expected 3 for hidden questions or 11+ for complete questions. Preview: "${preview}"`);
      } else if (fieldCount > 3 && fieldCount < 11) {
        const preview = line.length > 50 ? line.substring(0, 50) + '...' : line;
        issues.push(`Line ${lineNumber}: Incomplete fields (${fieldCount}). Expected either 3 for hidden questions or 11+ for complete questions. Preview: "${preview}"`);
      } else if (fieldCount > 12) {
        const preview = line.length > 50 ? line.substring(0, 50) + '...' : line;
        issues.push(`Line ${lineNumber}: Too many fields (${fieldCount}). Maximum 12 fields allowed. Preview: "${preview}"`);
      }
    }
    
    return issues;
  };

  // Parse multiple questions from CSV
  const parseMultipleQuestionsFromCSV = (csvString) => {
    // First convert exclamation marks to commas in the CSV string
    const processedCsvString = convertExclamationToComma(csvString);
    const lines = processedCsvString.trim().split('\n').filter(line => line.trim() !== '');
    const questions = [];
    
    // Helper function to count fields properly (respecting quotes)
    const countFields = (line) => {
      let count = 0;
      let inQuotes = false;
      let current = '';
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          count++;
          current = '';
        } else {
          current += char;
        }
      }
      
      // Count the last field
      count++;
      return count;
    };
    
    for (let i = 0; i < lines.length; i++) {
      const lineNumber = i + 1;
      const line = lines[i].trim();
      
      // Skip empty lines
      if (!line) continue;
      
      try {
        const questionData = cleanCSV(line);
        questions.push(questionData);
      } catch (error) {
        // Provide more detailed error information
        const fieldCount = countFields(line);
        
        // Support both hidden questions (3 fields) and complete questions (11+ fields)
        if (fieldCount < 3) {
          const preview = line.length > 100 ? line.substring(0, 100) + '...' : line;
          throw new Error(`Line ${lineNumber}: Insufficient question data. Found ${fieldCount} fields, expected 3 for hidden questions or 11+ for complete questions. Preview: "${preview}"`);
        } else if (fieldCount > 3 && fieldCount < 11) {
          const preview = line.length > 100 ? line.substring(0, 100) + '...' : line;
          throw new Error(`Line ${lineNumber}: Incomplete question data. Found ${fieldCount} fields, expected either 3 for hidden questions or 11+ for complete questions. Preview: "${preview}"`);
        } else {
          throw new Error(`Line ${lineNumber}: ${error.message}`);
        }
      }
    }
    
    if (questions.length === 0) {
      throw new Error('No valid questions found in CSV. Please check your format and ensure each line has all required fields.');
    }
    

    
    return questions;
  };

  // Handle multi-question CSV import
  const handleMultiQuestionCsvImport = () => {
    setCsvError('');
    
    try {
      // First validate the CSV format
      const validationIssues = validateCSVFormat(csvInput);
      if (validationIssues.length > 0) {
        setCsvError(`CSV Format Issues:\n${validationIssues.join('\n')}`);
        return;
      }
      
      const questions = parseMultipleQuestionsFromCSV(csvInput);
      
      if (questions.length === 1) {
        // Single question - use existing flow
        setFormData(questions[0]);
        setShowCsvModal(false);
        setCsvInput('');
      } else {
        // Multiple questions - start import mode
        setCsvQuestions(questions);
        setCurrentQuestionIndex(0);
        setFormData(questions[0]);
        setIsImportMode(true);
        setImportProgress({ total: questions.length, completed: 0 });
        setEditedQuestions({}); // Initialize edited questions state
        setShowCsvModal(false);
        setCsvInput('');
      }
      
    } catch (error) {
      setCsvError(error.message);
    }
  };

  // Handle next question in import mode
  const handleNextQuestion = async () => {
    // If we are already finalising, ignore subsequent clicks
    if (isFinalizingImport) return;

    try {
      // Helper to detect if this is intended as a hidden question
      const isIntendedHiddenQuestion = () => {
        // Must have section, domain, and questionType
        if (!formData.section || !formData.domain || !formData.questionType) {
          return false;
        }
        
        // Check if all other fields are empty
        const passageTextEmpty = isPassageContentEmpty(formData.passageText, formData.passageImage);
        const questionTextEmpty = !formData.questionText || formData.questionText.trim() === '';
        const explanationEmpty = !formData.explanation || formData.explanation.trim() === '';
        
        // Check if all answer choices are empty
        const allAnswerChoicesEmpty = Object.values(formData.answerChoices).every(choice => 
          !choice || String(choice).trim() === ''
        );
        
        return passageTextEmpty && questionTextEmpty && explanationEmpty && allAnswerChoicesEmpty;
      };

      // Check if this is a hidden question
      const isHidden = isIntendedHiddenQuestion();
      
      // Validate the current question without adding it
      const errors = {};
      
      // Always validate section and domain for all questions
      if (!formData.section) {
        errors.section = true;
      }
      if (!formData.domain) {
        errors.domain = true;
      }
      
      // Validate questionType only for Reading & Writing questions
      if (formData.section === SAT_SECTIONS.READING_WRITING && (!formData.questionType || String(formData.questionType).trim() === '')) {
        errors.questionType = true;
      }
      
      // If not a hidden question, validate additional required fields
      if (!isHidden) {
        const passageEmpty = isPassageContentEmpty(formData.passageText, formData.passageImage);
        const questionEmpty = !String(formData.questionText || '').trim();

        if (formData.section === SAT_SECTIONS.MATH) {
          if (passageEmpty && questionEmpty) {
            errors.passageText = true;
            errors.questionText = true;
          }
        } else {
          if (passageEmpty) {
            errors.passageText = true;
          }
          if (questionEmpty) {
            errors.questionText = true;
          }
        }

        // For Math section, auto-fill empty answer choices with A, B, C, D
        if (formData.section === SAT_SECTIONS.MATH) {
          const choices = ['A', 'B', 'C', 'D'];
          choices.forEach((choice, index) => {
            if (!formData.answerChoices[choice] || String(formData.answerChoices[choice]).trim() === '') {
              formData.answerChoices[choice] = choice;
            }
          });
        } else {
          // For non-Math sections, check if any answer choice is empty
          const emptyChoices = Object.entries(formData.answerChoices)
            .filter(([key, value]) => !String(value ?? '').trim())
            .map(([key]) => key);
          
          if (emptyChoices.length > 0) {
            emptyChoices.forEach(choice => {
              errors[`answerChoice_${choice}`] = true;
            });
          }
        }
      }

      // If there are validation errors, set them and return
      if (Object.keys(errors).length > 0) {
        setValidationErrors(errors);
        return;
      }

      // Clear validation errors if validation passes or if hidden question
      setValidationErrors({});

      // Save current question's edits before moving to next
      setEditedQuestions(prev => ({
        ...prev,
        [currentQuestionIndex]: { ...formData }
      }));

      // Then move to next question
      const nextIndex = currentQuestionIndex + 1;
      
      if (nextIndex < csvQuestions.length) {
        // Add the current question to the collection and move to next
        setImportedQuestions(prev => [...prev, { ...formData }]);
        setCurrentQuestionIndex(nextIndex);
        
        // Load the next question, using edited version if available
        const nextQuestion = editedQuestions[nextIndex] || csvQuestions[nextIndex];
        setFormData(nextQuestion);
        setImportProgress(prev => ({ ...prev, completed: prev.completed + 1 }));
      } else {
        // Import complete - this is the last question
        // 1) Validate: Check if current form data (last question) has required question type
        if (formData.section === SAT_SECTIONS.READING_WRITING && (!formData.questionType || String(formData.questionType).trim() === '')) {
          alert('Please set a Question Type for this Reading & Writing question before finishing.');
          return; // Stop here, don't proceed with import
        }
        
        // 2) Validate: Check all previously collected questions
        const currentImportedQuestions = importedQuestions || [];
        const missingEnglishTypeIndex = currentImportedQuestions.findIndex(q => 
          q && q.section === SAT_SECTIONS.READING_WRITING && (!q.questionType || String(q.questionType).trim() === '')
        );
        if (missingEnglishTypeIndex !== -1) {
          alert('Please set a Question Type for all Reading & Writing (English) questions before finishing.\nTaking you to the first one that needs it.');
          setCurrentQuestionIndex(missingEnglishTypeIndex);
          setFormData(currentImportedQuestions[missingEnglishTypeIndex]);
          return; // Stop here, don't proceed with import
        }
        
        // Prevent duplicate submissions while finalization is in progress
        setIsFinalizingImport(true);
        
        // Get the current imported questions and add the final one
        setImportedQuestions(prev => {
          const finalQuestions = [...prev, { ...formData }];
          // Add all questions to the database
          onAddQuestion(finalQuestions);
          
          // Reset import state
          setIsImportMode(false);
          setCsvQuestions([]);
          setCurrentQuestionIndex(0);
          setImportProgress({ total: 0, completed: 0 });
          setEditedQuestions({}); // Clear edited questions state
          
          // Clear the form so last question info isn't left behind
          setFormData(getFormDefaults());
          
          // Show completion message
          setPointsAnimation({
            show: true,
            points: finalQuestions.length * 10, // 10 points per question
            action: 'BULK_IMPORT'
          });
          
          // Reset the finalising flag after state updates flush
          setTimeout(() => setIsFinalizingImport(false), 3000);
          return []; // Clear the collection
        });
      }
    } catch (error) {
    }
  };

  // Move to previous question during import
  const handlePrevQuestion = () => {
    if (!isImportMode) return;
    
    // Save current question's edits before moving back
    setEditedQuestions(prev => ({
      ...prev,
      [currentQuestionIndex]: { ...formData }
    }));
    
    const prevIndex = currentQuestionIndex - 1;
    if (prevIndex >= 0) {
      // Remove the current question from importedQuestions since we're going back to review it
      setImportedQuestions(prev => prev.slice(0, -1));
      
      // Decrement the completed count since we're going back
      setImportProgress(prev => ({ ...prev, completed: Math.max(0, prev.completed - 1) }));
      
      setCurrentQuestionIndex(prevIndex);
      
      // Load the previous question, using edited version if available
      const prevQuestion = editedQuestions[prevIndex] || csvQuestions[prevIndex];
      setFormData(prevQuestion);
    }
  };

  // Skip current question in import mode
  const handleSkipQuestion = () => {
    // Validate the current question before skipping
    const errors = {};
    
    // Always validate section and domain for all questions
    if (!formData.section) {
      errors.section = true;
    }
    if (!formData.domain) {
      errors.domain = true;
    }
    
    // Validate questionType only for Reading & Writing questions
    if (formData.section === SAT_SECTIONS.READING_WRITING && (!formData.questionType || String(formData.questionType).trim() === '')) {
      errors.questionType = true;
    }
    
    // If there are validation errors, set them and return
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }
    
    // Clear validation errors if validation passes
    setValidationErrors({});
    
    // Save current question's edits before skipping
    setEditedQuestions(prev => ({
      ...prev,
      [currentQuestionIndex]: { ...formData }
    }));
    
    const nextIndex = currentQuestionIndex + 1;
    
    if (nextIndex < csvQuestions.length) {
      // Add the current question to the collection and move to next
      setImportedQuestions(prev => [...prev, { ...formData }]);
      setCurrentQuestionIndex(nextIndex);
      
      // Load the next question, using edited version if available
      const nextQuestion = editedQuestions[nextIndex] || csvQuestions[nextIndex];
      setFormData(nextQuestion);
      setImportProgress(prev => ({ ...prev, completed: prev.completed + 1 }));
          } else {
        // Import complete - this is the last question
        // 1) Validate: Check if current form data (last question) has required question type
        if (formData.section === SAT_SECTIONS.READING_WRITING && (!formData.questionType || String(formData.questionType).trim() === '')) {
          alert('Please set a Question Type for this Reading & Writing question before finishing.');
          return; // Stop here, don't proceed with import
        }
        
        // 2) Validate: Check all previously collected questions
        const currentImportedQuestions = importedQuestions || [];
        const missingEnglishTypeIndex = currentImportedQuestions.findIndex(q => 
          q && q.section === SAT_SECTIONS.READING_WRITING && (!q.questionType || String(q.questionType).trim() === '')
        );
        if (missingEnglishTypeIndex !== -1) {
          alert('Please set a Question Type for all Reading & Writing (English) questions before finishing.\nTaking you to the first one that needs it.');
          setCurrentQuestionIndex(missingEnglishTypeIndex);
          setFormData(currentImportedQuestions[missingEnglishTypeIndex]);
          return; // Stop here, don't proceed with import
        }
        
        // Get the current imported questions and add the final one
        setImportedQuestions(prev => {
          const finalQuestions = [...prev, { ...formData }];
        // Add all questions to the database
        onAddQuestion(finalQuestions);
        
        // Reset import state
        setIsImportMode(false);
        setCsvQuestions([]);
        setCurrentQuestionIndex(0);
        setImportProgress({ total: 0, completed: 0 });
        setEditedQuestions({}); // Clear edited questions state
        
        // Clear the form so last question info isn't left behind
        setFormData(getFormDefaults());
        
        // Show completion message
        setPointsAnimation({
          show: true,
          points: finalQuestions.length * 10, // 10 points per question
          action: 'BULK_IMPORT'
        });
        
        return []; // Clear the collection
      });
    }
  };

  // Cancel import mode
  const handleCancelImport = () => {
    setShowCancelImportConfirm(true);
  };

  // Confirm cancel import and remove added questions
  const handleConfirmCancelImport = () => {
    // Since questions are collected but not added until import is complete,
    // we just need to clear the collection and reset state
    setIsImportMode(false);
    setCsvQuestions([]);
    setCurrentQuestionIndex(0);
    setImportProgress({ total: 0, completed: 0 });
    setImportedQuestions([]);
    setEditedQuestions({}); // Clear edited questions state
    setShowCancelImportConfirm(false);
    
    // Reset form
    setFormData(getFormDefaults());
  };

  // Import all parsed CSV questions at once without stepping through one by one
  const handleImportAllNow = async () => {
    if (!isImportMode || isBulkImporting) return;
    try {
      setIsBulkImporting(true);

      // Merge current form edits + any edited questions + original CSV
      const finalQuestions = (Array.isArray(csvQuestions) ? csvQuestions : []).map((original, index) => {
        if (index === currentQuestionIndex) {
          return { ...formData };
        }
        if (editedQuestions && editedQuestions[index]) {
          return { ...editedQuestions[index] };
        }
        return { ...original };
      });

      // Minimal autofill for RW questions missing questionType to avoid validation blockers
      const normalizedQuestions = finalQuestions.map(q => {
        const isEnglish = (q.section || '') === SAT_SECTIONS.READING_WRITING;
        const hasType = (q.questionType || '').trim().length > 0;
        return isEnglish && !hasType ? { ...q, questionType: 'General' } : q;
      });

      // Persist all questions in a single call
      await onAddQuestion(normalizedQuestions);

      // Reset import state
      setIsImportMode(false);
      setCsvQuestions([]);
      setCurrentQuestionIndex(0);
      setImportProgress({ total: 0, completed: 0 });
      setEditedQuestions({});
      setImportedQuestions([]);

      // Clear the form
      setFormData(getFormDefaults());

      // Points animation
      setPointsAnimation({
        show: true,
        points: normalizedQuestions.length * 10,
        action: 'BULK_IMPORT'
      });
    } catch (error) {
      alert('Failed to import all questions at once. Please try again.');
    } finally {
      setIsBulkImporting(false);
    }
  };

  // Handle image paste in passage
  const handlePassagePaste = (e) => {
    if (trySatBankPasteFromClipboard(e)) return;
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.indexOf('image') !== -1) {
          const file = item.getAsFile();
          const reader = new FileReader();
          reader.onload = (event) => {
            // Keep existing text and add image
            setFormData(prev => ({ 
              ...prev, 
              passageImage: event.target.result,
              passageImagePath: null,
              // Don't clear passageText - allow both text and image
            }));
          };
          reader.readAsDataURL(file);
          e.preventDefault();
          return;
        }
      }
    }
  };

  // Remove passage image
  const handleRemovePassageImage = () => {
    setFormData(prev => ({ ...prev, passageImage: null, passageImagePath: null }));
  };

  // Handle image paste in explanation
  const handleExplanationPaste = (e) => {
    if (trySatBankPasteFromClipboard(e)) return;
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.indexOf('image') !== -1) {
          const file = item.getAsFile();
          const reader = new FileReader();
          reader.onload = (event) => {
            // Keep existing text and add image
            setFormData(prev => ({ 
              ...prev, 
              explanationImage: event.target.result,
              explanationImagePath: null,
              // Don't clear explanation text - allow both text and image
            }));
          };
          reader.readAsDataURL(file);
          e.preventDefault();
          return;
        }
      }
    }
  };

  // Remove explanation image
  const handleRemoveExplanationImage = () => {
    setFormData(prev => ({ ...prev, explanationImage: null, explanationImagePath: null }));
  };

  // Image modal handlers
  const handleImageClick = (imageSrc, imageAlt) => {
    setImageModal({ isOpen: true, imageSrc, imageAlt });
  };

  const handleCloseImageModal = () => {
    setImageModal({ isOpen: false, imageSrc: '', imageAlt: '' });
  };

  // Clean up duplicate questions by content signature (keeps newest per signature)
  const handleCleanupDuplicates = async () => {
    if (!questionsArray || questionsArray.length === 0) return;

    const normalize = (v) => (v ?? '').toString().trim().replace(/\s+/g, ' ');
    const getTime = (q) => {
      const val = q.lastUpdated || q.createdAt || q.date || 0;
      const t = new Date(val).getTime();
      return Number.isNaN(t) ? 0 : t;
    };
    const signatureFor = (q) => JSON.stringify({
      section: normalize(q.section),
      domain: normalize(q.domain),
      questionType: normalize(q.questionType),
      passageText: normalize(q.passageText),
      questionText: normalize(q.questionText),
      explanation: normalize(q.explanation),
      difficulty: normalize(q.difficulty),
      correctAnswer: normalize(q.correctAnswer),
      A: normalize(q.answerChoices?.A),
      B: normalize(q.answerChoices?.B),
      C: normalize(q.answerChoices?.C),
      D: normalize(q.answerChoices?.D),
    });

    const keepIdBySig = new Map();
    const dropIds = [];

    // Decide which question to keep per signature (newest wins)
    for (const q of questionsArray) {
      const sig = signatureFor(q);
      if (!keepIdBySig.has(sig)) {
        keepIdBySig.set(sig, q.id);
      } else {
        const currentKeepId = keepIdBySig.get(sig);
        const currentKeep = questionsArray.find(x => x.id === currentKeepId) || q;
        const candidateIsNewer = getTime(q) > getTime(currentKeep);
        if (candidateIsNewer) {
          // Replace keep, drop old keep
          keepIdBySig.set(sig, q.id);
          dropIds.push(currentKeep.id);
        } else {
          // Drop candidate
          dropIds.push(q.id);
        }
      }
    }

    if (dropIds.length === 0) {
      alert('No duplicate questions found!');
      return;
    }

    const confirmed = window.confirm(
      `Found ${dropIds.length} duplicate question${dropIds.length > 1 ? 's' : ''}. Remove them? This action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      onBulkDeleteQuestions(dropIds);
      alert(`Successfully removed ${dropIds.length} duplicate question${dropIds.length > 1 ? 's' : ''}.`);
    } catch (err) {
      alert('Failed to remove duplicates. Please try again.');
    }
  };

  // Delete all questions
  const handleDeleteAllQuestions = async () => {
    if (!questionsArray || questionsArray.length === 0) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete ALL ${questionsArray.length} questions? This action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      if (onDeleteAllQuestions) {
        await onDeleteAllQuestions();
      } else {
        // Fallback to bulk delete if onDeleteAllQuestions is not provided
        const allQuestionIds = questionsArray.map(q => q.id);
        await onBulkDeleteQuestions(allQuestionIds);
      }
      alert(`Successfully deleted all ${questionsArray.length} questions.`);
    } catch (err) {
      alert('Failed to delete all questions. Please try again.');
    }
  };

  // User rows are preview-only until export; catalog rows already carry full content.
  const handleExportQuestionsAsPDF = async () => {
    const visible = filteredQuestions.filter((q) => !q.hidden);
    if (visible.length === 0) {
      alert('No visible questions to export!');
      return;
    }

    setIsExporting(true);
    setExportSuccess(false);

    try {
      let exportRows = visible;
      if (!isGlobalCatalog) {
        const detailMap = await fetchUserQuestionDetails(visible.map((q) => String(q.id)), { userId: user?.id });
        exportRows = visible.map((q) => detailMap.get(String(q.id)) || q);
      }
      exportRows = await hydrateQuestionImagesForQuestions(exportRows);

      await downloadSatQuestionBankPdf(exportRows, {
        mode: SAT_PDF_EXPORT_MODE.WITH_RATIONALE,
      });

      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 3000);
    } catch (error) {
      alert(`Error generating PDF: ${error.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Helper: Async image loader that resolves to an Image element
  const loadImage = (src) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

  // Copy questions as CSV to clipboard
  const copyQuestionsAsCSV = async () => {
    const visible = filteredQuestions.filter((q) => !q.hidden);

    if (visible.length === 0) {
      alert('No visible questions to copy!');
      return;
    }

    let exportableQuestions = visible;
    try {
      if (!isGlobalCatalog) {
        const detailMap = await fetchUserQuestionDetails(visible.map((q) => String(q.id)), { userId: user?.id });
        exportableQuestions = visible.map((q) => detailMap.get(String(q.id)) || q);
      }
      exportableQuestions = await hydrateQuestionImagesForQuestions(exportableQuestions);
    } catch (e) {
      alert('Could not prepare export. Check your connection and try again.');
      return;
    }

    // Helper function to convert commas to exclamation marks and escape CSV values
    const convertAndEscapeCSVValue = (value) => {
      if (value === null || value === undefined) return '';
      
      // First convert to string and replace ALL commas with exclamation marks
      let str = String(value).replace(/,/g, '!');
      
      // Also replace newlines with spaces to prevent CSV line breaks
      str = str.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
      
      // Always wrap in quotes to ensure proper CSV formatting
      // Escape existing quotes by doubling them
      str = str.replace(/"/g, '""');
      // Wrap in quotes
      str = `"${str}"`;
      
      return str;
    };

    // Convert questions to CSV format in the specified order
    const csvRows = exportableQuestions.map(question => {
      // Combine passage text and image into a single field
      let passageContent = question.passageText || '';
      
      // If there's an image, add it to the passage content with a special marker
      const passageImageValue = question.passageImagePath || question.passageImage;
      if (passageImageValue) {
        const imageMarker = '[IMAGE_DATA]';
        const imageEndMarker = '[/IMAGE_DATA]';
        // Add image data after text (or as standalone if no text)
        if (passageContent.trim()) {
          passageContent = `${passageContent} ${imageMarker}${passageImageValue}${imageEndMarker}`;
        } else {
          passageContent = `${imageMarker}${passageImageValue}${imageEndMarker}`;
        }
      }

      // Combine explanation text and image into a single field
      let explanationContent = question.explanation || '';
      
      // If there's an explanation image, add it to the explanation content with a special marker
      const explanationImageValue = question.explanationImagePath || question.explanationImage;
      if (explanationImageValue) {
        const imageMarker = '[IMAGE_DATA]';
        const imageEndMarker = '[/IMAGE_DATA]';
        // Add image data after text (or as standalone if no text)
        if (explanationContent.trim()) {
          explanationContent = `${explanationContent} ${imageMarker}${explanationImageValue}${imageEndMarker}`;
        } else {
          explanationContent = `${imageMarker}${explanationImageValue}${imageEndMarker}`;
        }
      }
      
      const row = [
        convertAndEscapeCSVValue(question.section),
        convertAndEscapeCSVValue(question.domain),
        convertAndEscapeCSVValue(question.questionType),
        convertAndEscapeCSVValue(passageContent),
        convertAndEscapeCSVValue(question.questionText || ''),
        convertAndEscapeCSVValue(question.answerChoices?.A || ''),
        convertAndEscapeCSVValue(question.answerChoices?.B || ''),
        convertAndEscapeCSVValue(question.answerChoices?.C || ''),
        convertAndEscapeCSVValue(question.answerChoices?.D || ''),
        convertAndEscapeCSVValue(question.correctAnswer || 'A'),
        convertAndEscapeCSVValue(explanationContent),
        convertAndEscapeCSVValue(question.difficulty || 'Medium')
      ];
      return row.join(',');
    });

    // Create CSV content (no header for paste-friendly format)
    const csvContent = csvRows.join('\n');

    try {
      // Copy to clipboard
      await navigator.clipboard.writeText(csvContent);
      
      // Show success state and auto-close modal
      setCsvCopied(true);
      setTimeout(() => {
        setCsvCopied(false);
        setShowExportModal(false);
      }, 1500);
      
    } catch (err) {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = csvContent;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      
      try {
        document.execCommand('copy');
        setCsvCopied(true);
        setTimeout(() => {
          setCsvCopied(false);
          setShowExportModal(false);
        }, 1500);
      } catch (err) {
        alert('Failed to copy CSV to clipboard. Please try again.');
      }
      
      document.body.removeChild(textArea);
    }
  };

  return (
    <div className="relative h-full overflow-hidden flex flex-col" style={{ background: 'var(--paper)' }}>
      <div className="relative z-10 h-full flex flex-col overflow-hidden">
      {/* Editorial page hero */}
      <div className="page-hero" style={{ margin: 0, padding: 'var(--shell-pad-y) var(--shell-pad-x)' }}>
        <div>
          <span className="eyebrow">
            {isImportMode ? 'Study · Importing questions' : (editingId ? 'Study · Edit question' : 'Study · Log mistakes')}
          </span>
          <h1 className="headline-lg" style={{ marginTop: 8 }}>
            {headerTitleOverride
              ? headerTitleOverride
              : (isImportMode
                  ? <>Import in <em>progress</em>.</>
                  : editingId ? <>Edit <em>question</em>.</> : <>Log a <em>mistake</em>.</>)}
          </h1>
          <p style={{ color: 'var(--muted)', marginTop: 10, maxWidth: '52ch' }}>
            {headerSubtitleOverride
              ? headerSubtitleOverride
              : (isImportMode
                  ? `Question ${currentQuestionIndex + 1} of ${importProgress.total} — ${importProgress.completed} completed.`
                  : editingId ? 'Update the question details below.' : 'Add a new question to your bank — every entry sharpens future analytics.')}
          </p>
          {isImportMode && (
            <div style={{ marginTop: 14, height: 4, background: 'var(--line-soft)' }}>
              <div style={{ height: '100%', background: 'var(--ink)', width: `${((currentQuestionIndex + 1) / importProgress.total) * 100}%`, transition: 'width 250ms ease' }} />
            </div>
          )}
        </div>
          {isImportMode && (
            <div className="page-hero__actions">
              <button onClick={handleCancelImport} className="btn-ghost btn-sm" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                Cancel import
              </button>
            </div>
          )}
      </div>

      {/* CSV Modal */}
      {showCsvModal && (
        <div className="app-modal-overlay">
          <div className="app-modal max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">Paste CSV to Import Questions</h3>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-[13px] text-slate-600 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300">Complete:</span> Section, Domain, Type, Passage, Question, A, B, C, D, Correct, Explanation, Difficulty
              </p>
              <p className="text-[13px] text-slate-500 dark:text-slate-500">
                <span className="font-medium">Drafts (3 fields only):</span> Section, Domain, Question Type
              </p>
              <textarea
                className="app-textarea text-[12px] font-mono"
                rows={6}
                value={csvInput}
                onChange={e => setCsvInput(e.target.value)}
                placeholder="Paste CSV rows here…"
              />
              {csvError && (
                <div className="text-[12px] text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-lg border border-red-200 dark:border-red-800 whitespace-pre-line">
                  {csvError}
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2">
              <button onClick={() => setShowCsvModal(false)} className="app-btn-secondary">Cancel</button>
              <button onClick={handleMultiQuestionCsvImport} className="app-btn-primary">Import Questions</button>
            </div>
          </div>
        </div>
      )}

      {/* Import Warning Modal */}
      {showImportWarning && (
        <div className="app-modal-overlay">
          <div className="app-modal max-w-md text-center p-8">
            <p className="text-[15px] font-semibold text-slate-900 dark:text-white mb-2">Import in Progress</p>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-5">
              Finish importing before editing existing questions.
            </p>
            <button onClick={() => setShowImportWarning(false)} className="app-btn-primary">
              Continue Import
            </button>
          </div>
        </div>
      )}

      {/* Cancel Import Confirmation Modal */}
      {showCancelImportConfirm && (
        <div className="app-modal-overlay">
          <div className="app-modal max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">Cancel Import?</h3>
            </div>
            <div className="p-6">
              <p className="text-[13px] text-slate-600 dark:text-slate-400 mb-2">
                {importProgress.completed} questions reviewed will be discarded and not added to your question bank.
              </p>
              <p className="text-[12px] text-red-500 dark:text-red-400">This action cannot be undone.</p>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2">
              <button
                onClick={() => setShowCancelImportConfirm(false)}
                className="app-btn-secondary"
                >
                  Continue Import
                </button>
                <button onClick={handleConfirmCancelImport} className="app-btn-danger">
                  Cancel Import
                </button>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="app-modal-overlay">
          <div className="app-modal max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">Export Questions</h3>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                {filteredQuestions.filter(q => !q.hidden).length} visible questions · hidden questions excluded
              </p>
            </div>
            <div className="p-6 flex flex-col gap-2.5">
              <button
                onClick={async () => { setShowExportModal(false); await handleExportQuestionsAsPDF(); }}
                disabled={isExporting}
                className="app-btn-secondary w-full justify-center flex items-center gap-2 disabled:opacity-60"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                Export as PDF
              </button>
              <button
                onClick={copyQuestionsAsCSV}
                disabled={isExporting || csvCopied}
                className="app-btn-secondary w-full justify-center flex items-center gap-2 disabled:opacity-60"
              >
                {csvCopied ? (
                  <><svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>Copied!</>
                ) : (
                  <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>Copy CSV</>
                )}
              </button>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex justify-end">
              <button onClick={() => setShowExportModal(false)} className="app-btn-ghost">Close</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto">
          <div className="w-full px-4 sm:px-6 py-4 lg:h-full pb-20 sm:pb-6">
          <div className="max-w-7xl mx-auto lg:h-full">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 lg:h-full">
          {/* Form Section */}
          <div className="lg:col-span-2 app-panel flex flex-col lg:h-full overflow-hidden min-h-[400px] md:min-h-[500px]">
            <div className="app-card-header flex-shrink-0">
              <span className="app-card-header__title">Question Details</span>
              {isImportMode && (
                <span className="app-badge app-badge-warning">
                  Question {currentQuestionIndex + 1} of {importProgress.total} · {importProgress.completed} completed
                </span>
              )}
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col lg:h-full overflow-hidden">
              <div className="p-3 sm:p-4 space-y-3 flex-1 lg:overflow-y-auto">
              {/* Section — editorial segmented control */}
              <div>
                <label className="app-label mb-2 block">Section</label>
                <div
                  className="flex flex-wrap gap-0"
                  style={{
                    border: '1px solid var(--line)',
                    background: 'var(--paper)',
                    padding: 3,
                  }}
                >
                  {Object.values(SAT_SECTIONS).map((section) => {
                    const active = formData.section === section;
                    return (
                      <button
                        key={section}
                        type="button"
                        onClick={() => handleInputChange('section', section)}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          textAlign: 'center',
                          padding: '10px 14px',
                          fontSize: 12.5,
                          letterSpacing: '0.04em',
                          borderRadius: 0,
                          border: 'none',
                          cursor: 'pointer',
                          fontFamily: 'var(--font-ui)',
                          fontWeight: active ? 600 : 500,
                          color: 'var(--ink)',
                          background: active ? '#F0F0ED' : '#FFFFFF',
                          boxShadow: active ? 'inset 0 -2px 0 var(--accent)' : 'none',
                          transition: 'background 0.15s ease, box-shadow 0.15s ease',
                        }}
                      >
                        {section}
                      </button>
                    );
                  })}
                </div>
                {validationErrors.section && (
                  <div className="field-error" style={{ marginTop: 6 }}>Pick a section to continue.</div>
                )}
              </div>

              {/* Domain and Question Type Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div className="flex flex-col">
                  <label className="app-label mb-1.5 block">Domain <span className="text-red-500">*</span></label>
                  <select
                    value={formData.domain}
                    onChange={(e) => handleInputChange('domain', e.target.value)}
                    className={`app-select w-full ${validationErrors.domain ? 'border-red-500 bg-[#ffffff]' : ''}`}
                  >
                    <option value="">Select Domain</option>
                    {getDomainOptions(formData.section).map((domain) => (
                      <option key={domain} value={domain}>{domain}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col">
                  <label className="app-label mb-1.5 block">Question Type <span className="text-red-500">*</span></label>
                  <select
                    value={formData.questionType}
                    onChange={(e) => handleInputChange('questionType', e.target.value)}
                    className={`app-select w-full ${validationErrors.questionType ? 'border-red-500 bg-[#ffffff]' : ''}`}
                  >
                    <option value="">Select Question Type</option>
                    {(formData.domain
                      ? getQuestionTypeOptionsByDomain(formData.section, formData.domain)
                      : getQuestionTypeOptions(formData.section)
                    ).map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Passage Text */}
              <div>
                <label className="app-label mb-1 block">Passage Text <span className="text-red-500">*</span></label>
                {formData.passageImage && (
                  <div className="mb-3 rounded-none border border-[var(--line)] bg-[#ffffff] p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Passage Image</span>
                      <button type="button" onClick={handleRemovePassageImage} className="text-[11px] text-red-600 hover:underline">Remove</button>
                    </div>
                    <img src={formData.passageImage} alt="Passage" className="max-h-48 w-auto rounded-lg border border-slate-200 dark:border-slate-600 cursor-pointer hover:opacity-90" onClick={() => handleImageClick(formData.passageImage, 'Passage')} />
                  </div>
                )}
                <div
                  className={`overflow-hidden rounded-none border ${validationErrors.passageText ? 'border-red-500' : 'border-[var(--line)]'} bg-[#ffffff]`}
                >
                  <RichNotesEditor
                    variant="logger"
                    value={formData.passageText}
                    onChange={(html) => handleInputChange('passageText', sanitizeHtml(html))}
                    onPaste={handlePassagePaste}
                    placeholder={formData.passageImage ? 'Add text to accompany the image above…' : 'Enter the reading passage or paste a picture…'}
                  />
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">Tip: Paste images (Ctrl+V) to add visual content.</p>
              </div>

              {/* Question Text */}
              <div>
                <label className="app-label mb-1 block">Question <span className="text-red-500">*</span></label>
                <textarea
                  value={formData.questionText}
                  onChange={(e) => handleInputChange('questionText', e.target.value)}
                  onPaste={(e) => {
                    if (trySatBankPasteFromClipboard(e)) return;
                  }}
                  placeholder="Enter the specific question being asked…"
                  rows={2}
                  className={`app-textarea ${validationErrors.questionText ? 'border-red-400' : ''}`}
                />
              </div>

              {/* Answer Choices */}
              <div>
                <label className="app-label mb-2 block">Answer Choices <span className="text-red-500">*</span></label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {ANSWER_CHOICES.map((choice) => (
                    <div key={choice} className="relative">
                      <div
                        className={`rounded-none border p-3.5 transition-colors ${
                          validationErrors[`answerChoice_${choice}`]
                            ? 'border-red-500 bg-[#ffffff]'
                            : formData.correctAnswer === choice
                              ? 'border-[var(--line)] bg-[#ffffff] border-l-[3px] border-l-[var(--accent)]'
                              : 'border-[var(--line)] bg-[#ffffff] hover:border-[var(--ink-soft)]'
                        }`}
                      >
                        <div className="flex items-center mb-1.5">
                          <input
                            type="radio"
                            id={`correct-${choice}`}
                            name="correctAnswer"
                            value={choice}
                            checked={formData.correctAnswer === choice}
                            onChange={(e) => handleInputChange('correctAnswer', e.target.value)}
                            className="h-4 w-4 border-[var(--line)] text-[var(--accent)] focus:ring-0 focus:ring-offset-0"
                          />
                          <label 
                            htmlFor={`correct-${choice}`}
                            className="ml-2 cursor-pointer text-[12.5px] font-medium text-[var(--ink)]"
                          >
                            Choice {choice}{' '}
                            {formData.correctAnswer === choice && (
                              <span className="text-[11px] font-semibold text-[var(--accent)]">(Correct)</span>
                            )}
                          </label>
                        </div>
                        <input
                          type="text"
                          value={formData.answerChoices[choice]}
                          onChange={(e) => handleAnswerChoiceChange(choice, e.target.value)}
                          onPaste={handleAnswerChoicesPaste}
                          placeholder={`Enter answer choice ${choice}...`}
                          className={`app-input ${validationErrors[`answerChoice_${choice}`] ? 'border-red-400 focus:ring-red-500 focus:border-red-400' : ''}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Explanation and Settings Row - Compact */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Explanation */}
                <div>
                  <label className="app-label">Explanation <span className="font-normal text-slate-400">(optional)</span></label>
                  {formData.explanationImage && (
                    <div className="mb-2 rounded-none border border-[var(--line)] bg-[#ffffff] p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Explanation Image</span>
                        <button type="button" onClick={handleRemoveExplanationImage} className="text-[11px] text-red-500 hover:text-red-700">Remove</button>
                      </div>
                      <img src={formData.explanationImage} alt="Explanation" className="max-h-40 w-auto rounded border border-slate-200 dark:border-slate-600 cursor-pointer hover:opacity-90" onClick={() => handleImageClick(formData.explanationImage, 'Explanation')} />
                    </div>
                  )}
                  <textarea
                    value={formData.explanation}
                    onChange={(e) => handleInputChange('explanation', e.target.value)}
                    onPaste={handleExplanationPaste}
                    placeholder="Explanation for the correct answer… (or paste an image)"
                    rows={formData.explanationImage ? 2 : 3}
                    className="app-textarea resize-vertical"
                  />
                </div>

                {/* Settings */}
                <div className="space-y-3">
                  {isGlobalCatalog && (
                    <>
                      <div>
                        <label className="app-label mb-1 block">
                          Question bank item ID <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.questionBankItemId}
                          onChange={(e) => handleInputChange('questionBankItemId', e.target.value)}
                          onPaste={(e) => {
                            if (trySatBankPasteFromClipboard(e)) return;
                          }}
                          placeholder="Official SAT / Bluebook item id"
                          autoComplete="off"
                          className={`app-input w-full ${validationErrors.questionBankItemId ? 'border-red-400 focus:ring-red-500 focus:border-red-400' : ''}`}
                        />
                      </div>
                      <div>
                        <label className="app-label mb-1 block">
                          Explanation video URL <span className="font-normal text-slate-400">(optional)</span>
                        </label>
                        <input
                          type="url"
                          value={formData.explanationVideoUrl}
                          onChange={(e) => handleInputChange('explanationVideoUrl', e.target.value)}
                          placeholder="https://…"
                          autoComplete="off"
                          className="app-input w-full"
                        />
                      </div>
                      <div>
                        <label className="app-label mb-1 block">In Bluebook</label>
                        <select
                          value={formData.isBluebook ? 'true' : 'false'}
                          onChange={(e) => {
                            const next = e.target.value === 'true';
                            handleInputChange('isBluebook', next);
                            try {
                              localStorage.setItem(LS_CATALOG_DEFAULT_BLUEBOOK, String(next));
                            } catch {
                              /* ignore */
                            }
                          }}
                          className="app-select w-full"
                        >
                          <option value="true">Yes</option>
                          <option value="false">No</option>
                        </select>
                      </div>
                    </>
                  )}
                  {/* Difficulty */}
                  <div>
                    <label className="app-label">Difficulty</label>
                    <select
                      value={formData.difficulty}
                      onChange={(e) => {
                        const v = e.target.value;
                        handleInputChange('difficulty', v);
                        if (isGlobalCatalog) {
                          try {
                            localStorage.setItem(LS_CATALOG_DEFAULT_DIFFICULTY, v);
                          } catch {
                            /* ignore */
                          }
                        }
                      }}
                      className="app-select"
                    >
                      {Object.values(DIFFICULTY_LEVELS).map((level) => (
                        <option key={level} value={level}>{level}</option>
                      ))}
                    </select>
                  </div>


                </div>
              </div>
              </div>

              {/* Submit Button */}
              <div className="px-4 py-3.5 border-t border-slate-200 dark:border-slate-700/60 flex-shrink-0">
                <div className="flex flex-col sm:flex-row sm:justify-between gap-2">
                {/* Left side - Cancel button when editing or Skip button in import mode */}
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setOriginalFormData(null);
                      setSelectedQuestionIndex(-1);
                      setFormData(getFormDefaults());
                    }}
                    className="app-btn-secondary"
                  >
                    Cancel
                  </button>
                )}
                {isImportMode && (
                  <button
                    type="button"
                    onClick={handlePrevQuestion}
                    disabled={currentQuestionIndex === 0}
                    className="app-btn-secondary disabled:opacity-40 flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                    <span>Previous</span>
                  </button>
                )}

                {/* Right side - Delete/Update/Add/Next button */}
                <div className={editingId || isImportMode ? '' : 'sm:ml-auto'}>
                  {editingId && !hasFormChanges() ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await handleDelete(editingId);
                        setEditingId(null);
                        setOriginalFormData(null);
                        setSelectedQuestionIndex(-1);
                        setFormData(getFormDefaults());
                      }}
                      className="app-btn-danger flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1-1H8a1 1 0 00-1 1v3M4 7h16" /></svg>
                      Delete Question
                    </button>
                  ) : isImportMode ? (
                    currentQuestionIndex === csvQuestions.length - 1 ? (
                      <button type="button" onClick={handleNextQuestion} className="app-btn-primary">
                        Finish Import
                      </button>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <button type="button" onClick={handleImportAllNow} disabled={isBulkImporting} className="app-btn-secondary disabled:opacity-60">
                          {isBulkImporting ? 'Importing All…' : 'Import All'}
                        </button>
                        <button type="button" onClick={handleNextQuestion} className="app-btn-primary flex items-center gap-2">
                          <span>Next Question</span>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                        </button>
                      </div>
                    )
                  ) : (
                    <button type="button" onClick={handleSubmit} className="app-btn-primary">
                      {editingId ? 'Update Question' : 'Add Question'}
                    </button>
                  )}
                </div>
              </div>
              </div>
            </form>
          </div>

          {/* Questions List Section */}
          <div className="app-panel flex min-h-[400px] flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[#ffffff] md:min-h-[500px] lg:h-full">
            <div className="flex-shrink-0 border-b border-[var(--line)] bg-[#ffffff] px-4 py-3.5">
              <div className="flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[var(--ink)]">Wrong Log</h2>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className="text-[12px] text-[var(--muted)]">
                        {isImportMode ? 'Import in progress' : (() => {
                          const visibleQuestions = filteredQuestions.filter(q => !q.hidden);
                          return `${visibleQuestions.length} questions`;
                        })()}
                      </span>
                      {!isImportMode && (() => {
                        const hiddenQuestions = filteredQuestions.filter(q => q.hidden);
                        return hiddenQuestions.length > 0 ? (
                          <span className="app-badge app-badge-default">{hiddenQuestions.length} hidden</span>
                        ) : null;
                      })()}
                    </div>
                  </div>
                  
                  {!isImportMode && filteredQuestions.length > 0 && (
                    <button
                      onClick={handleBulkSelectionToggle}
                      disabled={isImportMode}
                      className={`app-btn-secondary h-8 text-[12px] px-3 ${bulkSelectionMode ? 'border-blue-300 dark:border-blue-700 text-blue-600 dark:text-blue-400' : ''} ${isImportMode ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      {bulkSelectionMode ? 'Exit Selection' : 'Select Multiple'}
                    </button>
                  )}
                </div>
                
                {/* Bulk Selection Controls Row */}
                {!isImportMode && bulkSelectionMode && filteredQuestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                    <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
                      Bulk Selection Mode
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={handleSelectAll}
                        className="app-btn-secondary h-7 text-[11px] px-2"
                      >
                        Select All
                      </button>
                      <button onClick={handleSelectNone} className="app-btn-ghost h-7 text-[11px] px-2">
                        Clear
                      </button>
                      {selectedQuestions.size > 0 && (
                        <button onClick={handleBulkDelete} className="app-btn-danger h-7 text-[11px] px-2">
                          Delete ({selectedQuestions.size})
                        </button>
                      )}
                    </div>
                  </div>
                )}
                
                {onSearchChange && (
                  <div className="flex flex-col gap-2">
                    <div className="relative">
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => onSearchChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            fireEnter();
                          }
                        }}
                        placeholder="Search questions…"
                        className="app-input h-8 pl-8 text-[12px]"
                      />
                      <svg className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      {searchTerm && (
                        <button onClick={() => onSearchChange('')} className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600">
                          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Questions List */}
            <div className="flex-1 bg-[#ffffff] p-3 lg:overflow-hidden">
              {loading ? (
                <div className="text-center py-8">
                  <NewtonsCradle size="lg" text="Loading questions…" className="mx-auto" />
                </div>
              ) : !isImportMode &&
                deepLoading &&
                (searchCombined || '').trim().length >= 3 &&
                filteredQuestions.length === 0 ? (
                <div className="text-center py-8">
                  <NewtonsCradle size="lg" text="Searching…" className="mx-auto" />
                </div>
              ) : filteredQuestions.length === 0 ? (
                <div className="app-empty-state py-12">
                  <div className="w-10 h-10 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center mx-auto mb-3">
                    <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <p className="text-[14px] font-medium text-slate-700 dark:text-slate-300 mb-1">No questions found</p>
                  <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-4">Create your first question using the form or import from CSV.</p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      onClick={() => setShowCsvModal(true)}
                      className="app-btn-primary text-sm"
                    >
                      Paste CSV
                    </button>
                  </div>
                </div>
              ) : (
                <div className="lg:h-full relative">
                  <AnimatedList
                    items={questionItems}
                    onItemSelect={handleQuestionSelect}
                    showGradients={false}
                    enableArrowNavigation={!isImportMode}
                    displayScrollbar={true}
                    disabled={isImportMode}
                    initialSelectedIndex={selectedQuestionIndex}
                    selectedItems={bulkSelectionMode ? new Set(
                      filteredQuestions
                        .map((question, index) => selectedQuestions.has(question.id) ? index : -1)
                        .filter(index => index !== -1)
                    ) : new Set()}
                    renderItem={renderQuestionItem}
                  />
                  {isImportMode && (
                    <div className="absolute inset-0 bg-white/90 dark:bg-slate-900/90 flex items-center justify-center rounded-xl z-10">
                      <div className="text-center bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                        <p className="text-[13px] font-medium text-slate-900 dark:text-white mb-1">Import in Progress</p>
                        <p className="text-[12px] text-slate-500 dark:text-slate-400">Question bank editing disabled</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {filteredQuestions.length > 0 && (
              <div className="flex flex-shrink-0 items-center justify-between gap-3 border-t border-[var(--line)] bg-[#fafafa] px-4 py-3">
                <span className="text-[11px] text-[var(--muted)]">
                  {bulkSelectionMode ? `${selectedQuestions.size} selected` : 'Click to edit'}
                </span>
                {!bulkSelectionMode && !editingId && !isImportMode && (
                  <div className="relative ml-auto shrink-0" ref={actionsMenuRef}>
                    <button
                      type="button"
                      onClick={() => setShowActionsMenu(!showActionsMenu)}
                      className="inline-flex h-9 min-h-[32px] min-w-[32px] w-9 items-center justify-center rounded-md border border-[var(--line)] bg-[#ffffff] text-[var(--ink)] shadow-sm transition-colors hover:border-[var(--ink-soft)] hover:bg-[#F3F3F1]"
                      title="More actions"
                      aria-expanded={showActionsMenu}
                      aria-haspopup="menu"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <circle cx="5" cy="12" r="2.25" />
                        <circle cx="12" cy="12" r="2.25" />
                        <circle cx="19" cy="12" r="2.25" />
                      </svg>
                    </button>
                    {showActionsMenu && (
                      <div className="absolute bottom-full right-0 mb-1 w-44 rounded-none border border-[var(--line)] bg-[#ffffff] py-1 shadow-[0_8px_24px_rgba(11,11,10,0.08)] z-50">
                        <button
                          onClick={() => { setShowCsvModal(true); setCsvInput(''); setCsvError(''); setShowActionsMenu(false); }}
                          className="w-full px-3 py-2 text-left text-[12px] text-[var(--ink)] hover:bg-[#fafafa] flex items-center gap-2"
                        >
                          <svg className="w-3.5 h-3.5 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                          Paste CSV
                        </button>
                        <button
                          onClick={() => { handleCleanupDuplicates(); setShowActionsMenu(false); }}
                          className="w-full px-3 py-2 text-left text-[12px] text-[var(--ink)] hover:bg-[#fafafa] flex items-center gap-2"
                        >
                          <svg className="w-3.5 h-3.5 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          Clean Duplicates
                        </button>
                        <div className="border-t border-[var(--line)] my-1" />
                        <button
                          onClick={() => { handleDeleteAllQuestions(); setShowActionsMenu(false); }}
                          className="w-full px-3 py-2 text-left text-[12px] text-[var(--accent-red,#d83b3b)] hover:bg-[color-mix(in_srgb,var(--accent-red,#d83b3b)_6%,#ffffff)] flex items-center gap-2"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          Delete All
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
            </div>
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
      </div>
    </div>
  );
};

export default QuestionLogger; 



