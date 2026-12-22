// Question Bank PDF download — built in the browser with pdfmake, no print window or screenshot.
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { brand } from '../../branding/brand';
import { normalizeToAppQuestion } from '../canonicalQuestion';
import { resolveMcqCorrectLetter } from '../quiz/mcqAnswerMapping';
import { getSatQuestionId } from '../catalog/satQuestionId';
import { fetchImageAsDataUrl, htmlToPdfmakeContent } from './questionBankPdfContent';
import { loadPdfWordmark } from './pdfAssets';

if (pdfFonts?.pdfMake?.vfs) {
  pdfMake.vfs = pdfFonts.pdfMake.vfs;
} else if (pdfFonts?.vfs) {
  pdfMake.vfs = pdfFonts.vfs;
}

export const SAT_PDF_EXPORT_MODE = {
  QUESTIONS_ONLY: 'questions_only',
  WITH_RATIONALE: 'with_rationale',
};

const PAGE_MARGIN = 33;

function sectionTestLabel(section) {
  return /math/i.test(String(section || '')) ? 'Math' : 'Reading and Writing';
}

function buildDifficultyBars(difficulty) {
  const level = String(difficulty || 'Medium');
  const filled = level === 'Hard' ? 3 : level === 'Medium' ? 2 : 1;
  const barW = 10;
  const barH = 5;
  const gap = 2;
  const canvas = [];
  for (let i = 0; i < 3; i += 1) {
    canvas.push({
      type: 'rect',
      x: i * (barW + gap),
      y: 0,
      w: barW,
      h: barH,
      color: i < filled ? '#000000' : '#e8e8e8',
      lineColor: '#666666',
      lineWidth: 0.3,
    });
  }
  return {
    canvas,
    width: 3 * (barW + gap) - gap,
    height: barH,
    margin: [0, 3, 0, 0],
  };
}

function buildMetadataTable(q) {
  return {
    table: {
      headerRows: 1,
      widths: ['*', '*', '*', '*', '*'],
      body: [
        [
          { text: 'Assessment', style: 'metaHeader' },
          { text: 'Test', style: 'metaHeader' },
          { text: 'Domain', style: 'metaHeader' },
          { text: 'Skill', style: 'metaHeader' },
          { text: 'Difficulty', style: 'metaHeader' },
        ],
        [
          { text: 'SAT', style: 'metaCell' },
          { text: sectionTestLabel(q.section), style: 'metaCell' },
          { text: String(q.domain || ''), style: 'metaCell' },
          { text: String(q.questionType || ''), style: 'metaCell' },
          {
            stack: [
              { text: String(q.difficulty || 'Medium'), style: 'metaCell', alignment: 'center' },
              { ...buildDifficultyBars(q.difficulty), alignment: 'center' },
            ],
            style: 'metaCell',
          },
        ],
      ],
    },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: () => 0.5,
      hLineColor: () => '#bdbdbd',
      vLineColor: () => '#bdbdbd',
      fillColor: (rowIndex) => (rowIndex === 0 ? '#2b2b2b' : null),
      paddingLeft: () => 5,
      paddingRight: () => 5,
      paddingTop: () => 4,
      paddingBottom: () => 4,
    },
    margin: [0, 0, 0, 10],
  };
}

async function buildQuestionBody(q, warnings) {
  const blocks = [];

  if (q.passageText) {
    blocks.push(...(await htmlToPdfmakeContent(q.passageText, warnings)));
  }

  if (q.passageImage) {
    try {
      const dataUrl = await fetchImageAsDataUrl(q.passageImage);
      blocks.push({ image: dataUrl, width: 480, margin: [0, 4, 0, 8] });
    } catch {
      warnings.push(`Question ${q.id}: passage image unavailable`);
      blocks.push({ text: '[Passage image unavailable]', fontSize: 9, italics: true, color: '#666666' });
    }
  }

  if (q.questionText) {
    blocks.push(...(await htmlToPdfmakeContent(q.questionText, warnings)));
  }

  return blocks;
}

async function buildAnswerChoices(q, warnings) {
  const blocks = [];
  for (const letter of ['A', 'B', 'C', 'D']) {
    const choice = q.answerChoices?.[letter];
    if (!choice) continue;
    const choiceContent = await htmlToPdfmakeContent(choice, warnings);
    blocks.push({
      columns: [
        { text: `${letter}.`, width: 14, fontSize: 10 },
        { stack: choiceContent.length ? choiceContent : [{ text: '' }], width: '*' },
      ],
      columnGap: 4,
      margin: [0, 0, 0, 4],
    });
  }
  return blocks;
}

