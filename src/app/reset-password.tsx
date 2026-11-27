// Password reset link target: shiftmap://reset-password?code=… (web: src/routes/reset-password.tsx)
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Button, Card, Field, Input, Loading, Notice, Screen } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";

export default function ResetPassword() {
  const { t } = useT();
  const toast = useToast();
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (code) {
        const { error: e } = await supabase.auth.exchangeCodeForSession(code);
        if (e) {
          const { data } = await supabase.auth.getSession();
          if (!data.session) { setInvalid(true); return; }
        }
      } else {
        const { data } = await supabase.auth.getSession();
        if (!data.session) { setInvalid(true); return; }
      }
      setReady(true);
    })();
  }, [code]);

  const save = async () => {
    setBusy(true); setError(null);
    const { error: e } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (e) { setError(e.message); return; }
    toast(t("passwordUpdated"), "success");
    router.replace("/");
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t("setNewPassword") }} />
      {invalid ? (
        <Notice tone="error">{t("linkInvalid")}</Notice>
      ) : !ready ? (
        <Loading />
      ) : (
        <Card style={{ gap: 12 }}>
          {error && <Notice tone="error">{error}</Notice>}
          <Field label={t("newPassword")} hint={t("errWeakPassword")}>
            <Input value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" placeholder="••••••••" />
          </Field>
          <Button title={t("save")} loading={busy} disabled={password.length < 8} onPress={save} />
        </Card>
      )}
    </Screen>
  );
}
