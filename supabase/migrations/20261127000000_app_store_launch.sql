-- App Store / Google Play launch: Kakao sign-in, in-app purchase (RevenueCat) subscriptions,
-- server-side plan limits, moderation guard, saved jobs.

-- 1) Allow 'kakao' as a sign-in method in the audit log --------------------------------
CREATE OR REPLACE FUNCTION public.log_auth_event(_action text, _method text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  IF _action NOT IN ('auth.sign_in', 'auth.sign_out', 'auth.sign_up') THEN RAISE EXCEPTION 'invalid action'; END IF;
  IF _method NOT IN ('email', 'google', 'apple', 'kakao', 'phone', 'unknown') THEN _method := 'unknown'; END IF;
  INSERT INTO public.audit_events (actor_id, action, target_type, target_id, source, metadata)
  VALUES (auth.uid(), _action, 'user', auth.uid()::text, 'app', jsonb_build_object('method', _method));
END $$;
REVOKE EXECUTE ON FUNCTION public.log_auth_event(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_auth_event(text, text) TO authenticated;

-- 2) Subscriptions: store billing fields (written only by the revenuecat-webhook function) --
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS entitlement text,
  ADD COLUMN IF NOT EXISTS product_id text,
  ADD COLUMN IF NOT EXISTS store text,
  ADD COLUMN IF NOT EXISTS environment text,
  ADD COLUMN IF NOT EXISTS will_renew boolean,
  ADD COLUMN IF NOT EXISTS last_event_at timestamptz;

-- Current paid plan for a user: 'Free' | 'Starter' | 'Growth' | 'Business' | 'Plus'
CREATE OR REPLACE FUNCTION public.current_plan(_user_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE((
    SELECT s.plan FROM public.subscriptions s
    WHERE s.user_id = _user_id
      AND s.plan <> 'Free'
      AND s.status IN ('active', 'trialing', 'grace_period')
      AND COALESCE(s.current_period_end, s.trial_ends_at, now() + interval '1 minute') > now()
  ), 'Free')
$$;
REVOKE EXECUTE ON FUNCTION public.current_plan(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_plan(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.job_limit_for(_plan text)
RETURNS integer LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _plan WHEN 'Business' THEN 50 WHEN 'Growth' THEN 20 WHEN 'Starter' THEN 5 ELSE 1 END
$$;

-- 3) Enforce active-job limits on the server (the web app only checked this in the browser) --
CREATE OR REPLACE FUNCTION public.enforce_job_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  open_count integer;
  lim integer;
BEGIN
  IF auth.uid() IS NULL OR NEW.employer_id IS NULL OR public.has_role(NEW.employer_id, 'admin') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NOT (NEW.status IN ('Active', 'Pending') AND OLD.status NOT IN ('Active', 'Pending')) THEN
    RETURN NEW;
  END IF;
  SELECT count(*) INTO open_count FROM public.jobs
    WHERE employer_id = NEW.employer_id AND status IN ('Active', 'Pending') AND id <> NEW.id;
  lim := public.job_limit_for(public.current_plan(NEW.employer_id));
  IF open_count >= lim THEN
    RAISE EXCEPTION 'JOB_LIMIT_REACHED' USING HINT = lim::text;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS enforce_job_limit ON public.jobs;
CREATE TRIGGER enforce_job_limit BEFORE INSERT OR UPDATE OF status ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_job_limit();

-- 4) Moderation guard: employers can't publish their own posts or mark themselves verified --
CREATE OR REPLACE FUNCTION public.guard_job_moderation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'Pending';
    NEW.verified_business := false;
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT (NEW.status IN ('Closed', 'Draft'))
     AND NOT (OLD.status = 'Closed' AND NEW.status = 'Pending') THEN
    RAISE EXCEPTION 'STATUS_CHANGE_NOT_ALLOWED';
  END IF;
  NEW.verified_business := OLD.verified_business;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_job_moderation ON public.jobs;
CREATE TRIGGER guard_job_moderation BEFORE INSERT OR UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.guard_job_moderation();

REVOKE EXECUTE ON FUNCTION public.enforce_job_limit() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_job_moderation() FROM PUBLIC, anon, authenticated;

-- 5) One application per job per person ----------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS applications_job_applicant_uniq
  ON public.applications (job_id, applicant_id);

-- 6) Saved jobs (the web app only kept these in memory) --------------------------------------
CREATE TABLE IF NOT EXISTS public.saved_jobs (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, job_id)
);
GRANT SELECT, INSERT, DELETE ON public.saved_jobs TO authenticated;
GRANT ALL ON public.saved_jobs TO service_role;
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own saved jobs select" ON public.saved_jobs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own saved jobs insert" ON public.saved_jobs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own saved jobs delete" ON public.saved_jobs FOR DELETE TO authenticated USING (auth.uid() = user_id);
