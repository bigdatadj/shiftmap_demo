// Seeker profile (web: src/routes/profile.tsx)
import { Stack, router } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";
import { SignInCard } from "@/components/common";
import { useToast } from "@/components/toast";
import { Button, Card, Field, Input, P, Screen, Select } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { AU_STATES, WORK_RIGHTS } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";

type Form = { full_name: string; phone: string; suburb: string; state: string; visa_status: string; work_rights: string; bio: string };
const EMPTY: Form = { full_name: "", phone: "", suburb: "", state: "", visa_status: "", work_rights: "", bio: "" };

export default function Profile() {
  const { t, workRights } = useT();
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState<Form>(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    void supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      if (data) setForm({ ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, (data as Record<string, string>)[k] ?? ""])) } as Form);
      else setForm((f) => ({ ...f, full_name: (user.user_metadata?.full_name as string) ?? "" }));
    });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) return <SignInCard title={t("myProfile")} />;

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("profiles").upsert({ user_id: user.id, ...form, updated_at: new Date().toISOString() });
    setSaving(false);
    if (error) toast(t("profileSaveFailed"), "error");
    else {
      toast(t("profileSaved"), "success");
      if (router.canGoBack()) router.back();
    }
  };
  const set = (k: keyof Form) => (v: string) => setForm({ ...form, [k]: v });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <Screen>
        <Stack.Screen options={{ title: t("myProfile") }} />
        <P small muted>{user.email}</P>
        <Card style={{ gap: 12 }}>
          <Field label={t("fullName")}><Input value={form.full_name} onChangeText={set("full_name")} /></Field>
          <Field label={t("phone")}><Input value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" /></Field>
          <Field label={t("suburb")}><Input value={form.suburb} onChangeText={set("suburb")} /></Field>
          <Field label={t("state")}>
            <Select value={form.state as (typeof AU_STATES)[number] | ""} onChange={set("state")} label={t("state")} placeholder={t("select")} options={AU_STATES.map((s) => ({ value: s, label: s }))} />
          </Field>
          <Field label={t("visaStatus")}><Input value={form.visa_status} onChangeText={set("visa_status")} placeholder="417 / 462 / 500…" /></Field>
          <Field label={t("workRights")}>
            <Select value={form.work_rights as (typeof WORK_RIGHTS)[number] | ""} onChange={set("work_rights")} label={t("workRights")} placeholder={t("select")}
              options={WORK_RIGHTS.map((w) => ({ value: w, label: workRights(w) }))} />
          </Field>
          <Field label={t("aboutMe")}><Input multiline value={form.bio} onChangeText={set("bio")} /></Field>
          <Button loading={saving} title={t("saveProfile")} onPress={save} />
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}
