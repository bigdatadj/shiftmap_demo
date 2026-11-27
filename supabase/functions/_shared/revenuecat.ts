// Shared RevenueCat → public.subscriptions sync used by revenuecat-webhook and sync-subscription.
import { createClient } from "npm:@supabase/supabase-js@2";

export const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const RC_SECRET = Deno.env.get("REVENUECAT_SECRET_API_KEY") ?? "";
export const revenueCatConfigured = () => !!RC_SECRET;

// Entitlement identifiers configured in RevenueCat → plan names stored in the database.
// Higher rank wins if a user somehow holds more than one.
const ENTITLEMENT_PLAN: Record<string, { plan: string; rank: number }> = {
  business: { plan: "Business", rank: 4 },
  growth: { plan: "Growth", rank: 3 },
  starter: { plan: "Starter", rank: 2 },
  plus: { plan: "Plus", rank: 1 },
};

type RcEntitlement = {
  expires_date: string | null;
  grace_period_expires_date?: string | null;
  product_identifier: string;
};
type RcSubscription = {
  expires_date: string | null;
  period_type?: "normal" | "trial" | "intro" | "prepaid";
  store?: string;
  is_sandbox?: boolean;
  unsubscribe_detected_at?: string | null;
  billing_issues_detected_at?: string | null;
  store_transaction_id?: string;
  original_transaction_id?: string;
};

export function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
}

export async function syncUser(userId: string) {
  const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${RC_SECRET}`, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`RevenueCat ${res.status}: ${await res.text()}`);
  const { subscriber } = (await res.json()) as {
    subscriber: { entitlements: Record<string, RcEntitlement>; subscriptions: Record<string, RcSubscription> };
  };

  const now = Date.now();
  let best: { id: string; ent: RcEntitlement; rank: number; plan: string } | null = null;
  for (const [id, ent] of Object.entries(subscriber.entitlements ?? {})) {
    const map = ENTITLEMENT_PLAN[id];
    if (!map) continue;
    const until = ent.grace_period_expires_date ?? ent.expires_date;
    const active = until === null || new Date(until).getTime() > now;
    if (active && (!best || map.rank > best.rank)) best = { id, ent, ...map };
  }

  const sub = best ? subscriber.subscriptions?.[best.ent.product_identifier] : undefined;
  const status = !best
    ? "expired"
    : sub?.billing_issues_detected_at
      ? "grace_period"
      : sub?.period_type === "trial"
        ? "trialing"
        : "active";

  const row = {
    user_id: userId,
    plan: best?.plan ?? "Free",
    status,
    entitlement: best?.id ?? null,
    product_id: best?.ent.product_identifier ?? null,
    current_period_end: best ? (best.ent.grace_period_expires_date ?? best.ent.expires_date) : null,
    trial_ends_at: sub?.period_type === "trial" ? sub.expires_date : null,
    store: sub?.store ?? null,
    environment: sub ? (sub.is_sandbox ? "sandbox" : "production") : null,
    will_renew: sub ? !sub.unsubscribe_detected_at : null,
    provider: "revenuecat",
    provider_subscription_id: sub?.original_transaction_id ?? sub?.store_transaction_id ?? null,
    last_event_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  // The user may already be deleted (account deletion) — ignore the foreign-key error in that case.
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "user_id" });
  if (error && error.code !== "23503") throw error;
  return row;
}
