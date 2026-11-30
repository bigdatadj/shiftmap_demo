// 알림 (header bell). There is no notification backend yet, so this shows an honest empty state.
import { Stack } from "expo-router";
import { Bell } from "lucide-react-native";
import { EmptyState, P, Screen } from "@/components/ui";
import { useT } from "@/lib/i18n";

export default function Notifications() {
  const { t } = useT();
  return (
    <Screen>
      <Stack.Screen options={{ title: t("notifications") }} />
      <EmptyState icon={Bell} text={t("notificationsEmpty")} />
      <P small muted style={{ textAlign: "center" }}>{t("notificationsSoon")}</P>
    </Screen>
  );
}
