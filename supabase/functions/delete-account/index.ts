// In-app account deletion (required by App Store Review Guideline 5.1.1(v) for apps with sign-up).
// Deletes the caller's own data and their auth user. Active store subscriptions are NOT cancelled
// by this — Apple/Google own billing, so the app tells the user to cancel in their store settings.
import { createClient } from "npm:@supabase/supabase-js@2";

const url = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "method not allowed" });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { error: "not signed in" });

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return json(401, { error: "not signed in" });
  const userId = data.user.id;

  try {
    // Tables without a foreign key to auth.users are cleaned up explicitly.
    // (jobs, profiles, businesses, subscriptions, saved_jobs cascade when the auth user is deleted.)
    const steps = [
      admin.from("applications").delete().eq("applicant_id", userId),
      admin.from("user_roles").delete().eq("user_id", userId),
    ];
    for (const step of steps) {
      const { error: e } = await step;
      if (e) throw e;
    }
    const { error: delErr } = await admin.auth.admin.deleteUser(userId);
    if (delErr) throw delErr;
    return json(200, { ok: true });
  } catch (e) {
    console.error("delete-account failed", e);
    return json(500, { error: "Could not delete the account. Please try again or contact support." });
  }
});
