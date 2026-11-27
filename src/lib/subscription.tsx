// Plan state + freemium gates (port of the web app's src/lib/gates.tsx), backed by in-app purchases.
// Source of truth: public.subscriptions (written by the revenuecat-webhook / sync-subscription functions).
// RevenueCat's on-device CustomerInfo is merged in so a fresh purchase unlocks instantly.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, usePathname } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Linking, Platform } from "react-native";
import Purchases, { LOG_LEVEL, type CustomerInfo } from "react-native-purchases";
import { useAuth } from "./auth";
import { PLANS, planByEntitlement, planByName, planUnlocks, type PlanDef, type PlanName, type PremiumFeature } from "./domain";
import { functionsUrl, supabase } from "./supabase";

const RC_KEY = Platform.select({
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
  default: undefined,
});

let configured = false;
export function purchasesReady() {
  return configured;
}

function planFromCustomerInfo(info: CustomerInfo | null): PlanDef {
  if (!info) return PLANS[0];
  let best = PLANS[0];
  for (const id of Object.keys(info.entitlements.active)) {
    const p = planByEntitlement(id);
    if (p && p.rank > best.rank) best = p;
  }
  return best;
}

type DbSub = { plan: string; status: string; current_period_end: string | null; trial_ends_at: string | null; will_renew: boolean | null; store: string | null };

function planFromDb(row: DbSub | null | undefined): PlanDef {
  if (!row || row.plan === "Free") return PLANS[0];
  if (!["active", "trialing", "grace_period"].includes(row.status)) return PLANS[0];
  const until = row.current_period_end ?? row.trial_ends_at;
  if (until && new Date(until) <= new Date()) return PLANS[0];
  return planByName(row.plan);
}

type LoginPrompt = { action: string } | null;

interface SubscriptionValue {
  plan: PlanDef;
  planName: PlanName;
  dbRow: DbSub | null;
  storeAvailable: boolean;
  isPremium: boolean;
  unlocks: (f: PremiumFeature) => boolean;
  refresh: () => Promise<void>;
  syncServer: () => Promise<void>;
  /** Run fn if signed in, otherwise show the sign-up prompt. */
  requireAuth: (action: string, fn?: () => void) => boolean;
  /** Run fn if the plan unlocks the feature, otherwise open the paywall. */
  requirePremium: (feature: PremiumFeature, fn?: () => void) => boolean;
  openPaywall: (feature?: PremiumFeature) => void;
  manageSubscription: () => void;
  loginPrompt: LoginPrompt;
  dismissLogin: () => void;
}

const Ctx = createContext<SubscriptionValue | null>(null);

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const pathname = usePathname();
  const [info, setInfo] = useState<CustomerInfo | null>(null);
  const [loginPrompt, setLoginPrompt] = useState<LoginPrompt>(null);

  // Configure RevenueCat once.
  useEffect(() => {
    if (configured || !RC_KEY) return;
    try {
      if (__DEV__) void Purchases.setLogLevel(LOG_LEVEL.WARN);
      Purchases.configure({ apiKey: RC_KEY, appUserID: user?.id ?? null });
      configured = true;
      Purchases.addCustomerInfoUpdateListener(setInfo);
      Purchases.getCustomerInfo().then(setInfo).catch(() => {});
    } catch (e) {
      // Expo Go / web: native store module isn't available.
      console.warn("RevenueCat not available:", (e as Error).message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Link purchases to the ShiftMap user id (the webhook uses it to find the user).
  useEffect(() => {
    if (!configured) return;
    (async () => {
      try {
        if (user) {
          const { customerInfo } = await Purchases.logIn(user.id);
          setInfo(customerInfo);
        } else if (!(await Purchases.isAnonymous())) {
          setInfo(await Purchases.logOut());
        }
      } catch {
        /* ignore */
      }
    })();
  }, [user?.id]);

  const { data: dbRow = null } = useQuery({
    queryKey: ["subscription", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("subscriptions")
        .select("plan,status,current_period_end,trial_ends_at,will_renew,store")
        .eq("user_id", user!.id)
        .maybeSingle();
      return (data as DbSub | null) ?? null;
    },
  });

  const plan = useMemo(() => {
    if (!user) return PLANS[0];
    const a = planFromDb(dbRow);
    const b = planFromCustomerInfo(info);
    return b.rank > a.rank ? b : a;
  }, [user, dbRow, info]);

  const syncServer = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    try {
      await fetch(`${functionsUrl}/sync-subscription`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "" },
      });
    } catch {
      /* the webhook will catch up */
    }
    await qc.invalidateQueries({ queryKey: ["subscription"] });
  }, [qc]);

  const refresh = useCallback(async () => {
    if (configured) {
      try {
        setInfo(await Purchases.getCustomerInfo());
      } catch {
        /* ignore */
      }
    }
    await qc.invalidateQueries({ queryKey: ["subscription"] });
  }, [qc]);

  const openPaywall = useCallback((feature?: PremiumFeature) => {
    router.push({ pathname: "/paywall", params: feature ? { feature } : {} });
  }, []);

  const value: SubscriptionValue = {
    plan,
    planName: plan.name,
    dbRow,
    storeAvailable: configured,
    isPremium: plan.rank > 0,
    unlocks: (f) => planUnlocks(plan.name, f),
    refresh,
    syncServer,
    requireAuth: (action, fn) => {
      if (user) {
        fn?.();
        return true;
      }
      setLoginPrompt({ action });
      return false;
    },
    requirePremium: (feature, fn) => {
      if (!user) {
        setLoginPrompt({ action: "feature" });
        return false;
      }
      if (planUnlocks(plan.name, feature)) {
        fn?.();
        return true;
      }
      openPaywall(feature);
      return false;
    },
    openPaywall,
    manageSubscription: () => {
      const url = Platform.OS === "ios"
        ? "https://apps.apple.com/account/subscriptions"
        : "https://play.google.com/store/account/subscriptions";
      void Linking.openURL(url);
    },
    loginPrompt,
    dismissLogin: () => setLoginPrompt(null),
  };

  // Close a pending login prompt when navigating away.
  useEffect(() => setLoginPrompt(null), [pathname]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSubscription() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSubscription must be used inside SubscriptionProvider");
  return c;
}
