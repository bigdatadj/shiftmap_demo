// Called by the app right after a purchase / restore so the server knows the new plan immediately
// (the webhook can take a few seconds). Only syncs the signed-in caller.
import { admin, json, revenueCatConfigured, syncUser } from "../_shared/revenuecat.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "method not allowed" }, cors);
  if (!revenueCatConfigured()) return json(500, { error: "REVENUECAT_SECRET_API_KEY is not set" }, cors);

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data, error } = await admin.auth.getUser(token);
  if (!token || error || !data.user) return json(401, { error: "not signed in" }, cors);

  try {
    const row = await syncUser(data.user.id);
    return json(200, { ok: true, plan: row.plan, status: row.status, current_period_end: row.current_period_end }, cors);
  } catch (e) {
    console.error("sync-subscription failed", e);
    return json(500, { error: "sync failed" }, cors);
  }
});
