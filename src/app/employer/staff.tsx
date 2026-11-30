// Staff list (web: src/routes/employer.staff.tsx) — device-local demo data like the web app.
import { Stack } from "expo-router";
import { Pencil, Plus, RotateCcw, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Text } from "@/components/Text";
import { AvailabilityEditor } from "@/components/AvailabilityEditor";
import { StaffAvatar } from "@/components/common";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Field, Input, Notice, P, Row, Screen, Select, Sheet } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useSubscription } from "@/lib/subscription";
import { colors } from "@/lib/theme";
import { useWorkforceLabels } from "@/lib/workforce/labels";
import { hoursFor } from "@/lib/workforce/scheduler";
import { EMPTY_AVAILABILITY } from "@/lib/workforce/seed";
import { useWorkforce } from "@/lib/workforce/store";
import { ROLES, SKILLS, type Employee } from "@/lib/workforce/types";

const FREE_STAFF_LIMIT = 10;

export default function Staff() {
  const { t } = useT();
  const L = useWorkforceLabels();
  const wf = useWorkforce();
  const { unlocks, requirePremium } = useSubscription();
  const [editing, setEditing] = useState<Employee | "new" | null>(null);

  const add = () => {
    if (wf.employees.length >= FREE_STAFF_LIMIT && !unlocks("moreEmployees")) { requirePremium("moreEmployees"); return; }
    setEditing("new");
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t("staff") }} />
      <Row gap={8}>
        <Button icon={Plus} title={t("addEmployee")} onPress={add} style={{ flex: 1 }} />
        <Button variant="outline" icon={RotateCcw} title={t("resetDemo")} onPress={() => Alert.alert(t("resetDemo"), "", [{ text: t("cancel"), style: "cancel" }, { text: t("resetDemo"), style: "destructive", onPress: wf.reset }])} />
      </Row>
      {wf.employees.length >= FREE_STAFF_LIMIT && !unlocks("moreEmployees") && <Notice tone="brand">{t("staffLimit")}</Notice>}
      {wf.employees.map((e) => (
        <Card key={e.id} style={{ gap: 8 }}>
          <Row gap={10}>
            <StaffAvatar e={e} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", fontSize: 15, color: colors.foreground }}>{e.name}</Text>
              <Row gap={5} wrap style={{ marginTop: 3 }}>
                <Badge tone="accent" label={L.role(e.role)} />
                <Badge label={L.skill(e.skill)} />
                <Badge tone="muted" label={`${hoursFor(e.id, wf.shifts)}/${e.maxWeeklyHours}h`} />
              </Row>
            </View>
            <Pressable onPress={() => setEditing(e)} hitSlop={8}><Pencil size={18} color={colors.mutedForeground} /></Pressable>
          </Row>
          {!!e.unavailableNote && <P small muted>{e.unavailableNote}</P>}
        </Card>
      ))}
      <Notice tone="info">{t("demoNote")}</Notice>
      {editing && <EmployeeSheet employee={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </Screen>
  );
}

function EmployeeSheet({ employee, onClose }: { employee: Employee | null; onClose: () => void }) {
  const { t } = useT();
  const L = useWorkforceLabels();
  const wf = useWorkforce();
  const toast = useToast();
  const [f, setF] = useState<Omit<Employee, "id" | "color">>(
    employee ?? { name: "", role: "Barista", skill: "Trainee", maxWeeklyHours: 20, preferredWeeklyHours: 15, unavailableNote: "", availability: EMPTY_AVAILABILITY },
  );
  const save = () => {
    if (!f.name.trim()) return toast(t("required"), "error");
    if (employee) wf.updateEmployee(employee.id, f);
    else wf.addEmployee(f);
    onClose();
  };
  return (
    <Sheet visible onClose={onClose} title={employee ? t("editEmployee") : t("addEmployee")}>
      <Field label={t("name")} required><Input value={f.name} onChangeText={(v) => setF({ ...f, name: v })} /></Field>
      <Row gap={8}>
        <View style={{ flex: 1 }}><Field label={t("role")}><Select value={f.role} onChange={(v) => setF({ ...f, role: v })} label={t("role")} options={ROLES.map((r) => ({ value: r, label: L.role(r) }))} /></Field></View>
        <View style={{ flex: 1 }}><Field label={t("skill")}><Select value={f.skill} onChange={(v) => setF({ ...f, skill: v })} label={t("skill")} options={SKILLS.map((s) => ({ value: s, label: L.skill(s) }))} /></Field></View>
      </Row>
      <Row gap={8}>
        <View style={{ flex: 1 }}><Field label={t("maxHours")}><Input keyboardType="number-pad" value={String(f.maxWeeklyHours)} onChangeText={(v) => setF({ ...f, maxWeeklyHours: Number(v) || 0 })} /></Field></View>
        <View style={{ flex: 1 }}><Field label={t("prefHours")}><Input keyboardType="number-pad" value={String(f.preferredWeeklyHours)} onChangeText={(v) => setF({ ...f, preferredWeeklyHours: Number(v) || 0 })} /></Field></View>
      </Row>
      <Field label={t("unavailableNote")}><Input value={f.unavailableNote} onChangeText={(v) => setF({ ...f, unavailableNote: v })} /></Field>
      <Field label={t("availability")}><AvailabilityEditor value={f.availability} onChange={(a) => setF({ ...f, availability: a })} /></Field>
      <Button title={t("save")} onPress={save} />
      {employee && <Button variant="ghost" icon={Trash2} title={t("remove")} onPress={() => { wf.removeEmployee(employee.id); onClose(); }} />}
    </Sheet>
  );
}
