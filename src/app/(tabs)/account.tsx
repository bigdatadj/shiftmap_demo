// MY tab. Seeker: blue greeting area + 3 cards (맞춤공고 / 내프로필 / 받은 연락) — no application,
// interview or hire counts on top. 지원 현황 is its own row below. Employer: business, plan, settings.
// Language, legal links, sign out and in-app account deletion (Apple 5.1.1(v)) for everyone.
// 근무표 links (my schedule / availability / staff) are hidden: out of the first-release scope.
import { useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { router, type Href } from "expo-router";
import {
  Bookmark, Building2, ChevronRight, CreditCard, FileText, FileUser, Globe, Languages, LogIn, LogOut, MessageCircle, ShieldCheck, Sparkles, Trash2, UserRound,
  type LucideIcon,
} from "lucide-react-native";
import { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { useToast } from "@/components/toast";
import { Badge, Card, Divider, ListItem, P, Segmented } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { logAuthEvent } from "@/lib/jobs-api";
import { PRIVACY_URL, TERMS_URL } from "@/lib/legal";
import { useSubscription } from "@/lib/subscription";
import { functionsUrl, supabase } from "@/lib/supabase";
import { colors, radius, shadow } from "@/lib/theme";

export default function Account() {
  const { t, lang, setLang } = useT();
  const { user, isEmployer, isAdmin, isSeeker, signOut } = useAuth();
  const { planName, isPremium, openPaywall } = useSubscription();
  const toast = useToast();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const [deleting, setDeleting] = useState(false);
  const chevron = <ChevronRight size={18} color={colors.subtle} />;
  const name = user
    ? ((user.user_metadata?.full_name as string | undefined) || (user.user_metadata?.name as string | undefined) || user.email?.split("@")[0] || "")
    : "";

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

  const showSeekerCards = !isEmployer; // guests see the seeker layout too
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Blue greeting / profile area */}
      <View style={[styles.hero, { paddingTop: insets.top + 16 }, showSeekerCards && { paddingBottom: 56 }]}>
        <Text style={styles.heroLabel} accessibilityRole="header">{t("tabAccount")}</Text>
        {user ? (
          <>
            <Text style={styles.heroTitle} numberOfLines={1}>{t("myHello", { name })}</Text>
            <View style={{ flexDirection: "row", gap: 6, marginTop: 8 }}>
              <HeroChip label={isEmployer ? t("roleEmployer") : isSeeker ? t("roleSeeker") : "—"} />
              <HeroChip label={planName} />
              {isAdmin && <HeroChip label="Admin" />}
            </View>
          </>
        ) : (
          <Pressable onPress={() => router.push("/auth")} accessibilityRole="button" style={styles.heroSignIn}>
            <Text style={styles.heroTitle}>{t("myHelloGuest")}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 }}>
              <LogIn size={16} color="#fff" />
              <Text style={styles.heroLink}>{`${t("signIn")} / ${t("signUp")}`}</Text>
            </View>
          </Pressable>
        )}
      </View>

      <View style={{ paddingHorizontal: 16, gap: 14, marginTop: showSeekerCards ? -40 : 16 }}>
        {/* 3 cards: 맞춤공고 / 내프로필 / 받은 연락 (no counts) */}
        {showSeekerCards && (
          <View style={styles.cardRow}>
            <ActionCard icon={Sparkles} label={t("myCardCustom")} href={{ pathname: "/jobs", params: { tab: "custom" } }} />
            <ActionCard icon={UserRound} label={t("myCardProfile")} href="/profile" />
            <ActionCard icon={MessageCircle} label={t("myCardContacts")} href="/messages" />
          </View>
        )}

        {user && isSeeker && (
          <Card style={styles.group}>
            <ListItem icon={FileText} title={t("applicationStatus")} onPress={() => router.push("/applications")} right={chevron} />
            <ListItem icon={FileUser} title={t("tabResume")} onPress={() => router.push("/resume")} right={chevron} />
            <ListItem icon={Bookmark} title={t("savedJobs")} onPress={() => router.push("/saved")} right={chevron} />
            <ListItem icon={Globe} title={t("visaExtensionJobs")} onPress={() => router.push("/visa-extension")} right={chevron} />
          </Card>
        )}

        {user && isEmployer && (
          <Card style={styles.group}>
            <ListItem icon={Building2} title={t("businessProfile")} onPress={() => router.push("/employer/business")} right={chevron} />
          </Card>
        )}

        {user && (
          <Card style={styles.group}>
            <ListItem icon={CreditCard} title={t("planAndBilling")} subtitle={t("currentPlan", { plan: planName })} onPress={() => openPaywall()} right={isPremium ? <Badge tone="brand" label={planName} /> : chevron} />
            {isAdmin && <ListItem icon={ShieldCheck} title={t("admin")} onPress={() => router.push("/admin")} right={chevron} />}
          </Card>
        )}

        <Card style={[styles.group, { paddingBottom: 6 }]}>
          <View style={{ padding: 16, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Languages size={19} color={colors.foreground} />
              <Text style={{ fontSize: 15, fontWeight: "500", color: colors.foreground }}>{t("language")}</Text>
            </View>
            <Segmented value={lang} onChange={setLang} options={[{ value: "ko", label: "한국어" }, { value: "en", label: "English" }]} />
          </View>
        </Card>

        <Card style={styles.group}>
          <ListItem icon={FileText} title={t("terms")} onPress={() => void Linking.openURL(TERMS_URL)} right={chevron} />
          {!!PRIVACY_URL && <ListItem icon={ShieldCheck} title={t("privacy")} onPress={() => void Linking.openURL(PRIVACY_URL)} right={chevron} />}
          {user && (
            <>
              <Divider />
              <ListItem icon={LogOut} title={t("signOut")} onPress={doSignOut} />
              <ListItem icon={Trash2} title={deleting ? t("pleaseWait") : t("deleteAccount")} destructive onPress={deleting ? undefined : confirmDelete} />
            </>
          )}
        </Card>

        <P small muted style={{ textAlign: "center" }}>{t("version", { v: Constants.expoConfig?.version ?? "1.0.0" })}</P>
      </View>
    </ScrollView>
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
    <Pressable onPress={() => router.push(href)} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.actionCard, pressed && { opacity: 0.85 }]}>
      <View style={styles.actionIcon}><Icon size={22} color={colors.brand} strokeWidth={1.9} /></View>
      <Text style={styles.actionLabel} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.brand, paddingHorizontal: 20, paddingBottom: 24, gap: 4 },
  heroLabel: { fontSize: 15, fontWeight: "700", color: "#fff", opacity: 0.9, marginBottom: 10 },
  heroTitle: { fontSize: 22, fontWeight: "800", color: "#fff", letterSpacing: -0.4 },
  heroSignIn: { paddingVertical: 2 },
  heroLink: { fontSize: 15, fontWeight: "600", color: "#fff" },
  heroChip: { backgroundColor: "rgba(255,255,255,0.2)", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  heroChipText: { fontSize: 12.5, fontWeight: "600", color: "#fff" },
  cardRow: { flexDirection: "row", gap: 10 },
  actionCard: { flex: 1, alignItems: "center", gap: 8, paddingVertical: 18, paddingHorizontal: 6, backgroundColor: colors.card, borderRadius: radius.xl, ...shadow.card },
  actionIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  actionLabel: { fontSize: 14, fontWeight: "700", color: colors.foreground, textAlign: "center" },
  group: { padding: 0, overflow: "hidden" },
});
