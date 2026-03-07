-- Newsletter subscribers (e.g. footer "Get Updates" signup)
-- Run this in Supabase SQL Editor: Dashboard → SQL Editor → New Query → paste & Run

CREATE TABLE public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (email)
);

-- Enable RLS
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- Allow anon + authenticated to INSERT (anyone can subscribe)
CREATE POLICY "Anyone can subscribe to newsletter"
  ON public.newsletter_subscribers
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Grant INSERT to anon and authenticated (RLS allows it; Postgres needs the grant)
GRANT INSERT ON public.newsletter_subscribers TO anon;
GRANT INSERT ON public.newsletter_subscribers TO authenticated;

-- Optional: index for admin lookups
CREATE INDEX idx_newsletter_subscribers_email ON public.newsletter_subscribers (lower(email));
