// Messages placeholder (same as the web app — chat is roadmap "Phase 5").
import { router } from "expo-router";
import { MessageCircle } from "lucide-react-native";
import { View } from "react-native";
import { SignInCard } from "@/components/common";
import { Button, Card, H2, P } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { colors } from "@/lib/theme";

export default function Messages() {
  const { t } = useT();
  const { user, isEmployer } = useAuth();
  if (!user) return <SignInCard title={t("signInMessages")} />;
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 20, backgroundColor: colors.background }}>
      <Card style={{ alignItems: "center", gap: 10, padding: 24 }}>
        <MessageCircle size={32} color={colors.brand} />
        <H2 style={{ textAlign: "center" }}>{t("messagesSoon")}</H2>
        <P muted style={{ textAlign: "center" }}>{t("messagesSoonBody")}</P>
        <Button
          variant="soft"
          title={isEmployer ? t("viewApplicants") : t("viewMyApplications")}
          onPress={() => router.push(isEmployer ? "/applicants" : "/applications")}
        />
      </Card>
    </View>
  );
}
