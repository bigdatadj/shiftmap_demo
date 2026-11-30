import { router } from "expo-router";
import { Briefcase, LogIn, Search, Sparkles, UserRound } from "lucide-react-native";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { CATEGORY_CHIPS, type ChipKey } from "@/lib/domain";
import { useT, type TKey } from "@/lib/i18n";
import { useSubscription } from "@/lib/subscription";
import { colors, radius } from "@/lib/theme";
import type { Employee } from "@/lib/workforce/types";
import { Button, Card, Chip, H2, P } from "./ui";

export function CategoryChips({ value, onChange }: { value: ChipKey; onChange: (c: ChipKey) => void }) {
  const { chip } = useT();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 4 }}>
      {CATEGORY_CHIPS.map((c) => (
        <Chip key={c.key} icon={c.icon} label={chip(c.key)} active={value === c.key} onPress={() => onChange(c.key)} />
      ))}
    </ScrollView>
  );
}

export type AccountType = "seeker" | "employer";

export function RoleSelection({ value, onChange }: { value: AccountType | null; onChange: (r: AccountType) => void }) {
  const { t } = useT();
  const opts: { v: AccountType; title: string; desc: string; icon: typeof Search }[] = [
    { v: "seeker", title: t("roleSeeker"), desc: t("roleSeekerDesc"), icon: Search },
    { v: "employer", title: t("roleEmployer"), desc: t("roleEmployerDesc"), icon: Briefcase },
  ];
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      {opts.map((o) => {
        const active = value === o.v;
        return (
          <Pressable key={o.v} onPress={() => onChange(o.v)} style={[styles.role, active && styles.roleActive]} accessibilityRole="radio" accessibilityState={{ selected: active }}>
            <o.icon size={20} color={active ? colors.brand : colors.mutedForeground} />
            <Text style={[styles.roleTitle, active && { color: colors.brand }]}>{o.title}</Text>
            <Text style={styles.roleDesc}>{o.desc}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** "Create a free account to …" prompt shown by requireAuth(). */
export function LoginPromptModal() {
  const { t } = useT();
  const { loginPrompt, dismissLogin } = useSubscription();
  const actionKey: Record<string, TKey> = { apply: "actionApply", save: "actionSave", post: "actionPost", feature: "actionFeature" };
  const action = loginPrompt ? t(actionKey[loginPrompt.action] ?? "actionFeature") : "";
  const go = (mode: "signup" | "signin") => {
    dismissLogin();
    router.push({ pathname: "/auth", params: { mode } });
  };
  return (
    <Modal visible={!!loginPrompt} transparent animationType="fade" onRequestClose={dismissLogin}>
      <Pressable style={styles.backdrop} onPress={dismissLogin}>
        <Pressable style={styles.dialog} onPress={() => {}}>
          <View style={styles.dialogIcon}><UserRound size={20} color={colors.brand} /></View>
          <H2>{t("signInToContinue", { action })}</H2>
          <P muted>{t("signInToContinueSub")}</P>
          <View style={{ gap: 8, marginTop: 6 }}>
            <Button title={t("signUpFree")} onPress={() => go("signup")} />
            <Button variant="outline" title={t("haveAccount")} onPress={() => go("signin")} />
            <Button variant="ghost" title={t("keepBrowsing")} onPress={dismissLogin} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function SignInCard({ title }: { title: string }) {
  const { t } = useT();
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 20, backgroundColor: colors.background }}>
      <Card style={{ alignItems: "center", gap: 12, padding: 24 }}>
        <View style={styles.dialogIcon}><LogIn size={20} color={colors.brand} /></View>
        <H2 style={{ textAlign: "center" }}>{title}</H2>
        <Button full title={`${t("signIn")} / ${t("signUp")}`} onPress={() => router.push("/auth")} />
      </Card>
    </View>
  );
}

const TONES: Record<string, { bg: string; fg: string }> = {
  a: { bg: colors.accent, fg: colors.brand },
  b: { bg: colors.successSoft, fg: "#0b7a48" },
  c: { bg: colors.warningSoft, fg: colors.warningForeground },
  d: { bg: colors.destructiveSoft, fg: colors.destructive },
  e: { bg: colors.accent, fg: colors.accentForeground },
  f: { bg: colors.secondary, fg: colors.foreground },
};

export function StaffAvatar({ e, size = 32 }: { e: Pick<Employee, "name" | "color">; size?: number }) {
  const tone = TONES[e.color] ?? TONES.a;
  const initials = e.name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tone.bg, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: tone.fg, fontWeight: "700", fontSize: size * 0.38 }}>{initials}</Text>
    </View>
  );
}

/** Blurred-looking lock over a premium panel (web: PremiumLock). */
export function PremiumLock({ locked, label, onUnlock, children }: { locked: boolean; label: string; onUnlock: () => void; children: React.ReactNode }) {
  if (!locked) return <>{children}</>;
  return (
    <View>
      <View style={{ opacity: 0.25 }} pointerEvents="none">{children}</View>
      <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
        <Pressable onPress={onUnlock} style={styles.unlock}>
          <Sparkles size={15} color={colors.brand} />
          <Text style={{ fontWeight: "600", color: colors.foreground }}>{label}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  role: { flex: 1, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.xl, padding: 14, gap: 4, backgroundColor: colors.card },
  roleActive: { borderColor: colors.brand, backgroundColor: colors.accent },
  roleTitle: { fontSize: 15, fontWeight: "700", color: colors.foreground, marginTop: 4 },
  roleDesc: { fontSize: 12, color: colors.mutedForeground },
  backdrop: { flex: 1, backgroundColor: "rgba(8,20,49,0.4)", justifyContent: "center", padding: 24 },
  dialog: { backgroundColor: colors.card, borderRadius: 22, padding: 22, gap: 8 },
  dialogIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  unlock: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10 },
});
