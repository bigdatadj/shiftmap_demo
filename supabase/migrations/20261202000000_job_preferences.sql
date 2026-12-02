-- 맞춤 구직조건 (Product Spec §4.3, S-05): a seeker's preferred job conditions and up to
-- three saved work areas, each with its own radius. Owner-only. Adds new tables only;
-- existing tables and data are untouched.
-- Rollback: DROP TABLE public.preferred_regions; DROP TABLE public.job_preferences;
--           DROP FUNCTION public.enforce_region_limit();

CREATE TABLE public.job_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  categories text[] NOT NULL DEFAULT '{}',       -- job category keys (domain.ts JobCategory)
  employment_types text[] NOT NULL DEFAULT '{}', -- Casual, Part-time, ...
  work_hours text[] NOT NULL DEFAULT '{}',       -- Morning, Afternoon, Evening, Overnight, Weekend
  min_pay numeric(6,2) CHECK (min_pay IS NULL OR (min_pay >= 0 AND min_pay <= 500)),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.preferred_regions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 120), -- what the user typed / chose
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  radius_km smallint NOT NULL DEFAULT 10 CHECK (radius_km BETWEEN 1 AND 100),
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 3),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, position)
);
CREATE INDEX preferred_regions_user_idx ON public.preferred_regions (user_id);

-- At most three saved areas per person, even if positions are reused oddly.
CREATE OR REPLACE FUNCTION public.enforce_region_limit()
RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  IF (SELECT count(*) FROM public.preferred_regions WHERE user_id = NEW.user_id AND id <> NEW.id) >= 3 THEN
    RAISE EXCEPTION 'REGION_LIMIT_REACHED' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER preferred_regions_limit BEFORE INSERT ON public.preferred_regions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_region_limit();

ALTER TABLE public.job_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preferred_regions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own preferences" ON public.job_preferences FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own regions" ON public.preferred_regions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_preferences, public.preferred_regions TO authenticated;
