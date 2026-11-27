-- Copied unchanged from the Lovable project (drizzle/migrations/0003_audit_events.sql)

CREATE TABLE public.audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  source text NOT NULL DEFAULT 'database',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
COMMENT ON TABLE public.audit_events IS 'Append-only activity log. Written only by SECURITY DEFINER triggers/functions. Never store passwords, codes, tokens or contact details here.';
CREATE INDEX audit_events_created_idx ON public.audit_events (created_at DESC);
CREATE INDEX audit_events_action_idx ON public.audit_events (action, created_at DESC);
CREATE INDEX audit_events_actor_idx ON public.audit_events (actor_id, created_at DESC);

GRANT SELECT ON public.audit_events TO authenticated;
GRANT ALL ON public.audit_events TO service_role;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read audit events" ON public.audit_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Block edits and deletes even for privileged roles that bypass RLS (append-only).
CREATE OR REPLACE FUNCTION public.audit_events_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only';
END $$;
CREATE TRIGGER audit_events_no_update BEFORE UPDATE OR DELETE ON public.audit_events
  FOR EACH ROW EXECUTE FUNCTION public.audit_events_immutable();

CREATE OR REPLACE FUNCTION public.write_audit(_action text, _target_type text, _target_id text, _metadata jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  INSERT INTO public.audit_events (actor_id, action, target_type, target_id, metadata)
  VALUES (auth.uid(), _action, _target_type, _target_id, coalesce(_metadata, '{}'::jsonb));
$$;
REVOKE EXECUTE ON FUNCTION public.write_audit(text, text, text, jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.audit_user_roles()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.write_audit('role.assigned', 'user', NEW.user_id::text, jsonb_build_object('role', NEW.role));
    RETURN NEW;
  ELSE
    PERFORM public.write_audit('role.removed', 'user', OLD.user_id::text, jsonb_build_object('role', OLD.role));
    RETURN OLD;
  END IF;
END $$;
CREATE TRIGGER audit_user_roles AFTER INSERT OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.audit_user_roles();

CREATE OR REPLACE FUNCTION public.audit_jobs()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.write_audit('job.created', 'job', NEW.id::text,
      jsonb_build_object('title', NEW.title, 'status', NEW.status, 'employer_id', NEW.employer_id));
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      PERFORM public.write_audit(
        CASE WHEN public.has_role(auth.uid(), 'admin') THEN 'job.moderated' ELSE 'job.status_changed' END,
        'job', NEW.id::text,
        jsonb_build_object('title', NEW.title, 'from', OLD.status, 'to', NEW.status, 'employer_id', NEW.employer_id));
    ELSE
      PERFORM public.write_audit('job.edited', 'job', NEW.id::text,
        jsonb_build_object('title', NEW.title, 'employer_id', NEW.employer_id));
    END IF;
    RETURN NEW;
  ELSE
    PERFORM public.write_audit('job.deleted', 'job', OLD.id::text,
      jsonb_build_object('title', OLD.title, 'employer_id', OLD.employer_id));
    RETURN OLD;
  END IF;
END $$;
CREATE TRIGGER audit_jobs AFTER INSERT OR UPDATE OR DELETE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.audit_jobs();

CREATE OR REPLACE FUNCTION public.audit_applications()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.write_audit('application.submitted', 'application', NEW.id::text,
      jsonb_build_object('job_id', NEW.job_id, 'applicant_id', NEW.applicant_id));
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    PERFORM public.write_audit('application.status_changed', 'application', NEW.id::text,
      jsonb_build_object('job_id', NEW.job_id, 'from', OLD.status, 'to', NEW.status));
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER audit_applications AFTER INSERT OR UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.audit_applications();

CREATE OR REPLACE FUNCTION public.audit_businesses()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  PERFORM public.write_audit(CASE WHEN TG_OP = 'INSERT' THEN 'business.created' ELSE 'business.updated' END,
    'business', NEW.id::text, jsonb_build_object('name', NEW.name, 'owner_id', NEW.owner_id));
  RETURN NEW;
END $$;
CREATE TRIGGER audit_businesses AFTER INSERT OR UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.audit_businesses();

-- Best-effort sign-in/out events from the app. Bound to the caller; only whitelisted actions and methods.
CREATE OR REPLACE FUNCTION public.log_auth_event(_action text, _method text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  IF _action NOT IN ('auth.sign_in', 'auth.sign_out', 'auth.sign_up') THEN RAISE EXCEPTION 'invalid action'; END IF;
  IF _method NOT IN ('email', 'google', 'apple', 'phone', 'unknown') THEN _method := 'unknown'; END IF;
  INSERT INTO public.audit_events (actor_id, action, target_type, target_id, source, metadata)
  VALUES (auth.uid(), _action, 'user', auth.uid()::text, 'app', jsonb_build_object('method', _method));
END $$;
REVOKE EXECUTE ON FUNCTION public.log_auth_event(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_auth_event(text, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.audit_user_roles() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_jobs() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_applications() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_businesses() FROM PUBLIC, anon, authenticated;
