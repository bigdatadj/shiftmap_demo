// MY (S-06). Seeker: white header → blue greeting area with 3 action cards (맞춤공고 / 내프로필 / 받은 연락,
// never application / interview / hire counts) → 지원 현황 (real applications, seeker-visible statuses only)
// → 내 정보 및 설정. Employer: business, plan, settings. Everyone: language, legal, sign out,
// in-app account deletion (Apple 5.1.1(v)). Rows only link to screens that exist today.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { router, type Href } from "expo-router";
import {
  ArrowRight, Bookmark, Building2, ChevronRight, CreditCard, FileText, Globe, Languages, LogIn, LogOut, MessageSquareText, Search, ShieldCheck, SlidersHorizontal,
  Trash2, UserRound, type LucideIcon,
} from "lucide-react-native";
import { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AppHeader } from "@/components/AppHeader";
import { Text } from "@/components/Text";
import { useToast } from "@/components/toast";
import { Badge, P, Segmented } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { fetchMyApplications, logAuthEvent } from "@/lib/jobs-api";
import { PRIVACY_URL, TERMS_URL } from "@/lib/legal";
import { seekerStatus } from "@/lib/seeker-status";
import { useSubscription } from "@/lib/subscription";
import { functionsUrl, supabase, supabaseConfigured } from "@/lib/supabase";
import { colors, radius, shadow } from "@/lib/theme";

