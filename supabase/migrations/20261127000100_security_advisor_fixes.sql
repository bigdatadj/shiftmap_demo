-- Supabase security advisor fixes (after first deploy).
-- 1) Pin search_path on job_limit_for.
CREATE OR REPLACE FUNCTION public.job_limit_for(_plan text)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE _plan WHEN 'Business' THEN 50 WHEN 'Growth' THEN 20 WHEN 'Starter' THEN 5 ELSE 1 END
$$;

-- 2) current_plan() is only needed by the job-limit trigger (which runs as the table owner).
--    Don't expose it as an RPC that could reveal another user's plan.
REVOKE EXECUTE ON FUNCTION public.current_plan(uuid) FROM authenticated;

-- has_role / has_any_role must stay callable by signed-in users (RLS policies use them), and
-- log_auth_event is the app's sign-in logger — those advisor warnings are intentional.