async function buildQuestionBlocks(raw, mode, warnings) {
  const q = normalizeToAppQuestion(raw);
  if (!q) return [];

  const satId = getSatQuestionId(q) || q.id;
  const content = [
    { text: `Question ID: ${satId}`, style: 'questionId' },
    buildMetadataTable(q),
    { text: 'Question', style: 'sectionLabel' },
    ...(await buildQuestionBody(q, warnings)),
    { text: 'Answer', style: 'sectionLabel' },
    ...(await buildAnswerChoices(q, warnings)),
  ];

  if (mode === SAT_PDF_EXPORT_MODE.WITH_RATIONALE) {
    const letter = resolveMcqCorrectLetter(q) || String(q.correctAnswer || '').trim();
    content.push(
      { text: `Correct Answer: ${letter}`, style: 'correctAnswer', margin: [0, 10, 0, 6] },
      { text: 'Rationale', style: 'sectionLabel' },
    );

    if (q.explanation) {
      content.push(...(await htmlToPdfmakeContent(q.explanation, warnings)));
    }

    if (q.explanationImage) {
      try {
        const dataUrl = await fetchImageAsDataUrl(q.explanationImage);
        content.push({ image: dataUrl, width: 480, margin: [0, 4, 0, 8] });
      } catch {
        warnings.push(`Question ${q.id}: rationale image unavailable`);
      }
    }

    const video = q.explanationVideoUrl;
    if (video && String(video).startsWith('http')) {
      content.push({
        text: `Video explanation: ${video}`,
        link: String(video),
        color: '#1155cc',
        fontSize: 9,
        margin: [0, 6, 0, 0],
        decoration: 'underline',
      });
    }
  }

  return content;
}

function buildFilename(mode) {
  const date = new Date().toISOString().slice(0, 10);
  const suffix =
    mode === SAT_PDF_EXPORT_MODE.WITH_RATIONALE ? 'with-rationale' : 'questions-only';
  return `${brand.slug}-sat-question-bank-${suffix}-${date}.pdf`;
}

export async function downloadSatQuestionBankPdf(questions, options = {}) {
  const { mode = SAT_PDF_EXPORT_MODE.QUESTIONS_ONLY, onProgress } = options;
  const list = Array.isArray(questions) ? questions.filter(Boolean) : [];

  if (!list.length) {
    throw new Error('No questions to export.');
  }

  const warnings = [];
  onProgress?.('Generating PDF');

  const allContent = [];
  for (let i = 0; i < list.length; i += 1) {
    const blocks = await buildQuestionBlocks(list[i], mode, warnings);
    allContent.push(...blocks);
    if (i < list.length - 1) {
      allContent.push({ text: '', pageBreak: 'after' });
    }
  }

  const logo = await loadPdfWordmark();
  const docDefinition = {
    info: { title: `${brand.name} SAT Question Bank`, creator: brand.name, author: brand.name },
    images: logo ? { wordmark: logo } : {},
    header: {
      columns: [
        logo ? { image: 'wordmark', width: 44 } : { text: brand.name, width: 'auto', margin: [0, 2, 0, 0] },
        { text: 'SAT Question Bank', margin: [0, 2, 0, 0] },
      ],
      columnGap: 5, fontSize: 9, color: '#555555', margin: [PAGE_MARGIN, 8, PAGE_MARGIN, 0],
    },
    pageSize: 'LETTER',
    pageMargins: [PAGE_MARGIN, PAGE_MARGIN, PAGE_MARGIN, PAGE_MARGIN],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 10,
      color: '#1a1a1a',
      lineHeight: 1.25,
    },
    styles: {
      questionId: { fontSize: 15, bold: true, margin: [0, 0, 0, 8] },
      sectionLabel: { fontSize: 11, bold: true, margin: [0, 8, 0, 6] },
      correctAnswer: { fontSize: 11, bold: true },
      metaHeader: { bold: true, fontSize: 9, color: '#ffffff', alignment: 'center' },
      metaCell: { fontSize: 9, alignment: 'center', color: '#1a1a1a' },
    },
    content: allContent,
  };

  const filename = buildFilename(mode);
  onProgress?.('Downloading');

  const pdf = pdfMake.createPdf(docDefinition);
  await pdf.download(filename);

  return { success: true, filename, warnings };
}
