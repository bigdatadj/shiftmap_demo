// Bottom tabs. Seeker: 홈 / 채용공고 / MY / 이력서 / 메시지. Employer: 내 공고 / 지원자 / 메시지 / MY.
// Screens a role doesn't use stay registered but hidden (href: null) so deep links keep working.
// 근무표(shifts) is out of the first-release scope and hidden for everyone; its files are kept.
import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";
import { Briefcase, CalendarClock, ClipboardList, FileText, Home, LayoutDashboard, MessageSquareText, User, Users } from "lucide-react-native";
import { useAuth } from "@/lib/auth";
import { suit } from "@/lib/fonts";
import { useT, type TKey } from "@/lib/i18n";
import { colors } from "@/lib/theme";

type TabName = "index" | "jobs" | "account" | "resume" | "messages" | "applications" | "dashboard" | "applicants" | "shifts";

const ICONS: Record<TabName, typeof Home> = {
  index: Home, jobs: Briefcase, account: User, resume: FileText, messages: MessageSquareText,
  applications: ClipboardList, dashboard: LayoutDashboard, applicants: Users, shifts: CalendarClock,
};
const LABELS: Record<TabName, TKey> = {
  index: "tabHome", jobs: "tabJobs", account: "tabAccount", resume: "tabResume", messages: "tabMessages",
  applications: "tabApplications", dashboard: "tabDashboard", applicants: "tabApplicants", shifts: "tabShifts",
};
const HEADERS: Partial<Record<TabName, TKey>> = {
  resume: "tabResume", applications: "myApplications", dashboard: "employerDashboard", applicants: "applicants", shifts: "shiftManagement",
};
const OWN_HEADER: TabName[] = ["index", "jobs", "account", "resume"];

const SEEKER_TABS: TabName[] = ["index", "jobs", "account", "resume", "messages"];
const EMPLOYER_TABS: TabName[] = ["dashboard", "applicants", "messages", "account"];
const ALL: TabName[] = ["index", "jobs", "account", "resume", "messages", "applications", "dashboard", "applicants", "shifts"];

export default function TabsLayout() {
  const { t } = useT();
  const { isEmployer } = useAuth();
  const visible = isEmployer ? EMPLOYER_TABS : SEEKER_TABS;
  // Visible tabs first, in their role's order; the rest are registered hidden.
  const order = [...visible, ...ALL.filter((n) => !visible.includes(n))];
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.subtle,
        tabBarLabelStyle: { fontSize: 11, lineHeight: 14, flexShrink: 0, ...suit("600") },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.card },
        headerTitleAlign: "left",
        headerTitleStyle: { color: colors.foreground, fontSize: 21, ...suit("800") },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {order.map((name) => {
        const header = HEADERS[name];
        return (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title: t(LABELS[name]),
              tabBarIcon: ({ color, focused }: { color: ColorValue; focused: boolean }) => {
                const Icon = ICONS[name];
                return <Icon size={22} color={String(color)} strokeWidth={focused ? 2.3 : 1.8} />;
              },
              tabBarAccessibilityLabel: t(LABELS[name]),
              href: visible.includes(name) ? undefined : null,
              headerShown: !OWN_HEADER.includes(name),
              ...(header ? { headerTitle: t(header) } : {}),
            }}
          />
        );
      })}
    </Tabs>
  );
}
