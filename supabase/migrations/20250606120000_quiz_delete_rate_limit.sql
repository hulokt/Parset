-- Rate-limit quiz history deletes: max one delete per user per 3 seconds.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_quiz_delete_at timestamptz;

COMMENT ON COLUMN public.profiles.last_quiz_delete_at IS
  'Timestamp of the most recent allowed delete from public.quizzes; used for delete rate limiting.';

CREATE OR REPLACE FUNCTION public.guard_quiz_delete_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_last timestamptz;
BEGIN
  v_user_id := COALESCE(auth.uid(), OLD.user_id);
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Quiz deletion blocked. Please wait 3 seconds before deleting another quiz.';
  END IF;

  SELECT p.last_quiz_delete_at
  INTO v_last
  FROM public.profiles p
  WHERE p.user_id = v_user_id;

  IF v_last IS NOT NULL AND v_last > (now() - interval '3 seconds') THEN
    RAISE EXCEPTION 'Quiz deletion blocked. Please wait 3 seconds before deleting another quiz.';
  END IF;

  INSERT INTO public.profiles (user_id, settings, last_quiz_delete_at, created_at, updated_at)
  VALUES (v_user_id, '{}'::jsonb, now(), now(), now())
  ON CONFLICT (user_id) DO UPDATE
    SET last_quiz_delete_at = EXCLUDED.last_quiz_delete_at,
        updated_at = now();

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_quizzes_delete_rate_limit ON public.quizzes;

CREATE TRIGGER trg_quizzes_delete_rate_limit
  BEFORE DELETE ON public.quizzes
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_quiz_delete_rate_limit();
