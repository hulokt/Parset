/**
 * Question Bank Search - Layered, typo-tolerant search pipeline
 *
 * Flow: Load questions → Build memoized index → Normalize query →
 * Expand aliases → Tokenize → Structured match → Content match → Fuzzy fallback
 */

import { stripHtmlTags } from './utils';
import Fuse from 'fuse.js/dist/fuse.esm.js';
import {
  SAT_SECTIONS,
  READING_WRITING_DOMAINS,
  MATH_DOMAINS,
  READING_WRITING_QUESTION_TYPES_BY_DOMAIN,
  MATH_QUESTION_TYPES_BY_DOMAIN,
  DIFFICULTY_LEVELS,
} from './constants/satDomains';
import { QUESTION_BANK_QUERY_MAX_CHARS } from './questionBankUrlState';

/** After splitting the query, only this many tokens participate in scoring (large pastes). */
const SEARCH_QUERY_MAX_TOKEN_COUNT = 80;
/** Long “words” are truncated before token matching (pathological lines / base64). */
const SEARCH_QUERY_MAX_TOKEN_LENGTH = 120;
/** Fuse gets a short query string only; long strings make Fuse extremely slow. */
const FUZZY_SEARCH_QUERY_MAX_CHARS = 480;

// --- Normalization ---

/**
 * Normalize text for search: lowercase, trim, collapse spaces,
 * remove/normalize punctuation, hyphens→spaces, ampersands→and
 */
export function normalizeSearchText(text) {
  if (!text || typeof text !== 'string') return '';
  let s = text
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[-–—]/g, ' ')
    .replace(/[/\\]/g, ' ')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

/**
 * Strip HTML and normalize. Use for questionText, passageText, explanation.
 */
export function stripHtmlAndNormalize(html) {
  if (!html || typeof html !== 'string') return '';
  const plain = stripHtmlTags(html);
  return normalizeSearchText(plain);
}

// --- Levenshtein for typo tolerance ---

function levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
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
}

/** Similarity 0..1. 1 = exact match. */
function tokenSimilarity(a, b, typoThreshold = 0.75) {
  if (!a || !b) return 0;
  const an = normalizeSearchText(a);
  const bn = normalizeSearchText(b);
  if (an === bn) return 1;
  const dist = levenshteinDistance(an, bn);
  const maxLen = Math.max(an.length, bn.length, 1);
  const sim = 1 - dist / maxLen;
  return sim >= typoThreshold ? sim : 0;
}

/** Check if token matches target (exact, contains, prefix, or fuzzy per-word). */
function tokenMatches(token, target, allowFuzzy = true) {
  const tn = normalizeSearchText(token);
  const targetN = normalizeSearchText(target);
  if (!tn || !targetN) return false;
  if (tn === targetN) return true;
  if (targetN.includes(tn) || tn.includes(targetN)) return true;
  if (allowFuzzy) {
    if (tokenSimilarity(tn, targetN) > 0) return true;
    const targetWords = targetN.split(/\s+/).filter((w) => w.length >= 2);
    for (const word of targetWords) {
      if (tokenSimilarity(tn, word) > 0) return true;
      if (word.startsWith(tn) || tn.startsWith(word)) return true;
    }
  }
  return false;
}

// --- Alias expansion ---

const SECTION_VALUES = Object.values(SAT_SECTIONS);
const DOMAIN_VALUES = [
  ...Object.values(READING_WRITING_DOMAINS),
  ...Object.values(MATH_DOMAINS),
];
const ALL_QUESTION_TYPES = [
  ...new Set([
    ...Object.values(READING_WRITING_QUESTION_TYPES_BY_DOMAIN).flat(),
    ...Object.values(MATH_QUESTION_TYPES_BY_DOMAIN).flat(),
  ]),
];
const DIFFICULTY_VALUES = Object.values(DIFFICULTY_LEVELS);

/** Full-query and token-level alias map. Key: normalized alias, Value: canonical value or array of tokens. */
const ALIAS_MAP = new Map();

