// Business profile (web: src/routes/employer.business.tsx)
import { Stack, router } from "expo-router";
import { Building2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { SignInCard } from "@/components/common";
import { Button, Card, Field, H2, IconBox, Input, Notice, P, Row, Screen, Select } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { AU_STATES } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";

export default function BusinessProfile() {
  const { t } = useT();
  const { user, isEmployer } = useAuth();
  const [id, setId] = useState<string | null>(null);
  const [f, setF] = useState({ name: "", abn: "", suburb: "", state: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    void supabase.from("businesses").select("*").eq("owner_id", user.id).maybeSingle().then(({ data }) => {
      if (data) { setId(data.id); setF({ name: data.name, abn: data.abn, suburb: data.suburb, state: data.state, phone: data.phone }); }
    });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) return <SignInCard title={t("yourBusiness")} />;
  if (!isEmployer) return <Screen><Notice tone="warning">{t("onlyEmployers")}</Notice></Screen>;

  const done = () => (router.canGoBack() ? router.back() : router.replace("/dashboard"));
  const save = async () => {
    setBusy(true); setError(null);
    const row = { ...f, owner_id: user.id };
    const { error: err } = id ? await supabase.from("businesses").update(row).eq("id", id) : await supabase.from("businesses").insert(row);
    setBusy(false);
    if (err) { setError(t("businessSaveFailed")); return; }
    done();
  };
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });

  return (
    <Screen>
      <Stack.Screen options={{ title: t("businessProfile") }} />
      <Row gap={12}>
        <IconBox icon={Building2} />
        <Card style={{ flex: 1, padding: 0, borderWidth: 0, shadowOpacity: 0, elevation: 0, backgroundColor: "transparent" }}>
          <H2>{t("yourBusiness")}</H2>
          <P small muted>{t("yourBusinessSub")}</P>
        </Card>
      </Row>
      <Card style={{ gap: 12 }}>
        {error && <Notice tone="error">{error}</Notice>}
        <Field label={t("businessName")} required><Input value={f.name} onChangeText={set("name")} /></Field>
        <Field label={t("abnOptional")}><Input value={f.abn} onChangeText={set("abn")} keyboardType="number-pad" /></Field>
        <Field label={t("suburb")}><Input value={f.suburb} onChangeText={set("suburb")} /></Field>
        <Field label={t("state")}>
          <Select value={f.state as (typeof AU_STATES)[number] | ""} onChange={set("state")} label={t("state")} placeholder={t("select")} options={AU_STATES.map((s) => ({ value: s, label: s }))} />
        </Field>
        <Field label={t("phone")}><Input value={f.phone} onChangeText={set("phone")} keyboardType="phone-pad" /></Field>
        <Button loading={busy} disabled={!f.name} title={t("saveContinue")} onPress={save} />
        <Button variant="ghost" title={t("skipForNow")} onPress={done} />
      </Card>
    </Screen>
  );
}
