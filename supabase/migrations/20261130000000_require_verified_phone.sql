-- Require a verified phone number (Product Spec §5: phone check right after first sign-in)
-- before an account can pick its type, post a job or apply. The app already blocks these
-- screens until the phone is verified; this makes the server enforce it too, so the check
-- can't be skipped by calling the API directly.
--
-- NOT APPLIED YET — needs the user's approval. Only extends existing INSERT checks; no data
-- is changed. Rollback: re-run the previous CREATE POLICY statements (listed under each DROP).

CREATE OR REPLACE FUNCTION public.phone_verified()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users u WHERE u.id = auth.uid() AND u.phone_confirmed_at IS NOT NULL
  )
$$;
REVOKE EXECUTE ON FUNCTION public.phone_verified() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.phone_verified() TO authenticated, service_role;

-- Account type (was: auth.uid() = user_id AND role IN ('seeker','employer') AND NOT has_any_role)
DROP POLICY IF EXISTS "claim own account type once" ON public.user_roles;
CREATE POLICY "claim own account type once" ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id AND role IN ('seeker', 'employer')
  AND NOT public.has_any_role(auth.uid()) AND public.phone_verified()
);

-- Job posts (was: auth.uid() = employer_id AND has_role(employer))
DROP POLICY IF EXISTS "employers create own jobs" ON public.jobs;
CREATE POLICY "employers create own jobs" ON public.jobs FOR INSERT TO authenticated
WITH CHECK (auth.uid() = employer_id AND public.has_role(auth.uid(), 'employer') AND public.phone_verified());

-- Applications (was: auth.uid() = applicant_id AND has_role(seeker))
DROP POLICY IF EXISTS "seekers create own applications" ON public.applications;
CREATE POLICY "seekers create own applications" ON public.applications FOR INSERT TO authenticated
WITH CHECK (auth.uid() = applicant_id AND public.has_role(auth.uid(), 'seeker') AND public.phone_verified());