// Section aliases
[
  ['reading', SAT_SECTIONS.READING_WRITING],
  ['writing', SAT_SECTIONS.READING_WRITING],
  ['reading and writing', SAT_SECTIONS.READING_WRITING],
  ['reading writing', SAT_SECTIONS.READING_WRITING],
  ['reading & writing', SAT_SECTIONS.READING_WRITING],
  ['r&w', SAT_SECTIONS.READING_WRITING],
  ['rw', SAT_SECTIONS.READING_WRITING],
  ['r/w', SAT_SECTIONS.READING_WRITING],
  ['english', SAT_SECTIONS.READING_WRITING],
  ['math', SAT_SECTIONS.MATH],
  ['maths', SAT_SECTIONS.MATH],
  ['mathematics', SAT_SECTIONS.MATH],
  ['mth', SAT_SECTIONS.MATH],
  ['mths', SAT_SECTIONS.MATH],
].forEach(([alias, canonical]) => {
  ALIAS_MAP.set(normalizeSearchText(alias), canonical);
});

// Domain aliases
[
  ['information and ideas', 'Information and Ideas'],
  ['information ideas', 'Information and Ideas'],
  ['info ideas', 'Information and Ideas'],
  ['info and ideas', 'Information and Ideas'],
  ['information', 'Information and Ideas'],
  ['craft and structure', 'Craft and Structure'],
  ['craft structure', 'Craft and Structure'],
  ['craft', 'Craft and Structure'],
  ['expression of ideas', 'Expression of Ideas'],
  ['expression ideas', 'Expression of Ideas'],
  ['expression', 'Expression of Ideas'],
  ['standard english conventions', 'Standard English Conventions'],
  ['standard english', 'Standard English Conventions'],
  ['grammar', 'Standard English Conventions'],
  ['conventions', 'Standard English Conventions'],
  ['algebra', 'Algebra'],
  ['advanced math', 'Advanced Math'],
  ['advanced mathematics', 'Advanced Math'],
  ['problem solving and data analysis', 'Problem Solving and Data Analysis'],
  ['problem-solving and data analysis', 'Problem Solving and Data Analysis'],
  ['problem solving', 'Problem Solving and Data Analysis'],
  ['data analysis', 'Problem Solving and Data Analysis'],
  ['psda', 'Problem Solving and Data Analysis'],
  ['geometry and trigonometry', 'Geometry and Trigonometry'],
  ['geometry', 'Geometry and Trigonometry'],
  ['trigonometry', 'Geometry and Trigonometry'],
  ['trig', 'Geometry and Trigonometry'],
].forEach(([alias, canonical]) => {
  ALIAS_MAP.set(normalizeSearchText(alias), canonical);
});

// Question type aliases (subset of important ones)
[
  ['central ideas and details', 'Central Ideas and Details'],
  ['central ideas', 'Central Ideas and Details'],
  ['inferences', 'Inferences'],
  ['inference', 'Inferences'],
  ['command of evidence', 'Command of Evidence'],
  ['evidence', 'Command of Evidence'],
  ['words in context', 'Words in Context'],
  ['words context', 'Words in Context'],
  ['text structure and purpose', 'Text Structure and Purpose'],
  ['text structure', 'Text Structure and Purpose'],
  ['purpose', 'Text Structure and Purpose'],
  ['cross text connections', 'Cross-Text Connections'],
  ['cross text', 'Cross-Text Connections'],
  ['cross-text connections', 'Cross-Text Connections'],
  ['cross text conections', 'Cross-Text Connections'],
  ['cross text conection', 'Cross-Text Connections'],
  ['crosstext', 'Cross-Text Connections'],
  ['rhetorical synthesis', 'Rhetorical Synthesis'],
  ['transitions', 'Transitions'],
  ['boundaries', 'Boundaries'],
  ['form structure and sense', 'Form, Structure, and Sense'],
  ['form structure sense', 'Form, Structure, and Sense'],
  ['linear equations', 'Linear equations in one variable'],
  ['linear functions', 'Linear functions'],
  ['nonlinear', 'Nonlinear functions'],
].forEach(([alias, canonical]) => {
  ALIAS_MAP.set(normalizeSearchText(alias), canonical);
});

// Difficulty aliases
[
  ['easy', 'Easy'],
  ['medium', 'Medium'],
  ['medum', 'Medium'],
  ['hard', 'Hard'],
  ['difficult', 'Hard'],
].forEach(([alias, canonical]) => {
  ALIAS_MAP.set(normalizeSearchText(alias), canonical);
});

