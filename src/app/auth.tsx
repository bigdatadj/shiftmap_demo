// Sign in / sign up (web: src/routes/auth.tsx) — Kakao, Apple, Google, email.
import * as AppleAuthentication from "expo-apple-authentication";
import { makeRedirectUri } from "expo-auth-session";
import { router, useLocalSearchParams } from "expo-router";
import { Mail, MapPin, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { RoleSelection, type AccountType } from "@/components/common";
import { Button, Field, H1, Input, Notice, P, Segmented } from "@/components/ui";
import { useAuth, type Role } from "@/lib/auth";
import { useT, type TKey } from "@/lib/i18n";
import { logAuthEvent } from "@/lib/jobs-api";
import { AuthCancelledError, appleAvailable, authRedirectUrl, signInWithProvider, type SocialProvider } from "@/lib/oauth";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";

type Mode = "signin" | "signup";
type Method = "choose" | "email" | "role";

function describeAuthError(err: unknown): { key?: TKey; raw?: string } {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const code = (err as { code?: string } | null)?.code ?? "";
  const m = `${code} ${raw}`.toLowerCase();
  if (err instanceof AuthCancelledError) return { key: "errCancelled" };
  if (m.includes("invalid_credentials") || m.includes("invalid login credentials")) return { key: "errInvalidCreds" };
  if (m.includes("email_not_confirmed") || m.includes("email not confirmed")) return { key: "errEmailNotConfirmed" };
  if (m.includes("user_already_exists") || m.includes("already registered")) return { key: "errAlreadyExists" };
  if (m.includes("weak_password") || m.includes("password should")) return { key: "errWeakPassword" };
  if (m.includes("rate") && m.includes("limit")) return { key: "errRateLimit" };
  if (m.includes("provider") && (m.includes("not enabled") || m.includes("unsupported"))) return { key: "errProviderOff" };
  if (m.includes("failed to fetch") || m.includes("network")) return { key: "errNetwork" };
  return raw ? { raw } : { key: "somethingWrong" };
}

export default function AuthScreen() {
  const { t } = useT();
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const { user, roles, loading, refreshRoles, signOut } = useAuth();
  const [mode, setMode] = useState<Mode>(params.mode === "signup" ? "signup" : "signin");
  const [method, setMethod] = useState<Method>("choose");
  const [role, setRole] = useState<AccountType | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [hasApple, setHasApple] = useState(false);
  const lastMethod = useRef<string>("unknown");
  const handled = useRef(false);

  useEffect(() => { void appleAvailable().then(setHasApple); }, []);

  const showError = (e: unknown) => {
    const d = describeAuthError(e);
    if (d.key === "errCancelled") { setError(null); return; }
    setError(d.key ? t(d.key) : d.raw ?? t("somethingWrong"));
  };

  const close = (rs: Role[]) => {
    if (handled.current) return;
    handled.current = true;
    if (router.canGoBack()) router.back();
    else router.replace(rs.includes("employer") ? "/dashboard" : "/");
  };

  // Once signed in: existing accounts leave; accounts without a type must pick one.
  useEffect(() => {
    if (!user || loading) return;
    if (roles.length > 0) { close(roles); return; }
    const pendingRole = role ?? (user.user_metadata?.account_type as AccountType | undefined);
    if (pendingRole === "seeker" || pendingRole === "employer") setRole(pendingRole);
    setMethod("role");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, roles.length, loading]);

  const switchMode = (m: Mode) => { setMode(m); setMethod("choose"); setError(null); setNotice(null); };
  const needRole = () => {
    if (mode === "signup" && !role) { setError(t("chooseRoleFirst")); return true; }
    return false;
  };

  const social = async (p: SocialProvider) => {
    if (needRole()) return;
    setError(null); setNotice(null); setPending(p);
    try {
      await signInWithProvider(p);
      lastMethod.current = p;
      void logAuthEvent("auth.sign_in", p);
      await refreshRoles();
    } catch (e) {
      showError(e);
    } finally {
      setPending(null);
    }
  };

  const submitEmail = async () => {
    if (needRole()) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { emailRedirectTo: authRedirectUrl, data: { full_name: name, account_type: role } },
        });
        if (err) throw err;
        if (data.user && (data.user.identities?.length ?? 0) === 0) { setError(t("errAlreadyExists")); return; }
        if (!data.session) setNotice(t("checkInbox"));
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err;
        lastMethod.current = "email";
        void logAuthEvent("auth.sign_in", "email");
      }
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    setError(null); setNotice(null);
    if (!email) { setError(t("typeEmailFirst")); return; }
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: makeRedirectUri({ scheme: "shiftmap", path: "reset-password" }),
    });
    setBusy(false);
    if (err) showError(err); else setNotice(t("resetSent"));
  };

  const claimRole = async () => {
    if (!user || !role) return;
    setBusy(true); setError(null);
    try {
      const { error: insErr } = await supabase.from("user_roles").insert({ user_id: user.id, role });
      if (insErr) {
        const existing = await refreshRoles();
        if (existing.length === 0) throw insErr;
        close(existing);
        return;
      }
      void logAuthEvent("auth.sign_up", (user.app_metadata?.provider as string) ?? lastMethod.current);
      handled.current = true;
      await refreshRoles();
      router.replace(role === "employer" ? "/employer/business" : "/profile");
    } catch {
      setError(t("saveRoleFailed"));
    } finally {
      setBusy(false);
    }
  };

  const cancelSetup = async () => {
    await signOut();
    setMethod("choose"); setRole(null);
    setNotice(t("signedOutNoAccount"));
  };

  const title = method === "role" ? t("finishSetup") : mode === "signin" ? t("welcomeBack") : t("createAccount");
  const subtitle = method === "role" ? t("finishSetupSub") : mode === "signin" ? t("signInSub") : t("signUpSub");
  const socialDisabled = busy || !!pending || (mode === "signup" && !role);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}>
          <View style={styles.top}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={styles.logo}><MapPin size={18} color="#fff" /></View>
              <Text style={{ fontSize: 17, fontWeight: "800", color: colors.foreground }}>ShiftMap AU</Text>
            </View>
            {method !== "role" && (
              <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} hitSlop={10}><X size={22} color={colors.foreground} /></Pressable>
            )}
          </View>

          {method !== "role" && (
            <Segmented value={mode} onChange={switchMode} options={[{ value: "signin", label: t("signIn") }, { value: "signup", label: t("signUp") }]} />
          )}

          <View style={{ gap: 4 }}>
            <H1>{title}</H1>
            <P muted>{subtitle}</P>
          </View>

          {error && <Notice tone="error">{error}</Notice>}
          {notice && <Notice tone="success">{notice}</Notice>}

          {mode === "signup" && method !== "role" && (
            <View style={{ gap: 8 }}>
              <Text style={styles.step}>{t("step1")}</Text>
              <RoleSelection value={role} onChange={(r) => { setRole(r); setError(null); }} />
              <P small muted>{t("roleLocked")}</P>
              <Text style={[styles.step, { marginTop: 6 }]}>{t("step2")}</Text>
            </View>
          )}

          {method === "choose" && (
            <View style={{ gap: 10 }}>
              <Pressable disabled={socialDisabled} onPress={() => social("kakao")} style={[styles.social, { backgroundColor: "#FEE500", borderColor: "#FEE500" }, socialDisabled && styles.disabled]}>
                <Text style={{ fontSize: 18 }}>💬</Text>
                <Text style={[styles.socialText, { color: "#191600" }]}>{pending === "kakao" ? t("pleaseWait") : t("continueKakao")}</Text>
              </Pressable>
              {hasApple && (
                // Apple's own button (required look per Apple's Human Interface Guidelines).
                <View style={socialDisabled && styles.disabled} pointerEvents={socialDisabled ? "none" : "auto"}>
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                    buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                    cornerRadius={radius.lg}
                    style={{ height: 50, width: "100%" }}
                    onPress={() => social("apple")}
                  />
                </View>
              )}
              <Pressable disabled={socialDisabled} onPress={() => social("google")} style={[styles.social, socialDisabled && styles.disabled]}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: "#4285F4" }}>G</Text>
                <Text style={styles.socialText}>{pending === "google" ? t("pleaseWait") : t("continueGoogle")}</Text>
              </Pressable>
              <Button variant="outline" icon={Mail} title={t("continueEmail")} disabled={mode === "signup" && !role} onPress={() => setMethod("email")} />
              <View style={styles.privacy}><P small muted style={{ textAlign: "center" }}>{t("loginPrivacy")}</P></View>
            </View>
          )}

          {method === "email" && (
            <View style={{ gap: 12 }}>
              {mode === "signup" && <Field label={t("fullName")}><Input value={name} onChangeText={setName} placeholder="Jane Doe" autoComplete="name" /></Field>}
              <Field label={t("email")}>
                <Input value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
              </Field>
              <Field label={t("password")}>
                <Input value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry autoComplete={mode === "signin" ? "current-password" : "new-password"} />
              </Field>
              {mode === "signin" && (
                <Pressable onPress={forgot} disabled={busy}><Text style={{ color: colors.brand, fontWeight: "600", fontSize: 13 }}>{t("forgotPassword")}</Text></Pressable>
              )}
              <Button size="lg" loading={busy} title={mode === "signin" ? t("signIn") : t("createAccount")} onPress={submitEmail} disabled={!email || password.length < (mode === "signup" ? 8 : 6)} />
              <Pressable onPress={() => setMethod("choose")}><P small muted style={{ textAlign: "center" }}>{t("otherOptions")}</P></Pressable>
            </View>
          )}

          {method === "role" && (
            <View style={{ gap: 12 }}>
              <RoleSelection value={role} onChange={setRole} />
              <P small muted>{t("roleLocked")}</P>
              <Button size="lg" loading={busy} disabled={!role} title={t("createMyAccount")} onPress={claimRole} />
              <Pressable onPress={cancelSetup}><P small muted style={{ textAlign: "center" }}>{t("notNowSignOut")}</P></Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logo: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  step: { fontSize: 14, fontWeight: "700", color: colors.foreground },
  social: { height: 50, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  socialText: { fontSize: 15.5, fontWeight: "700", color: colors.foreground },
  disabled: { opacity: 0.45 },
  privacy: { backgroundColor: colors.muted, borderRadius: radius.lg, padding: 12 },
});
