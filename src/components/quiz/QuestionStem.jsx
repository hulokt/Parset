import { memo, useEffect, useState } from 'react';
import { cleanPreviewText, computePreviewTextClient } from '../../lib/previewText';
import { sanitizeQuestionHtml } from '../../lib/sanitizeQuestionHtml';
import './questionView.css';

const SOURCES = {
  Math: () => import('../../data/catalog/studyPreviewsMath.json'),
  'Reading & Writing': () => import('../../data/catalog/studyPreviewsReadingWriting.json'),
};
const loaded = {};

/** Short question starts with real maths, loaded once per section. */
export function useStudyPreviews(sections) {
  const key = [...new Set(sections.map(section => /math/i.test(section || '') ? 'Math' : 'Reading & Writing'))].sort().join('|');
  const [, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    for (const section of key.split('|').filter(Boolean)) if (SOURCES[section] && !loaded[section]) SOURCES[section]().then(({ default: records }) => { loaded[section] = records; }, () => { loaded[section] = {}; }).then(() => { if (active) setVersion(version => version + 1); });
    return () => { active = false; };
  }, [key]);
  return question => loaded[/math/i.test(question.section || '') ? 'Math' : 'Reading & Writing']?.[question.id];
}

/** The start of a question on at most two lines. */
export default memo(function QuestionStem({ question, record }) {
  const [html, visual] = record ?? [];
  if (html) return <span className="q-stem" dangerouslySetInnerHTML={{ __html: sanitizeQuestionHtml(html, { allowLinks: false }) }} />;
  const text = question.previewText ? cleanPreviewText(question.previewText) : computePreviewTextClient(question.passageText, question.questionText, question.section);
  return <span className="q-stem">{text || (visual ? 'This question is shown as a figure.' : 'Open the question to read it.')}</span>;
});