/** Expand query: replace known aliases with canonical values, add token-level alternatives. */
export function expandSearchAliases(query) {
  let q = String(query ?? '');
  if (q.length > QUESTION_BANK_QUERY_MAX_CHARS) {
    q = q.slice(0, QUESTION_BANK_QUERY_MAX_CHARS);
  }
  const normalized = normalizeSearchText(q);
  if (!normalized) return { expanded: '', tokens: [] };

  let tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length > SEARCH_QUERY_MAX_TOKEN_COUNT) {
    tokens = tokens.slice(0, SEARCH_QUERY_MAX_TOKEN_COUNT);
  }
  tokens = tokens.map((t) =>
    t.length > SEARCH_QUERY_MAX_TOKEN_LENGTH ? t.slice(0, SEARCH_QUERY_MAX_TOKEN_LENGTH) : t
  );
  const expandedParts = [];
  const seenCanonical = new Set();

  // Full-query alias (e.g. "cross text connections" -> "Cross-Text Connections")
  const fullCanon = ALIAS_MAP.get(normalized);
  if (fullCanon) {
    const c = typeof fullCanon === 'string' ? fullCanon : String(fullCanon);
    const cn = normalizeSearchText(c);
    expandedParts.push(cn);
    seenCanonical.add(cn);
  }

  for (const token of tokens) {
    const canon = ALIAS_MAP.get(token);
    if (canon) {
      const c = typeof canon === 'string' ? canon : String(canon);
      const cn = normalizeSearchText(c);
      if (!seenCanonical.has(cn)) {
        expandedParts.push(cn);
        seenCanonical.add(cn);
      }
    }
    expandedParts.push(token);
  }

  const fullQuery = normalized;
  const expandedQuery = [...new Set(expandedParts)].join(' ') || fullQuery;
  let extra = expandedQuery.split(/\s+/).filter(Boolean);
  if (extra.length > SEARCH_QUERY_MAX_TOKEN_COUNT) {
    extra = extra.slice(0, SEARCH_QUERY_MAX_TOKEN_COUNT);
  }
  const allTokens = [...new Set([...tokens, ...extra])];
  const cappedTokens =
    allTokens.length > SEARCH_QUERY_MAX_TOKEN_COUNT
      ? allTokens.slice(0, SEARCH_QUERY_MAX_TOKEN_COUNT)
      : allTokens;
  return {
    original: q,
    normalized: fullQuery,
    expanded: expandedQuery,
    tokens: cappedTokens,
  };
}

/** Tokenize query for matching. */
export function tokenizeSearchQuery(query) {
  const { tokens } = expandSearchAliases(query);
  return tokens.filter((t) => t.length >= 1);
}

// --- Search index ---

/**
 * Build normalized search index for a single question.
 * Do not search raw HTML; strip and normalize first.
 */
export function buildQuestionSearchIndex(question, getStatus, isFlagged) {
  const section = question.section || '';
  const domain = question.domain || '';
  const questionType = question.questionType || '';
  const difficulty = question.difficulty || '';
  const id = (question.id || '').toString().toLowerCase();
  const questionBankItemId = (
    question.questionBankItemId ||
    question.question_bank_item_id ||
    ''
  )
    .toString()
    .toLowerCase();
  const origin = question.origin || '';

  const index = {
    id,
    questionBankItemId,
    section: normalizeSearchText(section),
    sectionRaw: section,
    domain: normalizeSearchText(domain),
    domainRaw: domain,
    questionType: normalizeSearchText(questionType),
    questionTypeRaw: questionType,
    difficulty: normalizeSearchText(difficulty),
    difficultyRaw: difficulty,
    correctAnswer: (question.correctAnswer || '').toLowerCase(),
    questionText: stripHtmlAndNormalize(question.questionText || ''),
    passageText: stripHtmlAndNormalize(question.passageText || ''),
    explanation: stripHtmlAndNormalize(question.explanation || ''),
    answerA: stripHtmlAndNormalize(question.answerChoices?.A || ''),
    answerB: stripHtmlAndNormalize(question.answerChoices?.B || ''),
    answerC: stripHtmlAndNormalize(question.answerChoices?.C || ''),
    answerD: stripHtmlAndNormalize(question.answerChoices?.D || ''),
    source: origin === 'catalog' ? 'catalog' : 'wronglog',
    status: getStatus ? getStatus(question.id) : '',
    flagged: isFlagged ? isFlagged(question.id) : false,
    _item: question,
  };

  index.allStructured = [
    index.section,
    index.domain,
    index.questionType,
    index.difficulty,
  ]
    .filter(Boolean)
    .join(' ');

  index.allContent = [
    index.questionText,
    index.passageText,
    index.explanation,
    index.answerA,
    index.answerB,
    index.answerC,
    index.answerD,
  ]
    .filter(Boolean)
    .join(' ');

  return index;
}

