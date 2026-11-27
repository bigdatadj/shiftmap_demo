// "My" tab: profile links, plan, language, legal links, sign out, account deletion (Apple requires in-app deletion).
import { useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { router } from "expo-router";
import {
  Bookmark, Building2, CalendarClock, ChevronRight, CreditCard, FileText, Globe, Languages, LogIn, LogOut, ShieldCheck, Trash2, UserRound, Users,
} from "lucide-react-native";
import { useState } from "react";
import { Alert, Linking, ScrollView, Text, View } from "react-native";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Divider, ListItem, P, Segmented } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { logAuthEvent } from "@/lib/jobs-api";
import { useSubscription } from "@/lib/subscription";
import { functionsUrl, supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";

const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? "";

export default function Account() {
  const { t, lang, setLang } = useT();
  const { user, isEmployer, isAdmin, isSeeker, signOut } = useAuth();
  const { planName, isPremium, openPaywall } = useSubscription();
  const toast = useToast();
  const qc = useQueryClient();
  const [deleting, setDeleting] = useState(false);
  const chevron = <ChevronRight size={18} color={colors.mutedForeground} />;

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

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <Card style={{ gap: 6 }}>
        {user ? (
          <>
            <P small muted>{t("signedInAs")}</P>
            <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground }} numberOfLines={1}>{user.email ?? (user.user_metadata?.full_name as string) ?? user.id}</Text>
            <View style={{ flexDirection: "row", gap: 6, marginTop: 4 }}>
              <Badge tone="accent" label={isEmployer ? t("roleEmployer") : isSeeker ? t("roleSeeker") : "—"} />
              <Badge tone={isPremium ? "brand" : "muted"} label={planName} />
              {isAdmin && <Badge tone="warning" icon={ShieldCheck} label="Admin" />}
            </View>
          </>
        ) : (
          <>
            <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground }}>{t("guest")}</Text>
            <P small muted>{t("guestSub")}</P>
            <Button title={`${t("signIn")} / ${t("signUp")}`} icon={LogIn} onPress={() => router.push("/auth")} style={{ marginTop: 8 }} />
          </>
        )}
      </Card>

      {user && (
        <Card style={{ padding: 0, overflow: "hidden" }}>
          {isSeeker && <ListItem icon={UserRound} title={t("myProfile")} onPress={() => router.push("/profile")} right={chevron} />}
          {isEmployer && <ListItem icon={Building2} title={t("businessProfile")} onPress={() => router.push("/employer/business")} right={chevron} />}
          {isEmployer && <ListItem icon={Users} title={t("staff")} onPress={() => router.push("/employer/staff")} right={chevron} />}
          {isSeeker && <ListItem icon={Bookmark} title={t("savedJobs")} onPress={() => router.push("/saved")} right={chevron} />}
          {isSeeker && <ListItem icon={CalendarClock} title={t("mySchedule")} onPress={() => router.push("/my-schedule")} right={chevron} />}
          {isSeeker && <ListItem icon={CalendarClock} title={t("myAvailability")} onPress={() => router.push("/my-availability")} right={chevron} />}
          <Divider />
          <ListItem icon={CreditCard} title={t("planAndBilling")} subtitle={t("currentPlan", { plan: planName })} onPress={() => openPaywall()} right={chevron} />
          {isAdmin && <ListItem icon={ShieldCheck} title={t("admin")} onPress={() => router.push("/admin")} right={chevron} />}
        </Card>
      )}

      <Card style={{ padding: 0, overflow: "hidden" }}>
        <ListItem icon={Globe} title={t("visaExtensionJobs")} onPress={() => router.push("/visa-extension")} right={chevron} />
        <Divider />
        <View style={{ padding: 16, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Languages size={19} color={colors.foreground} />
            <Text style={{ fontSize: 15, fontWeight: "500", color: colors.foreground }}>{t("language")}</Text>
          </View>
          <Segmented value={lang} onChange={setLang} options={[{ value: "ko", label: "한국어" }, { value: "en", label: "English" }]} />
        </View>
      </Card>

      <Card style={{ padding: 0, overflow: "hidden" }}>
        <ListItem icon={FileText} title={t("terms")} onPress={() => Linking.openURL(TERMS_URL)} right={chevron} />
        {!!PRIVACY_URL && <ListItem icon={ShieldCheck} title={t("privacy")} onPress={() => Linking.openURL(PRIVACY_URL)} right={chevron} />}
        {user && (
          <>
            <Divider />
            <ListItem icon={LogOut} title={t("signOut")} onPress={doSignOut} />
            <ListItem icon={Trash2} title={deleting ? t("pleaseWait") : t("deleteAccount")} destructive onPress={deleting ? undefined : confirmDelete} />
          </>
        )}
      </Card>

      <P small muted style={{ textAlign: "center" }}>{t("version", { v: Constants.expoConfig?.version ?? "1.0.0" })}</P>
    </ScrollView>
  );
}
