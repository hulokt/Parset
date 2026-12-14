// Parse College Board text exports (paste / bulk import) into question form fields.
import {
  SAT_SECTIONS,
  getDomainOptions,
  getQuestionTypeOptionsByDomain,
} from './constants/satDomains';
import { parseAnswerChoicesPaste } from './parseAnswerChoicesPaste';
import { reflowPreservingParagraphBreaks } from './reflowSoftWrappedText';

// Heuristic: last question-mark line before A–D choices is the stem, not passage text.
function isQuestionStemLine(t) {
  if (!t || t.length < 6) return false;
  if (!/\?\s*$/.test(t)) return false;
  if (/^[A-Da-d][\.\):]\s/.test(t)) return false;

  if (/^which choice/i.test(t)) return true;

  if (/^what\b/i.test(t)) return true;
  if (/^how\b/i.test(t)) return true;
  if (/^why\b/i.test(t)) {
    const words = (t.match(/\b[\w']+\b/g) || []).length;
    return words >= 3;
  }
  if (/^when\b/i.test(t)) return true;
  if (/^where\b/i.test(t)) return true;
  if (/^who\b/i.test(t)) return true;
  if (/^whose\b/i.test(t)) return true;
  if (/^which\b/i.test(t)) return true;

  if (/^(does|do|did|is|are|was|were)\b/i.test(t)) return true;
  if (/^(can|could|would|should|may|might)\b/i.test(t)) return true;

  if (/^based on\b/i.test(t)) return true;
  if (/^according to\b/i.test(t)) return true;
  if (/^the (author|text|passage|writer|writers)\b/i.test(t)) return true;
  if (/^in (the passage|context)\b/i.test(t)) return true;
  if (/^it can (reasonably|best)\b/i.test(t)) return true;
  if (/^some (researchers|scientists)\b/i.test(t)) return true;

  return false;
}

// Metadata row is one wrapped line: "SAT Math … Domain … Skill … Difficulty".
function parseAssessmentMetadata(joined) {
  let s = joined.replace(/\s+/g, ' ').trim();
  if (!s) return null;

  let section = null;
  const low = s.toLowerCase();
  if (low.startsWith('sat reading and writing')) {
    section = SAT_SECTIONS.READING_WRITING;
    s = s.slice('SAT Reading and Writing'.length).trim();
  } else if (low.startsWith('sat math')) {
    section = SAT_SECTIONS.MATH;
    s = s.slice('SAT Math'.length).trim();
  } else {
    return null;
  }

  const dm = s.match(/\b(Easy|Medium|Hard)\s*$/i);
  if (!dm) return null;
  const difficulty = dm[1].charAt(0).toUpperCase() + dm[1].slice(1).toLowerCase();
  s = s.slice(0, dm.index).trim();

  // Longest domain first — "Problem Solving and Data Analysis" must beat "Problem".
  const domains = [...getDomainOptions(section)].sort((a, b) => b.length - a.length);
  let domain = null;
  for (const d of domains) {
    if (s.toLowerCase().startsWith(d.toLowerCase())) {
      domain = d;
      s = s.slice(d.length).trim();
      break;
    }
  }
  if (!domain) return null;

  const types = getQuestionTypeOptionsByDomain(section, domain);
  const sNorm = s.replace(/\s+/g, ' ').trim();
  let questionType = null;

  for (const t of types) {
    if (sNorm.toLowerCase() === t.toLowerCase()) {
      questionType = t;
      break;
    }
  }
  const sortedTypes = [...types].sort((a, b) => b.length - a.length);
  if (!questionType) {
    for (const t of sortedTypes) {
      if (sNorm.toLowerCase().startsWith(t.toLowerCase())) {
        questionType = t;
        break;
      }
    }
  }
  if (!questionType) {
    for (const t of sortedTypes) {
      if (t.toLowerCase().includes(sNorm.toLowerCase()) || sNorm.toLowerCase().includes(t.toLowerCase())) {
        questionType = t;
        break;
      }
    }
  }

  return {
    section,
    domain,
    questionType: questionType || '',
    difficulty,
  };
}

// Walk backward from choices to find the stem; everything above is passage.
function splitPassageAndStem(body) {
  const rawLines = body.split(/\n/);

  let stemEnd = -1;
  for (let i = rawLines.length - 1; i >= 0; i--) {
    const t = rawLines[i].trim();
    if (!t || /^[A-Da-d][\.\):]\s/.test(t)) continue;
    if (/\?\s*$/.test(t)) {
      stemEnd = i;
      break;
    }
  }

  if (stemEnd < 0) {
    const lines = rawLines.map((L) => L.trim()).filter(Boolean);
    return {
      passageText: reflowPreservingParagraphBreaks(lines.join('\n')),
      questionText: '',
    };
  }

  let stemStart = stemEnd;
  while (stemStart > 0) {
    const prev = rawLines[stemStart - 1].trim();
    if (!prev) break;
    const merged = rawLines
      .slice(stemStart - 1, stemEnd + 1)
      .map((l) => l.trim())
      .filter(Boolean)
      .join(' ');
    if (isQuestionStemLine(merged)) stemStart -= 1;
    else break;
  }

  const questionRaw = rawLines
    .slice(stemStart, stemEnd + 1)
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ');

  if (!isQuestionStemLine(questionRaw)) {
    const lines = rawLines.map((L) => L.trim()).filter(Boolean);
    return {
      passageText: reflowPreservingParagraphBreaks(lines.join('\n')),
      questionText: '',
    };
  }

  const passageRaw = rawLines.slice(0, stemStart).join('\n').replace(/\s*\n*$/, '');

  return {
    passageText: reflowPreservingParagraphBreaks(passageRaw),
    questionText: reflowPreservingParagraphBreaks(questionRaw),
  };
}

/** Max questions per clipboard paste (bulk import). */
export const SAT_EXPORT_MAX_BULK_QUESTIONS = 150;

export function splitSatExportClipboardText(raw) {
  if (raw == null || typeof raw !== 'string') return [];
  const normalized = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u2028/g, '\n')
    .replace(/\u2029/g, '\n')
    .trim();
  if (!normalized) return [];
  // Anchor on "Question ID:" so indented Word/PDF headers do not merge two exports.
  const headerRe = /^\s*Question\s*ID\s*:/gim;
  const starts = [];
  let m;
  while ((m = headerRe.exec(normalized)) !== null) {
    starts.push(m.index);
  }
  if (starts.length === 0) return [];
  const parts = [];
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i];
    const end = i + 1 < starts.length ? starts[i + 1] : normalized.length;
    const chunk = normalized.slice(start, end).trim();
    if (chunk) parts.push(chunk);
  }
  return parts.slice(0, SAT_EXPORT_MAX_BULK_QUESTIONS);
}