/**
 * Build memoized search index for all questions.
 */
export function buildSearchIndex(questions, getStatus, isFlagged) {
  if (!Array.isArray(questions)) return [];
  return questions.map((q) => buildQuestionSearchIndex(q, getStatus, isFlagged));
}

// --- Scoring ---

const SCORE = {
  EXACT_STRUCTURED: 1000,
  PREFIX_STRUCTURED: 800,
  TOKEN_STRUCTURED: 600,
  CONTENT_QUESTION_PASSAGE: 200,
  CONTENT_EXPLANATION_ANSWERS: 80,
  FUZZY_FALLBACK: 20,
  ID_MATCH: 1500,
};

/**
 * Score a single question against the expanded query.
 */
export function scoreQuestionMatch(indexed, expanded, tokens) {
  let score = 0;
  const { normalized, expanded: expandedStr, tokens: queryTokens } = expanded;
  const tks = queryTokens.length ? queryTokens : tokenizeSearchQuery(normalized);

  if (!tks.length && !normalized) return 0;

  // ID match (highest): app id or SAT / catalog question bank item id
  if (normalized && normalized.length >= 3) {
    const cleanNorm = normalized.replace(/[\s,]/g, '');
    if (/^[a-z0-9\-]+$/.test(cleanNorm)) {
      if (indexed.id && indexed.id.includes(cleanNorm)) {
        score += SCORE.ID_MATCH;
      } else if (
        indexed.questionBankItemId &&
        (indexed.questionBankItemId === cleanNorm ||
          indexed.questionBankItemId.includes(cleanNorm))
      ) {
        score += SCORE.ID_MATCH;
      }
    }
  }

  // Structured exact match
  const structuredFields = [
    indexed.section,
    indexed.domain,
    indexed.questionType,
    indexed.difficulty,
  ];
  for (const field of structuredFields) {
    if (!field) continue;
    const fieldNorm = normalizeSearchText(field);
    if (fieldNorm === normalized || fieldNorm === normalizeSearchText(expandedStr)) {
      score += SCORE.EXACT_STRUCTURED;
    }
  }

  // Prefix match in structured
  for (const field of structuredFields) {
    if (!field) continue;
    const fn = normalizeSearchText(field);
    if (fn.startsWith(normalized) || normalized.startsWith(fn.split(' ')[0] || '')) {
      score += SCORE.PREFIX_STRUCTURED;
    }
  }

  // Token matches in structured fields
  for (const token of tks) {
    if (token.length < 2) continue;
    for (const field of structuredFields) {
      if (!field) continue;
      if (tokenMatches(token, field, true)) {
        score += SCORE.TOKEN_STRUCTURED / Math.max(1, tks.length);
        break;
      }
    }
  }

  // Token/string matches in content (question, passage)
  const primaryContent = indexed.questionText + ' ' + indexed.passageText;
  for (const token of tks) {
    if (token.length < 2) continue;
    if (primaryContent.includes(token) || tokenMatches(token, primaryContent, true)) {
      score += SCORE.CONTENT_QUESTION_PASSAGE / Math.max(1, tks.length);
    }
  }

  // Matches in explanation and answers
  const secondaryContent = indexed.explanation + ' ' + indexed.answerA + ' ' + indexed.answerB + ' ' + indexed.answerC + ' ' + indexed.answerD;
  for (const token of tks) {
    if (token.length < 2) continue;
    if (secondaryContent.includes(token) || tokenMatches(token, secondaryContent, true)) {
      score += SCORE.CONTENT_EXPLANATION_ANSWERS / Math.max(1, tks.length);
    }
  }

  return score;
}

// --- Fuzzy fallback (Fuse.js) ---

/**
 * Create a fuzzy fallback searcher from indexed questions.
 * Uses normalized fields. Call only when primary scoring returns few results.
 */
