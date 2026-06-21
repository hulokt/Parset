-- Slim catalog quiz rows: store canonical questionId + optional catalog_version instead of full snapshots.

ALTER TABLE public.quiz_questions
  ADD COLUMN IF NOT EXISTS catalog_version integer;

COMMENT ON COLUMN public.quiz_questions.catalog_version IS
  'Version of bundled local catalog used when question_source=catalog and question_snapshot is slim or null.';

-- question_snapshot is already nullable; no change required for legacy rows.
