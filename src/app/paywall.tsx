// Plans & in-app purchase (replaces the web app's /pricing + /checkout). Prices come from the store.
import { useQuery } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Check, Sparkles } from "lucide-react-native";
import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { Text } from "@/components/Text";
import Purchases, { PURCHASES_ERROR_CODE, type PurchasesError, type PurchasesPackage } from "react-native-purchases";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, H1, H2, Notice, P, Row, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { PLANS, type PlanDef, type PremiumFeature } from "@/lib/domain";
import { useT, type TKey } from "@/lib/i18n";
import { useSubscription } from "@/lib/subscription";
import { colors, radius } from "@/lib/theme";

const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? "";

const DESC: Record<string, TKey> = { free: "planFree", starter: "planStarter", growth: "planGrowth", business: "planBusiness", plus: "planPlus" };
const FEATURES: Record<string, TKey[]> = {
  free: ["fFree1", "fFree2", "fFree3"],
  starter: ["fStarter1", "fStarter2", "fStarter3", "fStarter4"],
  growth: ["fGrowth1", "fGrowth2", "fGrowth3", "fGrowth4", "fGrowth5"],
  business: ["fBusiness1", "fBusiness2", "fBusiness3", "fBusiness4", "fBusiness5"],
  plus: ["fPlus1", "fPlus2", "fPlus3", "fPlus4"],
};

function findPackage(all: PurchasesPackage[], plan: PlanDef) {
  if (!plan.productId) return undefined;
  return all.find((p) => p.product.identifier === plan.productId || p.product.identifier.startsWith(`${plan.productId}:`) || p.identifier === plan.id);
}

