// 휴대폰 번호 인증 — shown right after sign-in until the account has a verified mobile number
// (Product Spec §5). Uses Supabase Auth's phone change flow: updateUser({ phone }) texts a code,
// verifyOtp({ type: "phone_change" }) confirms it and sets phone_confirmed_at on the account.
// The root layout moves on by itself once the number is verified.
import { MapPin } from "lucide-react-native";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { Button, Field, H1, Input, Notice, P, Select } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT, type TKey } from "@/lib/i18n";
import { COUNTRIES, maskPhone, toE164 } from "@/lib/phone";
import { supabase } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";

const RESEND_SECONDS = 60;

function phoneErrorKey(err: unknown): TKey {
  const code = (err as { code?: string } | null)?.code ?? "";
  const msg = `${code} ${err instanceof Error ? err.message : ""}`.toLowerCase();
  if (msg.includes("phone_exists") || msg.includes("already") || msg.includes("registered")) return "phoneTaken";
  if (msg.includes("otp_expired") || msg.includes("invalid") || msg.includes("token")) return "phoneCodeWrong";
  if (msg.includes("rate") || msg.includes("too many") || msg.includes("over_sms")) return "errRateLimit";
  if (msg.includes("failed to fetch") || msg.includes("network")) return "errNetwork";
  if (msg.includes("sms") || msg.includes("provider") || msg.includes("sending")) return "phoneSmsFailed";
  return "somethingWrong";
}

export default function PhoneVerify() {
  const { t } = useT();
  const { user, signOut } = useAuth();
  const [dial, setDial] = useState(COUNTRIES[0].dial);
  const [number, setNumber] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null); // E.164 the code was sent to
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const send = async (to: string) => {
    setBusy(true); setError(null);
    try {
      const { error: err } = await supabase.auth.updateUser({ phone: to });
      if (err) throw err;
      setSentTo(to);
      setCode("");
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setError(t(phoneErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  const requestCode = () => {
    const e164 = toE164(dial, number);
    if (!e164) { setError(t("phoneInvalid")); return; }
    void send(e164);
  };

  const verify = async () => {
    if (!sentTo) return;
    setBusy(true); setError(null);
    try {
      const { error: err } = await supabase.auth.verifyOtp({ phone: sentTo, token: code.trim(), type: "phone_change" });
      if (err) throw err;
      // Make sure the stored session carries the verified number so the login gate opens.
      await supabase.auth.refreshSession();
    } catch (e) {
      const key = phoneErrorKey(e);
      setError(t(key === "phoneTaken" ? "phoneTaken" : key === "errNetwork" ? "errNetwork" : "phoneCodeWrong"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={styles.logo}><MapPin size={18} color="#fff" /></View>
            <Text style={{ fontSize: 17, fontWeight: "800", color: colors.foreground }}>{t("brandName")}</Text>
          </View>

          <View style={{ gap: 6 }}>
            <H1>{t("phoneTitle")}</H1>
            <P muted>{t("phoneSub")}</P>
          </View>

          {error && <Notice tone="error">{error}</Notice>}

          {!sentTo ? (
            <View style={{ gap: 12 }}>
              <Field label={t("phoneCountry")}>
                <Select value={dial} placeholder={t("phoneCountry")} options={COUNTRIES.map((c) => ({ value: c.dial, label: `${c.name}  +${c.dial}` }))} onChange={setDial} />
              </Field>
              <Field label={t("phoneNumber")}>
                <View style={styles.phoneRow}>
                  <Text style={styles.dial}>+{dial}</Text>
                  <Input
                    value={number}
                    onChangeText={(v) => { setNumber(v); setError(null); }}
                    placeholder={dial === "61" ? "0412 345 678" : dial === "82" ? "010-1234-5678" : ""}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                    accessibilityLabel={t("phoneNumber")}
                    style={{ flex: 1 }}
                  />
                </View>
              </Field>
              <Button size="lg" loading={busy} disabled={!number.trim()} title={t("phoneSend")} onPress={requestCode} />
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              <Notice tone="brand">{t("phoneCodeSent", { phone: maskPhone(sentTo) })}</Notice>
              <Field label={t("phoneCodeLabel")}>
                <Input
                  value={code}
                  onChangeText={(v) => { setCode(v.replace(/\D/g, "").slice(0, 10)); setError(null); }}
                  placeholder="123456"
                  keyboardType="number-pad"
                  autoComplete="sms-otp"
                  textContentType="oneTimeCode"
                  accessibilityLabel={t("phoneCodeLabel")}
                  style={styles.code}
                />
              </Field>
              <Button size="lg" loading={busy} disabled={code.length < 6} title={t("phoneVerify")} onPress={verify} />
              <View style={styles.links}>
                <Pressable disabled={cooldown > 0 || busy} onPress={() => void send(sentTo)} accessibilityRole="button" hitSlop={6}>
                  <Text style={[styles.link, (cooldown > 0 || busy) && { color: colors.mutedForeground }]}>
                    {cooldown > 0 ? t("phoneResendIn", { s: cooldown }) : t("phoneResend")}
                  </Text>
                </Pressable>
                <Pressable onPress={() => { setSentTo(null); setCode(""); setError(null); }} accessibilityRole="button" hitSlop={6}>
                  <Text style={styles.link}>{t("phoneChange")}</Text>
                </Pressable>
              </View>
            </View>
          )}

          <View style={styles.privacy}><P small muted style={{ textAlign: "center" }}>{t("phonePrivacy")}</P></View>

          {!!user && (
            <Pressable onPress={() => void signOut()} accessibilityRole="button" style={{ alignSelf: "center", padding: 6 }}>
              <P small muted>{t("signOut")}</P>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  logo: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  phoneRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dial: { fontSize: 15, fontWeight: "700", color: colors.foreground, minWidth: 44 },
  code: { fontSize: 22, letterSpacing: 6, textAlign: "center", height: 54 },
  links: { flexDirection: "row", justifyContent: "space-between" },
  link: { fontSize: 14, fontWeight: "600", color: colors.brandStrong },
  privacy: { backgroundColor: colors.muted, borderRadius: radius.lg, padding: 12 },
});