export function createFuzzyFallback(indexedQuestions) {
  if (!indexedQuestions || indexedQuestions.length === 0) {
    return () => [];
  }

  const searchableItems = indexedQuestions.map((ix) => ({
    id: ix.id,
    questionBankItemId: ix.questionBankItemId,
    section: ix.section,
    domain: ix.domain,
    questionType: ix.questionType,
    difficulty: ix.difficulty,
    questionText: ix.questionText,
    passageText: ix.passageText,
    explanation: ix.explanation,
    allContent: ix.allContent,
    _item: ix._item,
  }));

  const fuse = new Fuse(searchableItems, {
    includeScore: true,
    threshold: 0.5,
    ignoreLocation: true,
    minMatchCharLength: 1,
    keys: [
      { name: 'questionBankItemId', weight: 0.35 },
      { name: 'section', weight: 0.15 },
      { name: 'domain', weight: 0.15 },
      { name: 'questionType', weight: 0.15 },
      { name: 'difficulty', weight: 0.1 },
      { name: 'questionText', weight: 0.25 },
      { name: 'passageText', weight: 0.2 },
    ],
  });

  return (query, expandedQuery) => {
    let q = (expandedQuery || query || '').trim();
    if (!q) return [];
    if (q.length > FUZZY_SEARCH_QUERY_MAX_CHARS) {
      q = q.slice(0, FUZZY_SEARCH_QUERY_MAX_CHARS);
    }
    const out = fuse.search(q);
    return out
      .filter((r) => r.score != null && r.score <= 0.65)
      .slice(0, 50)
      .map((r) => r.item._item);
  };
}

// --- Main search runner ---

/**
 * Run the full search pipeline on indexed questions.
 */
export function runQuestionBankSearch(indexedQuestions, rawQuery, fuzzyFallback = null) {
  let trimmed = String(rawQuery ?? '').trim();
  if (trimmed.length > QUESTION_BANK_QUERY_MAX_CHARS) {
    trimmed = trimmed.slice(0, QUESTION_BANK_QUERY_MAX_CHARS);
  }
  if (!trimmed) {
    return indexedQuestions.map((ix) => ix._item);
  }

  const expanded = expandSearchAliases(trimmed);
  const tokens = tokenizeSearchQuery(trimmed);

  // Special: ID search - alphanumeric, length >= 3, comma/space separated (app id or SAT bank item id)
  const idQuery = trimmed.replace(/^question\s*id\s*:\s*/i, '').trim();
  const cleanQuery = idQuery.replace(/[,\s]/g, '');
  if (/^[a-zA-Z0-9\-]+$/.test(cleanQuery) && idQuery.length >= 3) {
    const ids = idQuery.split(/[,\s]+/).filter((id) => id.trim());
    if (ids.length > 0) {
      const idMatches = indexedQuestions.filter((ix) =>
        ids.some((rawId) => {
          const s = rawId.trim().toLowerCase();
          return (
            (ix.id && ix.id.includes(s)) ||
            (ix.questionBankItemId &&
              (ix.questionBankItemId === s || ix.questionBankItemId.includes(s)))
          );
        })
      );
      if (idMatches.length > 0) {
        return idMatches.map((ix) => ix._item);
      }
    }
  }

  // Special: con: syntax
  const lower = trimmed.toLowerCase();
  if (lower === 'con:' || lower.match(/^con:\s*[abcd]$/i)) {
    return indexedQuestions
      .filter((ix) => {
        const qt = (ix._item.questionText || '').toLowerCase();
        const ex = (ix._item.explanation || '').toLowerCase();
        if (lower === 'con:') return qt.includes('con:') || ex.includes('con:');
        const letter = lower.slice(-1);
        return (
          qt.includes(`con:${letter}`) ||
          qt.includes(`con: ${letter}`) ||
          ex.includes(`con:${letter}`) ||
          ex.includes(`con: ${letter}`)
        );
      })
      .map((ix) => ix._item);
  }

  // Special: single letter A/B/C/D
  if (/^[abcd]$/i.test(trimmed)) {
    return indexedQuestions
      .filter((ix) => (ix._item.correctAnswer || '').toUpperCase() === trimmed.toUpperCase())
      .map((ix) => ix._item);
  }

  // Score each
  const scored = indexedQuestions.map((ix) => ({
    item: ix._item,
    score: scoreQuestionMatch(ix, expanded, tokens),
    indexed: ix,
  }));

  // Keep positive scores
  let results = scored.filter((s) => s.score > 0);

  // Fuzzy fallback: if no or few results, run Fuse on normalized index
  if (results.length < 3 && fuzzyFallback) {
    const fuzzyItems = fuzzyFallback(trimmed, expanded.expanded);
    const fuzzyIds = new Set(results.map((r) => r.item.id));
    for (const item of fuzzyItems) {
      if (!fuzzyIds.has(item.id)) {
        results.push({
          item,
          score: SCORE.FUZZY_FALLBACK,
          indexed: null,
        });
        fuzzyIds.add(item.id);
      }
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results.map((r) => r.item);
}