/**
 * Parse every SAT export block in the clipboard (same format as a single paste).
 * @param {string} raw
 * @returns {object[]} Non-null parsed objects only.
 */
export function parseMultipleSatQuestionBankPastes(raw) {
  const blocks = splitSatExportClipboardText(raw);
  const out = [];
  for (const b of blocks) {
    const p = parseSatQuestionBankPaste(b);
    if (p) out.push(p);
  }
  return out;
}

/**
 * Parse a full SAT / College Board style text export into form fields.
 * @returns {object | null}
 */
export function parseSatQuestionBankPaste(raw) {
  if (raw == null || typeof raw !== 'string') return null;
  const text = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u2028/g, '\n')
    .replace(/\u2029/g, '\n');

  if (!/\bQuestion\s*ID\s*:/i.test(text)) return null;
  if (!/\n\s*Answer\s*\n/i.test(text)) return null;
  if (!/\n\s*Question\s*\n/i.test(text)) return null;

  const out = {};

  const idM = text.match(/Question\s*ID\s*:\s*([a-zA-Z0-9]+)/i);
  if (!idM) return null;
  out.questionBankItemId = idM[1].trim();

  const metaM = text.match(
    /Assessment\s+Test\s+Domain\s+Skill\s+Difficulty\s*\n([\s\S]*?)\n\s*Question\s*\n/i
  );
  if (metaM) {
    const metaJoined = metaM[1]
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .join(' ');
    const meta = parseAssessmentMetadata(metaJoined);
    if (meta) {
      out.section = meta.section;
      out.domain = meta.domain;
      out.questionType = meta.questionType;
      out.difficulty = meta.difficulty;
    }
  }

  const qM = text.match(/\n\s*Question\s*\n([\s\S]*?)\n\s*Answer\s*\n/i);
  if (qM) {
    const { passageText, questionText } = splitPassageAndStem(qM[1].trim());
    out.passageText = passageText;
    out.questionText = questionText;
  }

  const aM = text.match(/\n\s*Answer\s*\n([\s\S]*?)\n\s*Correct Answer\s*:/i);
  if (aM) {
    const choices = parseAnswerChoicesPaste(aM[1]);
    if (choices) {
      out.answerChoices = { A: '', B: '', C: '', D: '', ...choices };
    }
  }

  const cM = text.match(/Correct\s+Answer\s*:\s*([A-Da-d])\b/i);
  if (cM) out.correctAnswer = cM[1].toUpperCase();

  const rM = text.match(/\n\s*Rationale\s*\n([\s\S]*)$/i);
  if (rM) out.explanation = reflowPreservingParagraphBreaks(rM[1].trim());

  const hasBody = Boolean(out.passageText || out.questionText);
  const hasChoices = Boolean(out.answerChoices && Object.values(out.answerChoices).some(Boolean));
  if (!hasBody && !hasChoices) return null;

  return out;
}
