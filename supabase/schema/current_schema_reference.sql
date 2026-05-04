-- SatLog current public schema reference
-- Generated after final destructive relational cleanup. No private row data included.

-- Active helper functions
CREATE OR REPLACE FUNCTION public.satlog_is_catalog_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admins a
    WHERE a.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.satlog_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.satlog_set_user_questions_lastupdated()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  NEW.lastupdated = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_catalog_lastupdated()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.lastupdated = now();
  RETURN NEW;
END;
$$;

-- Active tables
CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.user_questions (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  origin text DEFAULT 'user'::text,
  section text,
  domain text,
  questiontype text,
  passagetext text,
  passageimage text,
  questiontext text,
  answerchoices jsonb,
  correctanswer text,
  explanation text,
  explanationimage text,
  difficulty text,
  hidden boolean DEFAULT false,
  createdat timestamptz DEFAULT now(),
  lastupdated timestamptz DEFAULT now()
);

CREATE TABLE public.catalog_questions (
  id text PRIMARY KEY,
  origin text DEFAULT 'catalog'::text,
  section text,
  domain text,
  questiontype text,
  passagetext text,
  passageimage text,
  questiontext text,
  answerchoices jsonb,
  correctanswer text,
  explanation text,
  explanationimage text,
  difficulty text,
  hidden boolean DEFAULT false,
  createdat timestamptz DEFAULT now(),
  lastupdated timestamptz DEFAULT now()
);

CREATE TABLE public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  legacy_quiz_id text,
  quiz_number integer,
  status text NOT NULL CHECK (status = ANY (ARRAY['planned', 'in_progress', 'completed', 'abandoned'])),
  planned_for timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  last_saved_at timestamptz NOT NULL DEFAULT now(),
  score integer,
  total_questions integer,
  correct_count integer,
  time_spent_seconds integer,
  ai_analysis_json jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id text NOT NULL,
  question_source text NOT NULL CHECK (question_source = ANY (ARRAY['user', 'catalog', 'snapshot', 'unknown'])),
  position integer NOT NULL,
  question_snapshot jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT quiz_questions_quiz_position_unique UNIQUE (quiz_id, position)
);