export default function Paywall() {
  const { t, feature: featureText } = useT();
  const { feature } = useLocalSearchParams<{ feature?: PremiumFeature }>();
  const { user, isEmployer, isSeeker } = useAuth();
  const { plan: current, storeAvailable, refresh, syncServer, manageSubscription, requireAuth } = useSubscription();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  const audience: "employer" | "seeker" = isSeeker || (feature && ["resumeFeedback", "profileBoost", "profileInsights", "priorityAlerts", "interviewPrep"].includes(feature)) ? "seeker" : "employer";
  const plans = PLANS.filter((p) => p.audience === audience);

  const { data: packages = [], isLoading, isError } = useQuery({
    queryKey: ["offerings"],
    enabled: storeAvailable,
    queryFn: async () => {
      const o = await Purchases.getOfferings();
      const seen = new Map<string, PurchasesPackage>();
      for (const off of [o.current, ...Object.values(o.all)]) for (const p of off?.availablePackages ?? []) seen.set(p.identifier + p.product.identifier, p);
      return [...seen.values()];
    },
  });

  const canBuy = (p: PlanDef) => (p.audience === "employer" ? isEmployer : isSeeker);

  const buy = (p: PlanDef) => requireAuth("feature", async () => {
    if (!canBuy(p)) { toast(p.audience === "employer" ? t("employerOnlyPlans") : t("seekerOnlyPlans"), "error"); return; }
    const pkg = findPackage(packages, p);
    if (!pkg) { toast(t("storeUnavailable"), "error"); return; }
    setBusy(p.id);
    try {
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      if (p.entitlement && customerInfo.entitlements.active[p.entitlement]) {
        await syncServer();
        await refresh();
        toast(t("purchaseDone", { plan: p.name }), "success");
        if (router.canGoBack()) router.back();
      }
    } catch (e) {
      const err = e as PurchasesError & { userCancelled?: boolean };
      if (!err.userCancelled && err.code !== PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) toast(t("purchaseFailed"), "error");
    } finally {
      setBusy(null);
    }
  });

  const restore = async () => {
    setBusy("restore");
    try {
      const info = await Purchases.restorePurchases();
      await syncServer();
      await refresh();
      toast(Object.keys(info.entitlements.active).length ? t("restored") : t("nothingToRestore"), "success");
    } catch {
      toast(t("somethingWrong"), "error");
    } finally {
      setBusy(null);
    }
  };

  const f = feature ? featureText(feature) : null;

  return (
    <Screen>
      <Stack.Screen options={{ title: t("planAndBilling") }} />
      {f ? (
        <Card style={{ gap: 6, borderColor: colors.brand, backgroundColor: colors.accent }}>
          <Sparkles size={20} color={colors.brand} />
          <H2>{f.title}</H2>
          <P muted>{f.body}</P>
        </Card>
      ) : (
        <View style={{ gap: 6 }}>
          <H1>{audience === "seeker" ? t("seekerPlansTitle") : t("plansTitle")}</H1>
          <P muted>{t("plansSub")}</P>
        </View>
      )}

      {!storeAvailable && <Notice tone="warning">{t("storeUnavailable")}</Notice>}
      {storeAvailable && isError && <Notice tone="warning">{t("storeUnavailable")}</Notice>}

      {plans.map((p) => {
        const pkg = findPackage(packages, p);
        const popular = p.id === "growth" || p.id === "plus";
        const isCurrent = current.id === p.id || (p.id === "free" && current.rank === 0);
        const price = p.id === "free" ? "$0" : pkg?.product.priceString ?? (isLoading ? "…" : `A$${p.referencePriceAud}`);
        const intro = pkg?.product.introPrice;
        return (
          <View key={p.id} style={{ borderRadius: radius.xxl, borderWidth: popular ? 1.5 : 1, borderColor: popular ? colors.brand : colors.border, backgroundColor: popular ? colors.accent : colors.card, padding: 18, gap: 10 }}>
            <Row style={{ justifyContent: "space-between" }}>
              <View>
                <Text style={{ fontSize: 18, fontWeight: "700", color: colors.foreground }}>{p.name}</Text>
                <P small muted>{t(DESC[p.id])}</P>
              </View>
              {isCurrent ? <Badge tone="success" label={t("currentBadge")} /> : popular ? <Badge tone="brand" label={t("mostPopular")} /> : null}
            </Row>
            <Text style={{ fontSize: 30, fontWeight: "800", color: colors.foreground }}>
              {price}
              <Text style={{ fontSize: 14, fontWeight: "500", color: colors.mutedForeground }}>{p.id === "free" ? "" : t("perMonth")}</Text>
            </Text>
            {p.id === "free" && <P small muted>{t("freeForever")}</P>}
            {FEATURES[p.id].map((k) => (
              <Row key={k} gap={8}><Check size={15} color={colors.brand} /><P style={{ flex: 1 }}>{t(k)}</P></Row>
            ))}
            {p.id !== "free" && !isCurrent && (
              <Button
                size="lg"
                variant={popular ? "primary" : "soft"}
                loading={busy === p.id}
                disabled={!!busy || (storeAvailable && !pkg && !isLoading)}
                title={intro ? t("startTrial") : t("subscribe")}
                onPress={() => buy(p)}
              />
            )}
          </View>
        );
      })}

      {f && <P small muted>{t("unlockWith", { plan: audience === "seeker" ? "Plus" : "Growth" })}</P>}

      <Card style={{ gap: 10 }}>
        <P small muted>{t("subscriptionTerms")}</P>
        <Row gap={16} wrap>
          <Pressable onPress={() => Linking.openURL(TERMS_URL)}><Text style={{ color: colors.brand, fontWeight: "600" }}>{t("terms")}</Text></Pressable>
          {!!PRIVACY_URL && <Pressable onPress={() => Linking.openURL(PRIVACY_URL)}><Text style={{ color: colors.brand, fontWeight: "600" }}>{t("privacy")}</Text></Pressable>}
        </Row>
        {user && storeAvailable && <Button variant="outline" loading={busy === "restore"} title={t("restore")} onPress={restore} />}
        {current.rank > 0 && <Button variant="ghost" title={t("manageSubscription")} onPress={manageSubscription} />}
      </Card>
    </Screen>
  );
}
