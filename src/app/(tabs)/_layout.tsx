// Bottom tabs — same split as the web app's MobileBottomNav (seeker vs employer).
import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";
import { Briefcase, CalendarClock, FileText, Home, MessageCircle, Search, User, Users } from "lucide-react-native";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { colors } from "@/lib/theme";

export default function TabsLayout() {
  const { t } = useT();
  const { isEmployer } = useAuth();
  const seeker = !isEmployer;
  const icon = (I: typeof Home) => ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <I size={22} color={String(color)} strokeWidth={focused ? 2.4 : 2} />
  );
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: { fontWeight: "800", color: colors.foreground },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("tabHome"), headerShown: false, tabBarIcon: icon(Home), href: seeker ? undefined : null }} />
      <Tabs.Screen name="jobs" options={{ title: t("tabJobs"), headerShown: false, tabBarIcon: icon(Search), href: seeker ? undefined : null }} />
      <Tabs.Screen name="applications" options={{ title: t("tabApplications"), headerTitle: t("myApplications"), tabBarIcon: icon(FileText), href: seeker ? undefined : null }} />
      <Tabs.Screen name="dashboard" options={{ title: t("tabDashboard"), headerTitle: t("employerDashboard"), tabBarIcon: icon(Briefcase), href: isEmployer ? undefined : null }} />
      <Tabs.Screen name="applicants" options={{ title: t("tabApplicants"), headerTitle: t("applicants"), tabBarIcon: icon(Users), href: isEmployer ? undefined : null }} />
      <Tabs.Screen name="shifts" options={{ title: t("tabShifts"), headerTitle: t("shiftManagement"), tabBarIcon: icon(CalendarClock), href: isEmployer ? undefined : null }} />
      <Tabs.Screen name="messages" options={{ title: t("tabMessages"), tabBarIcon: icon(MessageCircle) }} />
      <Tabs.Screen name="account" options={{ title: t("tabAccount"), headerTitle: t("account"), tabBarIcon: icon(User) }} />
    </Tabs>
  );
}