CREATE TABLE public.quiz_responses (
  id bigint PRIMARY KEY DEFAULT nextval('quiz_responses_id_seq'::regclass),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_id uuid REFERENCES public.quizzes(id) ON DELETE CASCADE,
  quiz_question_id uuid REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
  question_id text NOT NULL,
  question_source text NOT NULL CHECK (question_source = ANY (ARRAY['user', 'catalog', 'snapshot', 'unknown'])),
  user_answer text,
  correct_answer text,
  is_correct boolean,
  answered_at timestamptz NOT NULL DEFAULT now(),
  time_spent_seconds integer,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE public.calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  legacy_event_id text,
  title text NOT NULL,
  event_type text NOT NULL DEFAULT 'study'::text CHECK (event_type = ANY (ARRAY['study', 'quiz', 'reminder', 'custom'])),
  start_at timestamptz NOT NULL,
  end_at timestamptz,
  linked_quiz_id uuid REFERENCES public.quizzes(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Derived stats table still used by the current app profile/rank code.
CREATE TABLE public.user_stats (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  points integer DEFAULT 0,
  rank integer DEFAULT 0,
  questions_added integer DEFAULT 0,
  quizzes_completed integer DEFAULT 0,
  edits integer DEFAULT 0,
  high_scores integer DEFAULT 0,
  daily_logins integer DEFAULT 0,
  streak_days integer DEFAULT 0,
  last_login timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX idx_user_questions_created ON public.user_questions (user_id, createdat DESC);
CREATE INDEX idx_user_questions_user_id ON public.user_questions (user_id);
CREATE INDEX idx_user_questions_user_section ON public.user_questions (user_id, section);
CREATE INDEX idx_user_questions_user_domain ON public.user_questions (user_id, domain);
CREATE INDEX idx_catalog_questions_section ON public.catalog_questions (section);
CREATE INDEX idx_catalog_questions_domain ON public.catalog_questions (domain);
CREATE INDEX idx_catalog_questions_difficulty ON public.catalog_questions (difficulty);
CREATE INDEX idx_catalog_questions_visible ON public.catalog_questions (lastupdated DESC) WHERE hidden = false;
CREATE INDEX idx_newsletter_subscribers_email ON public.newsletter_subscribers (lower(email));
CREATE UNIQUE INDEX quizzes_user_legacy_quiz_unique ON public.quizzes (user_id, legacy_quiz_id) WHERE legacy_quiz_id IS NOT NULL;
CREATE INDEX quizzes_user_status_idx ON public.quizzes (user_id, status);
CREATE INDEX quizzes_user_completed_at_idx ON public.quizzes (user_id, completed_at DESC NULLS LAST);
CREATE INDEX quizzes_user_quiz_number_idx ON public.quizzes (user_id, quiz_number);
CREATE INDEX quiz_questions_quiz_idx ON public.quiz_questions (quiz_id);
CREATE INDEX quiz_questions_user_question_idx ON public.quiz_questions (user_id, question_id);
CREATE INDEX quiz_responses_quiz_idx ON public.quiz_responses (quiz_id);
CREATE INDEX quiz_responses_quiz_question_idx ON public.quiz_responses (quiz_question_id);
CREATE INDEX quiz_responses_user_answered_at_idx ON public.quiz_responses (user_id, answered_at DESC);
CREATE INDEX quiz_responses_user_question_idx ON public.quiz_responses (user_id, question_id);
CREATE UNIQUE INDEX calendar_events_user_legacy_unique ON public.calendar_events (user_id, legacy_event_id) WHERE legacy_event_id IS NOT NULL;
CREATE INDEX calendar_events_user_start_idx ON public.calendar_events (user_id, start_at);
CREATE INDEX calendar_events_user_linked_quiz_idx ON public.calendar_events (user_id, linked_quiz_id);
CREATE INDEX idx_user_stats_points ON public.user_stats (points);

-- RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select_own ON public.profiles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY profiles_insert_own ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY profiles_delete_own ON public.profiles FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY admins_self_select ON public.admins FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY user_q_select ON public.user_questions FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY user_q_insert ON public.user_questions FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY user_q_update ON public.user_questions FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY user_q_delete ON public.user_questions FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY catalog_select_visible_or_admin ON public.catalog_questions FOR SELECT TO authenticated USING ((COALESCE(hidden, false) = false) OR public.satlog_is_catalog_admin());
CREATE POLICY "catalog insert admin only" ON public.catalog_questions FOR INSERT TO authenticated WITH CHECK (public.satlog_is_catalog_admin());
CREATE POLICY "catalog update admin only" ON public.catalog_questions FOR UPDATE TO authenticated USING (public.satlog_is_catalog_admin()) WITH CHECK (public.satlog_is_catalog_admin());
CREATE POLICY "catalog delete admin only" ON public.catalog_questions FOR DELETE TO authenticated USING (public.satlog_is_catalog_admin());

CREATE POLICY "Anyone can subscribe to newsletter" ON public.newsletter_subscribers FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE POLICY quizzes_select_own ON public.quizzes FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY quizzes_insert_own ON public.quizzes FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY quizzes_update_own ON public.quizzes FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY quizzes_delete_own ON public.quizzes FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY qq_select_own ON public.quiz_questions FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY qq_insert_own ON public.quiz_questions FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY qq_update_own ON public.quiz_questions FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY qq_delete_own ON public.quiz_questions FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY qr_select_own ON public.quiz_responses FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY qr_insert_own ON public.quiz_responses FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY qr_update_own ON public.quiz_responses FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY qr_delete_own ON public.quiz_responses FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY ce_select_own ON public.calendar_events FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY ce_insert_own ON public.calendar_events FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY ce_update_own ON public.calendar_events FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY ce_delete_own ON public.calendar_events FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY user_stats_select_own ON public.user_stats FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY user_stats_insert_own ON public.user_stats FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY user_stats_update_own ON public.user_stats FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY user_stats_delete_own ON public.user_stats FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- Triggers
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.satlog_set_updated_at();
CREATE TRIGGER trg_user_questions_lastupdated BEFORE UPDATE ON public.user_questions FOR EACH ROW EXECUTE FUNCTION public.satlog_set_user_questions_lastupdated();
CREATE TRIGGER trg_update_catalog_lastupdated BEFORE UPDATE ON public.catalog_questions FOR EACH ROW EXECUTE FUNCTION public.update_catalog_lastupdated();
CREATE TRIGGER trg_quizzes_updated_at BEFORE UPDATE ON public.quizzes FOR EACH ROW EXECUTE FUNCTION public.satlog_set_updated_at();
CREATE TRIGGER trg_calendar_events_updated_at BEFORE UPDATE ON public.calendar_events FOR EACH ROW EXECUTE FUNCTION public.satlog_set_updated_at();

