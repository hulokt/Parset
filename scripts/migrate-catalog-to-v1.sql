-- Migrate legacy Supabase catalog question IDs (catalog-*) to local catalog v1 IDs
-- (question_bank_item_id hex). Slims bloated question_snapshot JSON and fixes analytics.
--
-- Safe to re-run: only touches rows whose question_id still starts with 'catalog-'.

BEGIN;

CREATE TEMP TABLE catalog_id_migration ON COMMIT DROP AS
SELECT DISTINCT ON (old_id)
  old_id,
  new_id
FROM (
  SELECT
    qq.question_id AS old_id,
    TRIM(COALESCE(
      NULLIF(qq.question_snapshot->>'questionBankItemId', ''),
      NULLIF(qq.question_snapshot->>'question_bank_item_id', ''),
      cq.question_bank_item_id
    )) AS new_id
  FROM quiz_questions qq
  LEFT JOIN catalog_questions cq ON cq.id = qq.question_id
  WHERE qq.question_id LIKE 'catalog-%'

  UNION

  SELECT
    qr.question_id AS old_id,
    TRIM(COALESCE(
      NULLIF(cq.question_bank_item_id, ''),
      NULLIF(qq.question_snapshot->>'questionBankItemId', ''),
      NULLIF(qq.question_snapshot->>'question_bank_item_id', ''),
      cq2.question_bank_item_id
    )) AS new_id
  FROM quiz_responses qr
  LEFT JOIN catalog_questions cq ON cq.id = qr.question_id
  LEFT JOIN quiz_questions qq ON qq.id = qr.quiz_question_id
  LEFT JOIN catalog_questions cq2 ON cq2.id = qq.question_id
  WHERE qr.question_id LIKE 'catalog-%'
) sub
WHERE new_id IS NOT NULL AND new_id <> '';

-- 1) quiz_questions: remap id, slim snapshot, set catalog v1
WITH enriched AS (
  SELECT
    qq.id AS qq_id,
    m.new_id,
    qq.question_snapshot AS snap,
    cq.section AS cq_section,
    cq.domain AS cq_domain,
    cq.questiontype AS cq_questiontype,
    cq.difficulty AS cq_difficulty,
    (
      SELECT r.user_answer
      FROM quiz_responses r
      WHERE r.quiz_question_id = qq.id
      ORDER BY r.answered_at DESC NULLS LAST
      LIMIT 1
    ) AS resp_user_answer,
    (
      SELECT r.is_correct
      FROM quiz_responses r
      WHERE r.quiz_question_id = qq.id
      ORDER BY r.answered_at DESC NULLS LAST
      LIMIT 1
    ) AS resp_is_correct
  FROM quiz_questions qq
  JOIN catalog_id_migration m ON m.old_id = qq.question_id
  LEFT JOIN catalog_questions cq ON cq.id = m.old_id
)
UPDATE quiz_questions qq
SET
  question_id = e.new_id,
  question_source = 'catalog',
  catalog_version = 1,
  question_snapshot = jsonb_strip_nulls(
    jsonb_build_object(
      'id', e.new_id,
      'origin', 'catalog',
      'catalogVersion', 1,
      'section', COALESCE(e.snap->>'section', e.cq_section),
      'domain', COALESCE(e.snap->>'domain', e.cq_domain),
      'questionType', COALESCE(
        e.snap->>'questionType',
        e.snap->>'questiontype',
        e.cq_questiontype
      ),
      'difficulty', COALESCE(e.snap->>'difficulty', e.cq_difficulty),
      'questionBankItemId', e.new_id,
      'userAnswer', COALESCE(
        e.snap->'userAnswer',
        CASE WHEN e.resp_user_answer IS NOT NULL THEN to_jsonb(e.resp_user_answer) END
      ),
      'isCorrect', COALESCE(
        e.snap->'isCorrect',
        CASE WHEN e.resp_is_correct IS NOT NULL THEN to_jsonb(e.resp_is_correct) END
      ),
      'hasCheckedAnswer', to_jsonb(
        COALESCE(
          NULLIF(e.snap->>'hasCheckedAnswer', '')::boolean,
          NULLIF(e.snap->>'answerLocked', '')::boolean,
          e.resp_is_correct IS NOT NULL,
          false
        )
      ),
      'showExplanation', to_jsonb(
        COALESCE(NULLIF(e.snap->>'showExplanation', '')::boolean, false)
      ),
      'answerLocked', to_jsonb(
        COALESCE(
          NULLIF(e.snap->>'answerLocked', '')::boolean,
          NULLIF(e.snap->>'hasCheckedAnswer', '')::boolean,
          e.resp_is_correct IS NOT NULL,
          false
        )
      )
    )
  )
FROM enriched e
WHERE qq.id = e.qq_id;

-- 2) quiz_responses: remap question_id and normalize source for analytics
UPDATE quiz_responses qr
SET
  question_id = m.new_id,
  question_source = 'catalog'
FROM catalog_id_migration m
WHERE qr.question_id = m.old_id;

-- 3) quizzes.metadata: remap question id references (flags, checks, answers, lists)
UPDATE quizzes q
SET metadata = jsonb_set(
  jsonb_set(
    jsonb_set(
      jsonb_set(
        COALESCE(q.metadata, '{}'::jsonb),
        '{flaggedQuestions}',
        COALESCE((
          SELECT jsonb_agg(to_jsonb(COALESCE(m.new_id, elem)))
          FROM jsonb_array_elements_text(COALESCE(q.metadata->'flaggedQuestions', '[]'::jsonb)) AS t(elem)
          LEFT JOIN catalog_id_migration m ON m.old_id = elem
        ), '[]'::jsonb),
        true
      ),
      '{checkedQuestions}',
      COALESCE((
        SELECT jsonb_agg(to_jsonb(COALESCE(m.new_id, elem)))
        FROM jsonb_array_elements_text(COALESCE(q.metadata->'checkedQuestions', '[]'::jsonb)) AS t(elem)
        LEFT JOIN catalog_id_migration m ON m.old_id = elem
      ), '[]'::jsonb),
      true
    ),
    '{question_ids}',
    COALESCE((
      SELECT jsonb_agg(to_jsonb(COALESCE(m.new_id, elem)))
      FROM jsonb_array_elements_text(COALESCE(q.metadata->'question_ids', '[]'::jsonb)) AS t(elem)
      LEFT JOIN catalog_id_migration m ON m.old_id = elem
    ), '[]'::jsonb),
    true
  ),
  '{showExplanation}',
  COALESCE((
    SELECT jsonb_object_agg(COALESCE(m.new_id, e.key), e.value)
    FROM jsonb_each(COALESCE(q.metadata->'showExplanation', '{}'::jsonb)) AS e(key, value)
    LEFT JOIN catalog_id_migration m ON m.old_id = e.key
  ), '{}'::jsonb),
  true
)
WHERE q.metadata::text LIKE '%catalog-%';

UPDATE quizzes q
SET metadata = jsonb_set(
  COALESCE(q.metadata, '{}'::jsonb),
  '{userAnswers}',
  COALESCE((
    SELECT jsonb_object_agg(COALESCE(m.new_id, e.key), e.value)
    FROM jsonb_each(COALESCE(q.metadata->'userAnswers', '{}'::jsonb)) AS e(key, value)
    LEFT JOIN catalog_id_migration m ON m.old_id = e.key
  ), '{}'::jsonb),
  true
)
WHERE q.metadata::text LIKE '%catalog-%'
  AND q.metadata ? 'userAnswers';

COMMIT;
