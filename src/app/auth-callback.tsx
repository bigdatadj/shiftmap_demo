// Deep link target for OAuth (Android), email confirmation and magic links: shiftmap://auth-callback?code=…
import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Button, Card, H2, Loading, P } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { completeAuthFromUrl } from "@/lib/oauth";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";

export default function AuthCallback() {
  const { t } = useT();
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const url = Linking.useLinkingURL();
  const [failed, setFailed] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    (async () => {
      try {
        if (params.error_description) throw new Error(params.error_description);
        if (params.code) {
          const { error } = await supabase.auth.exchangeCodeForSession(params.code);
          if (error) throw error;
        } else if (url) {
          await completeAuthFromUrl(url);
        }
      } catch {
        // On Android the in-app browser may have already used this code — that's fine if we're signed in.
        const { data } = await supabase.auth.getSession();
        if (!data.session) { setFailed(true); return; }
      }
      // The root layout's login gate takes it from here: complete accounts open the app,
      // new accounts land on the auth screen to pick an account type.
      router.replace("/");
    })();
  }, [params.code, params.error_description, url]);

  if (!failed) return <Loading text={t("pleaseWait")} />;
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 20, backgroundColor: colors.background }}>
      <Card style={{ gap: 10, alignItems: "center" }}>
        <H2>{t("linkInvalid")}</H2>
        <P muted>{t("somethingWrong")}</P>
        <Button title={t("signIn")} onPress={() => router.replace("/auth")} />
      </Card>
    </View>
  );
}
