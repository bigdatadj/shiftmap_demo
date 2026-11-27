// Apply for a shift (web: src/routes/jobs.$jobId.apply.tsx)
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { CheckCircle2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { SignInCard } from "@/components/common";
import { Button, Card, Field, H1, H2, Input, Loading, Notice, P, Screen, Select } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { WORK_RIGHTS } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { createApplication, fetchJobById, hasApplied } from "@/lib/jobs-api";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";

export default function Apply() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, workRights } = useT();
  const { user, isSeeker, loading } = useAuth();
  const qc = useQueryClient();
  const { data: job, isLoading } = useQuery({ queryKey: ["job", id], queryFn: () => fetchJobById(id) });
  const { data: already = false } = useQuery({ queryKey: ["applied", id, user?.id], enabled: !!user, queryFn: () => hasApplied(user!.id, id) });
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", workRights: "", availability: "", message: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Prefill from the seeker profile.
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({ ...f, email: f.email || user.email || "", fullName: f.fullName || ((user.user_metadata?.full_name as string) ?? "") }));
    void supabase.from("profiles").select("full_name, phone, work_rights").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      if (data) setForm((f) => ({ ...f, fullName: f.fullName || data.full_name, phone: f.phone || data.phone, workRights: f.workRights || data.work_rights }));
    });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading || loading) return <Loading />;
  if (!user) return <SignInCard title={t("signInToContinue", { action: t("actionApply") })} />;
  if (!job) return <Screen><Notice tone="error">{t("jobNotFound")}</Notice></Screen>;
  if (!isSeeker) return <Screen><Notice tone="warning">{t("onlySeekers")}</Notice></Screen>;

  if (submitted) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t("applicationSent") }} />
        <Card style={{ alignItems: "center", gap: 10, padding: 24 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.successSoft, alignItems: "center", justifyContent: "center" }}>
            <CheckCircle2 size={28} color={colors.success} />
          </View>
          <H2>{t("applicationSent")}</H2>
          <P muted style={{ textAlign: "center" }}>{t("applicationSentBody", { title: job.title, business: job.business })}</P>
          <Button full title={t("browseMore")} onPress={() => router.replace("/jobs")} />
          <Button full variant="outline" title={t("tabApplications")} onPress={() => router.replace("/applications")} />
        </Card>
      </Screen>
    );
  }

  const set = (k: keyof typeof form) => (v: string) => setForm({ ...form, [k]: v });
  const valid = form.fullName && /\S+@\S+\.\S+/.test(form.email) && form.phone && form.workRights && form.availability;

  const submit = async () => {
    if (!valid) { setError(t("required")); return; }
    setSaving(true); setError(null);
    try {
      await createApplication({
        job_id: job.id, applicant_id: user.id, full_name: form.fullName.trim(), email: form.email.trim(), phone: form.phone.trim(),
        work_rights: form.workRights, availability: form.availability.trim(), message: form.message.trim(),
      });
      await qc.invalidateQueries({ queryKey: ["my-applications"] });
      setSubmitted(true);
    } catch (e) {
      const code = (e as { code?: string }).code;
      setError(code === "23505" ? t("alreadyApplied") : e instanceof Error ? e.message : t("somethingWrong"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <Screen>
        <Stack.Screen options={{ title: t("applyNow") }} />
        <Card style={{ gap: 4 }}>
          <P small muted>{t("applyingFor")}</P>
          <H1 style={{ fontSize: 22 }}>{job.title}</H1>
          <P muted>{job.business} • {job.suburb}, {job.state}</P>
        </Card>
        {already && <Notice tone="info">{t("alreadyApplied")}</Notice>}
        <Card style={{ gap: 14 }}>
          <Field label={t("fullName")} required><Input value={form.fullName} onChangeText={set("fullName")} placeholder="Jane Doe" autoComplete="name" /></Field>
          <Field label={t("email")} required><Input value={form.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none" placeholder="jane@example.com" /></Field>
          <Field label={t("phone")} required><Input value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" placeholder="04xx xxx xxx" /></Field>
          <Field label={t("workRights")} required>
            <Select value={form.workRights as (typeof WORK_RIGHTS)[number] | ""} onChange={set("workRights")} placeholder={t("select")} label={t("workRights")}
              options={WORK_RIGHTS.map((w) => ({ value: w, label: workRights(w) }))} />
          </Field>
          <Field label={t("availability")} required><Input value={form.availability} onChangeText={set("availability")} placeholder={t("availabilityPh")} /></Field>
          <Field label={t("messageToEmployer")}><Input multiline value={form.message} onChangeText={set("message")} placeholder={t("messagePh")} /></Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button size="lg" loading={saving} disabled={already} title={saving ? t("sending") : t("sendApplication")} onPress={submit} />
          <P small muted style={{ textAlign: "center" }}>{t("applyConsent")}</P>
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}
