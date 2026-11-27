-- Copied unchanged from the Lovable project (drizzle/migrations/0002_lock_account_type.sql)

CREATE OR REPLACE FUNCTION public.has_any_role(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id) $$;
REVOKE EXECUTE ON FUNCTION public.has_any_role(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_any_role(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "claim own non admin role" ON public.user_roles;
CREATE POLICY "claim own account type once" ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id AND role IN ('seeker','employer') AND NOT public.has_any_role(auth.uid()));

DROP POLICY IF EXISTS "applicants create own applications" ON public.applications;
CREATE POLICY "seekers create own applications" ON public.applications FOR INSERT TO authenticated
WITH CHECK (auth.uid() = applicant_id AND public.has_role(auth.uid(), 'seeker'));

DROP POLICY IF EXISTS "employers update applications for their jobs" ON public.applications;
CREATE POLICY "employers update applications for their jobs" ON public.applications FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(),'employer') AND EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = applications.job_id AND j.employer_id = auth.uid()))
WITH CHECK (public.has_role(auth.uid(),'employer') AND EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = applications.job_id AND j.employer_id = auth.uid()));
