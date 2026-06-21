-- Quiz persistence integrity: answered_count column + atomic quiz numbering per user.

ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS answered_count integer;

COMMENT ON COLUMN public.quizzes.answered_count IS
  'Count of questions with a saved draft or final answer for this quiz.';

-- Backfill from metadata.userAnswers when present (best-effort).
UPDATE public.quizzes q
SET answered_count = sub.cnt
FROM (
  SELECT
    id,
    CASE
      WHEN metadata ? 'userAnswers'
        AND jsonb_typeof(metadata -> 'userAnswers') = 'object'
      THEN (
        SELECT count(*)::integer
        FROM jsonb_each_text(metadata -> 'userAnswers') AS e(key, val)
        WHERE val IS NOT NULL AND btrim(val) <> ''
      )
      ELSE 0
    END AS cnt
  FROM public.quizzes
  WHERE answered_count IS NULL
) AS sub
WHERE q.id = sub.id;

UPDATE public.quizzes
SET answered_count = 0
WHERE answered_count IS NULL;

-- Per-user monotonic quiz number allocator.
CREATE TABLE IF NOT EXISTS public.user_quiz_counters (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  last_quiz_number integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_quiz_counters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_quiz_counters_select_own ON public.user_quiz_counters;
CREATE POLICY user_quiz_counters_select_own
  ON public.user_quiz_counters
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Seed counters from existing max(quiz_number) per user.
INSERT INTO public.user_quiz_counters (user_id, last_quiz_number)
SELECT user_id, coalesce(max(quiz_number), 0)::integer
FROM public.quizzes
WHERE quiz_number IS NOT NULL
GROUP BY user_id
ON CONFLICT (user_id) DO UPDATE
SET last_quiz_number = GREATEST(
  public.user_quiz_counters.last_quiz_number,
  EXCLUDED.last_quiz_number
),
updated_at = now();

-- Atomically allocate the next quiz number for the current user.
CREATE OR REPLACE FUNCTION public.get_next_quiz_number(p_user_id uuid DEFAULT auth.uid())
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := coalesce(p_user_id, auth.uid());
  v_next integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF auth.uid() IS NOT NULL AND v_uid IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Cannot allocate quiz number for another user';
  END IF;

  INSERT INTO public.user_quiz_counters (user_id, last_quiz_number)
  VALUES (v_uid, 0)
  ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.user_quiz_counters
  SET
    last_quiz_number = last_quiz_number + 1,
    updated_at = now()
  WHERE user_id = v_uid
  RETURNING last_quiz_number INTO v_next;

  RETURN v_next;
END;
$$;

REVOKE ALL ON FUNCTION public.get_next_quiz_number(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_next_quiz_number(uuid) TO authenticated;

-- Diagnostic queries (run manually; do not auto-fix duplicates):
-- select user_id, quiz_number, count(*)
-- from public.quizzes
-- where quiz_number is not null
-- group by user_id, quiz_number
-- having count(*) > 1
-- order by user_id, quiz_number;
--
-- select
--   q.id,
--   q.user_id,
--   q.quiz_number,
--   q.status,
--   q.total_questions,
--   q.answered_count,
--   count(qq.id) as quiz_question_count,
--   q.created_at,
--   q.updated_at
-- from public.quizzes q
-- left join public.quiz_questions qq on qq.quiz_id = q.id
-- where q.status in ('planned', 'in_progress')
-- group by q.id
-- having coalesce(q.total_questions, 0) = 0 or count(qq.id) = 0
-- order by q.updated_at desc;
