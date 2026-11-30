// Staff member's own roster (web: src/routes/my-schedule.tsx) — demo: pick which staff member you are.
import { Stack, router } from "expo-router";
import { CalendarClock } from "lucide-react-native";
import { View } from "react-native";
import { Text } from "@/components/Text";
import { StaffAvatar } from "@/components/common";
import { Badge, Button, Card, EmptyState, Notice, Row, Screen, Select } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { colors } from "@/lib/theme";
import { useWorkforceLabels } from "@/lib/workforce/labels";
import { hoursFor } from "@/lib/workforce/scheduler";
import { useWorkforce } from "@/lib/workforce/store";
import { BLOCKS, DAYS } from "@/lib/workforce/types";

export default function MySchedule() {
  const { t } = useT();
  const L = useWorkforceLabels();
  const wf = useWorkforce();
  const me = wf.employees.find((e) => e.id === wf.currentEmployeeId) ?? wf.employees[0];
  const mine = me ? wf.shifts.filter((s) => s.employeeId === me.id) : [];

  return (
    <Screen>
      <Stack.Screen options={{ title: t("mySchedule") }} />
      <Select label={t("viewingAs")} value={me?.id ?? ""} onChange={wf.setCurrentEmployee} options={wf.employees.map((e) => ({ value: e.id, label: `${e.name} — ${L.role(e.role)}` }))} />
      {me && (
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <StaffAvatar e={me} size={40} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "700", fontSize: 16, color: colors.foreground }}>{me.name}</Text>
            <Text style={{ color: colors.mutedForeground }}>{t("hoursThisWeek", { n: hoursFor(me.id, wf.shifts) })}</Text>
          </View>
          <Button size="sm" variant="soft" title={t("myAvailability")} onPress={() => router.push("/my-availability")} />
        </Card>
      )}
      {mine.length === 0 ? (
        <EmptyState icon={CalendarClock} text={t("noShiftsThisWeek")} />
      ) : (
        DAYS.map((d) => {
          const day = mine.filter((s) => s.day === d.key).sort((a, b) => BLOCKS.findIndex((x) => x.id === a.blockId) - BLOCKS.findIndex((x) => x.id === b.blockId));
          if (!day.length) return null;
          return (
            <Card key={d.key} style={{ gap: 8 }}>
              <Text style={{ fontWeight: "700", color: colors.foreground }}>{L.dayName(d.key)}</Text>
              <Row wrap gap={6}>{day.map((s) => <Badge key={s.id} tone="brand" label={`${L.blockName(s.blockId)} ${L.range(s.blockId)}`} />)}</Row>
            </Card>
          );
        })
      )}
      <Notice tone="info">{t("demoNote")}</Notice>
    </Screen>
  );
}
