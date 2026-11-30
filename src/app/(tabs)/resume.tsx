// 이력서 tab. In-app resume writing, PDF upload and search visibility arrive in bundle 04.
// Until then this screen says so plainly and points to My profile, which is what applications use today.
import { router } from "expo-router";
import { FileUser, UserRound } from "lucide-react-native";
import { View } from "react-native";
import { AppHeader } from "@/components/AppHeader";
import { SignInCard } from "@/components/common";
import { Text } from "@/components/Text";
import { Badge, Button, Card, P } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { colors } from "@/lib/theme";

export default function Resume() {
  const { t } = useT();
  const { user } = useAuth();
  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <AppHeader title={t("tabResume")} />
        <SignInCard title={t("signInResume")} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader title={t("tabResume")} />
      <View style={{ padding: 20 }}>
      <Card style={{ gap: 12, padding: 20 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" }}>
            <FileUser size={22} color={colors.brand} />
          </View>
          <Badge tone="muted" label={t("comingSoon")} />
        </View>
        <Text style={{ fontSize: 18, fontWeight: "700", color: colors.foreground }}>{t("resumeSoonTitle")}</Text>
        <P muted>{t("resumeSoonBody")}</P>
        <Button icon={UserRound} title={t("manageProfile")} onPress={() => router.push("/profile")} />
      </Card>
      </View>
    </View>
  );
}