export default function Account() {
  const { t, lang, setLang } = useT();
  const { user, isEmployer, isAdmin, isSeeker, signOut } = useAuth();
  const { planName, isPremium, openPaywall } = useSubscription();
  const toast = useToast();
  const qc = useQueryClient();
  const [deleting, setDeleting] = useState(false);
  const name = user
    ? ((user.user_metadata?.full_name as string | undefined) || (user.user_metadata?.name as string | undefined) || user.email?.split("@")[0] || "")
    : "";
  const apps = useQuery({
    queryKey: ["my-applications", user?.id],
    enabled: supabaseConfigured && !!user && isSeeker,
    queryFn: () => fetchMyApplications(user!.id),
  });

  const doSignOut = async () => {
    void logAuthEvent("auth.sign_out", (user?.app_metadata?.provider as string) ?? "unknown");
    await signOut();
    qc.clear();
  };

  const confirmDelete = () => {
    Alert.alert(t("deleteConfirmTitle"), t("deleteConfirmBody"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("deleteConfirmAction"),
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          try {
            const { data } = await supabase.auth.getSession();
            const res = await fetch(`${functionsUrl}/delete-account`, {
              method: "POST",
              headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}`, apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "" },
            });
            if (!res.ok) throw new Error(await res.text());
            await signOut();
            qc.clear();
            toast(t("accountDeleted"), "success");
          } catch {
            toast(t("somethingWrong"), "error");
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  };

  const seekerLayout = !isEmployer; // guests see the seeker layout too
  const recentApps = (apps.data ?? []).slice(0, 2);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader title={t("tabAccount")} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Blue greeting area */}
        <View style={styles.hero}>
          {user ? (
            <>
              <Text style={styles.heroTitle} numberOfLines={1}>{name ? t("myGreeting", { name }) : t("myGreetingDefault")}</Text>
              <Text style={styles.heroSub}>{t("mySub")}</Text>
              <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
                <HeroChip label={isEmployer ? t("roleEmployer") : isSeeker ? t("roleSeeker") : "—"} />
                <HeroChip label={planName} />
                {isAdmin && <HeroChip label="Admin" />}
              </View>
            </>
          ) : (
            <>
              <Text style={styles.heroTitle}>{t("myHelloGuest")}</Text>
              <Pressable onPress={() => router.push("/auth")} accessibilityRole="button" style={styles.heroSignIn}>
                <LogIn size={16} color={colors.brandStrong} />
                <Text style={styles.heroSignInText}>{`${t("signIn")} / ${t("signUp")}`}</Text>
              </Pressable>
            </>
          )}

          {/* 3 action cards — no counts */}
          {seekerLayout && (
            <View style={styles.cardRow}>
              <ActionCard icon={Search} label={t("myCardCustom")} href={{ pathname: "/jobs", params: { tab: "custom" } }} />
              <ActionCard icon={UserRound} label={t("myCardProfile")} href="/profile" />
              <ActionCard icon={MessageSquareText} label={t("myCardContacts")} href="/messages" />
            </View>
          )}
        </View>

        <View style={{ paddingHorizontal: 20, paddingTop: 24, gap: 28 }}>
          {/* 지원 현황 — real applications, seeker-visible status only */}
          {user && isSeeker && (
            <View style={{ gap: 12 }}>
              <SectionHead title={t("applicationStatus")} onSeeAll={() => router.push("/applications")} />
              {recentApps.length === 0 ? (
                <View style={styles.rowCard}><Text style={styles.muted}>{apps.isLoading ? t("loading") : t("myAppsEmpty")}</Text></View>
              ) : (
                recentApps.map((a) => {
                  const s = seekerStatus(a.status);
                  return (
                    <Pressable key={a.id} onPress={() => router.push(`/job/${a.job_id}`)} accessibilityRole="button" style={({ pressed }) => [styles.appCard, pressed && { opacity: 0.9 }]}>
                      <View style={{ flex: 1, gap: 6 }}>
                        <Text style={styles.appTitle} numberOfLines={1}>{a.jobs?.title ?? "—"}</Text>
                        <Text style={styles.muted} numberOfLines={1}>{a.jobs?.business ?? ""}</Text>
                      </View>
                      {s && <Badge tone={s === "hired" ? "success" : "brand"} label={t(s === "hired" ? "statusHired" : "statusApplied")} />}
                    </Pressable>
                  );
                })
              )}
            </View>
          )}

          {/* 내 정보 및 설정 */}
          <View style={{ gap: 10 }}>
            <SectionHead title={t("mySettings")} />
            {user && isSeeker && (
              <>
                <SettingRow icon={FileText} label={t("myResume")} onPress={() => router.push("/resume")} />
                <SettingRow icon={SlidersHorizontal} label={t("prefsTitle")} onPress={() => router.push("/preferences")} />
                <SettingRow icon={UserRound} label={t("myProfile")} onPress={() => router.push("/profile")} />
                <SettingRow icon={Bookmark} label={t("savedJobs")} onPress={() => router.push("/saved")} />
                <SettingRow icon={Globe} label={t("visaExtensionJobs")} onPress={() => router.push("/visa-extension")} />
              </>
            )}
            {user && isEmployer && <SettingRow icon={Building2} label={t("businessProfile")} onPress={() => router.push("/employer/business")} />}
            {user && (
              <SettingRow
                icon={CreditCard}
                label={t("planAndBilling")}
                onPress={() => openPaywall()}
                right={isPremium ? <Badge tone="brand" label={planName} /> : undefined}
              />
            )}
            {isAdmin && <SettingRow icon={ShieldCheck} label={t("admin")} onPress={() => router.push("/admin")} />}

            <View style={[styles.rowCard, { gap: 12 }]}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Languages size={20} color={colors.foreground} strokeWidth={1.8} />
                <Text style={styles.rowLabel}>{t("language")}</Text>
              </View>
              <Segmented value={lang} onChange={setLang} options={[{ value: "ko", label: "한국어" }, { value: "en", label: "English" }]} />
            </View>

            <SettingRow icon={FileText} label={t("terms")} onPress={() => void Linking.openURL(TERMS_URL)} />
            {!!PRIVACY_URL && <SettingRow icon={ShieldCheck} label={t("privacy")} onPress={() => void Linking.openURL(PRIVACY_URL)} />}
            {user && <SettingRow icon={LogOut} label={t("signOut")} onPress={doSignOut} chevron={false} />}
            {user && (
              <SettingRow icon={Trash2} label={deleting ? t("pleaseWait") : t("deleteAccount")} onPress={deleting ? undefined : confirmDelete} destructive chevron={false} />
            )}
          </View>

          <P small muted style={{ textAlign: "center" }}>{t("version", { v: Constants.expoConfig?.version ?? "1.0.0" })}</P>
        </View>
      </ScrollView>
    </View>
  );
}

function SectionHead({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  const { t } = useT();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
      {onSeeAll && (
        <Pressable onPress={onSeeAll} accessibilityRole="button" hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
          <Text style={styles.seeAll}>{t("viewAll")}</Text>
          <ArrowRight size={14} color={colors.mutedForeground} />
        </Pressable>
      )}
    </View>
  );
}

function HeroChip({ label }: { label: string }) {
  return (
    <View style={styles.heroChip}>
      <Text style={styles.heroChipText}>{label}</Text>
    </View>
  );
}

function ActionCard({ icon: Icon, label, href }: { icon: LucideIcon; label: string; href: Href }) {
  return (
    <Pressable onPress={() => router.push(href)} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.actionCard, pressed && { opacity: 0.8 }]}>
      <Icon size={24} color="#fff" strokeWidth={1.9} />
      <Text style={styles.actionLabel} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

function SettingRow({ icon: Icon, label, onPress, right, destructive, chevron = true }: {
  icon: LucideIcon; label: string; onPress?: () => void; right?: React.ReactNode; destructive?: boolean; chevron?: boolean;
}) {
  const fg = destructive ? colors.destructive : colors.foreground;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.rowCard, styles.row, pressed && { backgroundColor: colors.muted }]}>
      <Icon size={20} color={fg} strokeWidth={1.8} />
      <Text style={[styles.rowLabel, { color: fg }]}>{label}</Text>
      {right}
      {chevron && <ChevronRight size={18} color={colors.subtle} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.brand, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 26, gap: 6 },
  heroTitle: { fontSize: 23, fontWeight: "800", color: "#fff", letterSpacing: -0.6 },
  heroSub: { fontSize: 14, color: "rgba(255,255,255,0.9)" },
  heroSignIn: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#fff", borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 10, marginTop: 8 },
  heroSignInText: { fontSize: 14, fontWeight: "700", color: colors.brandStrong },
  heroChip: { backgroundColor: "rgba(255,255,255,0.2)", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  heroChipText: { fontSize: 12.5, fontWeight: "600", color: "#fff" },
  cardRow: { flexDirection: "row", gap: 10, marginTop: 18 },
  actionCard: { flex: 1, alignItems: "center", gap: 8, paddingVertical: 18, paddingHorizontal: 6, backgroundColor: "rgba(255,255,255,0.16)", borderRadius: radius.xl, borderWidth: 1, borderColor: "rgba(255,255,255,0.22)" },
  actionLabel: { fontSize: 14, fontWeight: "700", color: "#fff", textAlign: "center" },
  sectionTitle: { fontSize: 19, fontWeight: "800", color: colors.foreground, letterSpacing: -0.6 },
  seeAll: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground },
  appCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border, padding: 20, ...shadow.card },
  appTitle: { fontSize: 17, fontWeight: "800", color: colors.foreground, letterSpacing: -0.4 },
  rowCard: { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: 18 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowLabel: { flex: 1, fontSize: 15.5, fontWeight: "700", color: colors.foreground },
  muted: { fontSize: 14, color: colors.mutedForeground },
});
