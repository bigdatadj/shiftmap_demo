// RevenueCat → Supabase subscription sync (webhook).
// RevenueCat calls this URL on every purchase / renewal / cancel / expiry. We don't trust the event
// body for the final state: we re-read the customer from RevenueCat's REST API (their recommended
// approach) and write one row per user into public.subscriptions.
//
// Secrets (npx supabase secrets set ...):
//   REVENUECAT_WEBHOOK_AUTH     – same value as RevenueCat → Integrations → Webhooks → Authorization header
//   REVENUECAT_SECRET_API_KEY   – RevenueCat secret API key (v1, starts with sk_)
import { json, revenueCatConfigured, syncUser } from "../_shared/revenuecat.ts";

const WEBHOOK_AUTH = Deno.env.get("REVENUECAT_WEBHOOK_AUTH") ?? "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pickUserId(event: Record<string, unknown>): string | null {
  const candidates = [
    event.app_user_id,
    event.original_app_user_id,
    ...((event.aliases as string[] | undefined) ?? []),
    ...((event.transferred_to as string[] | undefined) ?? []),
  ];
  for (const c of candidates) if (typeof c === "string" && UUID.test(c)) return c;
  return null;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "method not allowed" });
  if (!WEBHOOK_AUTH || !revenueCatConfigured()) return json(500, { error: "webhook secrets are not configured" });

  const auth = req.headers.get("Authorization") ?? "";
  if (auth !== WEBHOOK_AUTH && auth !== `Bearer ${WEBHOOK_AUTH}`) return json(401, { error: "unauthorized" });

  let body: { event?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "invalid json" });
  }
  const event = body.event ?? {};
  if (event.type === "TEST") return json(200, { ok: true, test: true });

  const userId = pickUserId(event);
  // Anonymous RevenueCat users ($RCAnonymousID:...) aren't linked to a ShiftMap account — nothing to do.
  if (!userId) return json(200, { ok: true, skipped: "no ShiftMap user id on event" });

  try {
    const row = await syncUser(userId);
    return json(200, { ok: true, plan: row.plan, status: row.status });
  } catch (e) {
    console.error("revenuecat sync failed", e);
    // Non-200 makes RevenueCat retry (up to 5 times over ~80 minutes).
    return json(500, { error: "sync failed" });
  }
});
