// Weekly roster with auto-scheduling, insights and replacements (web: src/routes/employer.shifts.tsx).
// On a phone the 7-column grid becomes a day picker + time-block list.
import { AlertTriangle, Ban, CheckCircle2, Info, Pencil, Plus, RotateCcw, Sparkles, Trash2, UserRoundSearch } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "@/components/Text";
import { PremiumLock, SignInCard, StaffAvatar } from "@/components/common";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Notice, P, Row, Select, Sheet } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { useSubscription } from "@/lib/subscription";
import { colors, radius } from "@/lib/theme";
import { analyze, coverage, generateSchedule, hoursFor, isAvailable, replacementsFor, type Insight } from "@/lib/workforce/scheduler";
import { useWorkforce } from "@/lib/workforce/store";
import { useWorkforceLabels } from "@/lib/workforce/labels";
import { BLOCKS, DAYS, type DayKey, type Shift } from "@/lib/workforce/types";

export default function Shifts() {
  const { t } = useT();
  const L = useWorkforceLabels();
  const { user } = useAuth();
  const wf = useWorkforce();
  const { employees, shifts, requirements } = wf;
  const { unlocks, requirePremium, isPremium } = useSubscription();
  const toast = useToast();
  const [day, setDay] = useState<DayKey>("mon");
  const [busy, setBusy] = useState(false);
  const [menuFor, setMenuFor] = useState<Shift | null>(null);
  const [replaceFor, setReplaceFor] = useState<Shift | null>(null);
  const [editing, setEditing] = useState<{ shift: Shift | null; day: DayKey; blockId: string } | null>(null);

  const cov = useMemo(() => coverage(employees, shifts, requirements), [employees, shifts, requirements]);
  const insights = useMemo(() => analyze(employees, shifts, requirements), [employees, shifts, requirements]);
  const totalHours = employees.reduce((n, e) => n + hoursFor(e.id, shifts), 0);
  const shortSlots = cov.filter((c) => c.assigned < c.required).length;
  const showShort = shifts.length > 0 && unlocks("shortageAlerts");

  if (!user) return <SignInCard title={t("shiftManagement")} />;

  const run = async () => {
    if (!requirePremium("autoSchedule")) return;
    setBusy(true);
    try {
      const res = await generateSchedule({ employees, requirements, blocks: BLOCKS });
      wf.setShifts(res.shifts);
      toast(t("scheduleGenerated", { n: res.shifts.length }), "success");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const nameOf = (id: string) => employees.find((e) => e.id === id)?.name.split(" ")[0] ?? "";

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <Card style={{ gap: 10 }}>
          <Row gap={6} wrap>
            <Badge label={t("shiftsN", { n: shifts.length })} />
            <Badge label={t("labourHours", { n: totalHours })} />
            {shifts.length > 0 && <Badge tone={shortSlots ? "destructive" : "success"} label={shortSlots ? t("understaffedN", { n: shortSlots }) : t("fullyStaffed")} />}
          </Row>
          <Button size="lg" icon={Sparkles} loading={busy} title={busy ? t("optimizing") : t("generateSchedule") + (isPremium ? "" : " · Growth")} onPress={run} />
          {shifts.length > 0 && <Button variant="outline" size="sm" icon={RotateCcw} title={t("clear")} onPress={() => { wf.clearShifts(); toast(t("rosterCleared")); }} />}
        </Card>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {DAYS.map((d) => {
            const dayShort = cov.filter((c) => c.day === d.key && c.assigned < c.required).length;
            const active = day === d.key;
            return (
              <Pressable key={d.key} onPress={() => setDay(d.key)} style={{ width: 52, paddingVertical: 10, borderRadius: radius.lg, alignItems: "center", borderWidth: 1, borderColor: active ? colors.brand : colors.border, backgroundColor: active ? colors.brand : colors.card }}>
                <Text style={{ fontWeight: "700", color: active ? "#fff" : colors.foreground }}>{L.dayShort(d.key)}</Text>
                {showShort && dayShort > 0 ? <View style={{ marginTop: 4, width: 6, height: 6, borderRadius: 3, backgroundColor: active ? "#fff" : colors.destructive }} /> : <View style={{ height: 10 }} />}
              </Pressable>
            );
          })}
        </ScrollView>

        {BLOCKS.map((b) => {
          const c = cov.find((x) => x.day === day && x.blockId === b.id);
          const here = shifts.filter((s) => s.day === day && s.blockId === b.id);
          const short = !!c && c.assigned < c.required;
          return (
            <Card key={b.id} style={[{ gap: 10 }, short && showShort && { borderColor: "#f6c2c2", backgroundColor: "#fffafa" }]}>
              <Row style={{ justifyContent: "space-between" }}>
                <View>
                  <Text style={{ fontWeight: "700", fontSize: 15, color: colors.foreground }}>{L.blockName(b.id)}</Text>
                  <P small muted>{L.range(b.id)}</P>
                </View>
                <Row gap={6}>
                  {c?.requiredRole && <Badge tone={c.roleMissing && shifts.length ? "warning" : "muted"} label={L.role(c.requiredRole)} />}
                  <Badge tone={short && showShort ? "destructive" : "outline"} label={`${c?.assigned ?? 0}/${c?.required ?? 0}`} />
                </Row>
              </Row>
              <Row wrap gap={6}>
                {here.map((s) => {
                  const e = employees.find((x) => x.id === s.employeeId);
                  if (!e) return null;
                  return (
                    <Pressable key={s.id} onPress={() => setMenuFor(s)} style={{ flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 4, paddingLeft: 4, paddingRight: 10, backgroundColor: colors.card }}>
                      <StaffAvatar e={e} size={24} />
                      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.foreground }}>{e.name.split(" ")[0]}</Text>
                      <Text style={{ fontSize: 11, color: colors.mutedForeground }}>{L.role(e.role)}</Text>
                    </Pressable>
                  );
                })}
                <Pressable onPress={() => setEditing({ shift: null, day, blockId: b.id })} style={{ flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderStyle: "dashed", borderColor: colors.input, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 10 }}>
                  <Plus size={13} color={colors.mutedForeground} />
                  <Text style={{ fontSize: 12.5, color: colors.mutedForeground }}>{t("assign")}</Text>
                </Pressable>
              </Row>
              {short && showShort && <Text style={{ fontSize: 12, fontWeight: "700", color: colors.destructive }}>{t("staffShortage", { n: (c?.required ?? 0) - (c?.assigned ?? 0) })}</Text>}
            </Card>
          );
        })}

        <PremiumLock locked={!unlocks("shortageAlerts")} label={t("unlockInsights")} onUnlock={() => requirePremium("shortageAlerts")}>
          <Card style={{ gap: 10 }}>
            <Row gap={6}><Sparkles size={16} color={colors.brand} /><Text style={{ fontWeight: "700", color: colors.foreground }}>{t("scheduleInsights")}</Text></Row>
            {shifts.length === 0 ? <P small muted>{t("insightsEmpty")}</P> : insights.map((i) => <InsightRow key={i.id} i={i} />)}
          </Card>
        </PremiumLock>

        <Card style={{ gap: 10 }}>
          <Text style={{ fontWeight: "700", color: colors.foreground }}>{t("hoursByEmployee")}</Text>
          {employees.map((e) => {
            const h = hoursFor(e.id, shifts);
            return (
              <Row key={e.id} gap={8}>
                <StaffAvatar e={e} size={24} />
                <Text style={{ width: 64, fontSize: 12.5, color: colors.foreground }} numberOfLines={1}>{e.name.split(" ")[0]}</Text>
                <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.muted, overflow: "hidden" }}>
                  <View style={{ width: `${Math.min(100, (h / e.maxWeeklyHours) * 100)}%`, height: 6, backgroundColor: h >= e.maxWeeklyHours ? colors.destructive : colors.brand }} />
                </View>
                <Text style={{ width: 52, textAlign: "right", fontSize: 12, color: colors.mutedForeground }}>{h}/{e.maxWeeklyHours}h</Text>
              </Row>
            );
          })}
        </Card>
        <Notice tone="info">{t("demoNote")}</Notice>
      </ScrollView>

      {/* Shift actions */}
      <Sheet visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor ? `${nameOf(menuFor.employeeId)} · ${L.dayName(menuFor.day)} ${L.range(menuFor.blockId)}` : ""}>
        <Button variant="outline" icon={Pencil} title={t("editShift")} onPress={() => { const s = menuFor!; setMenuFor(null); setEditing({ shift: s, day: s.day, blockId: s.blockId }); }} />
        <Button variant="outline" icon={UserRoundSearch} title={t("findReplacement")} onPress={() => { const s = menuFor!; setMenuFor(null); requirePremium("replacements", () => setReplaceFor(s)); }} />
        <Button variant="outline" icon={Trash2} title={t("removeShift")} onPress={() => { const s = menuFor!; wf.removeShift(s.id); setMenuFor(null); toast(t("removedFromShift", { name: nameOf(s.employeeId) })); }} />
      </Sheet>

      {replaceFor && <ReplacementSheet shift={replaceFor} onClose={() => setReplaceFor(null)} />}
      {editing && <ShiftSheet init={editing} onClose={() => setEditing(null)} />}
    </View>
  );
}

function InsightRow({ i }: { i: Insight }) {
  const L = useWorkforceLabels();
  const text = L.insight(i);
  const Icon = { critical: AlertTriangle, warning: Ban, info: Info, success: CheckCircle2 }[i.level];
  const tone = { critical: [colors.destructive, colors.destructiveSoft], warning: [colors.warningForeground, colors.warningSoft], info: [colors.brand, colors.accent], success: ["#0b7a48", colors.successSoft] }[i.level];
  return (
    <Row gap={10} style={{ alignItems: "flex-start", borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: 10 }}>
      <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: tone[1], alignItems: "center", justifyContent: "center" }}><Icon size={14} color={tone[0]} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, fontWeight: "600", color: colors.foreground }}>{text.title}</Text>
        {"detail" in text && text.detail ? <P small muted>{text.detail}</P> : null}
      </View>
    </Row>
  );
}

function ReplacementSheet({ shift, onClose }: { shift: Shift; onClose: () => void }) {
  const { t } = useT();
  const L = useWorkforceLabels();
  const wf = useWorkforce();
  const toast = useToast();
  const current = wf.employees.find((e) => e.id === shift.employeeId);
  const recs = replacementsFor(shift, wf.employees, wf.shifts);
  return (
    <Sheet visible onClose={onClose} title={t("recommendedReplacements")}>
      <P small muted>{t("forSlot", { name: current?.name ?? "", slot: `${L.dayName(shift.day)} ${L.range(shift.blockId)}` })}</P>
      {recs.length === 0 && <Notice>{t("noReplacements")}</Notice>}
      {recs.map((r, idx) => (
        <Row key={r.employee.id} gap={10} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: 12 }}>
          <Text style={{ width: 14, fontWeight: "700", color: colors.mutedForeground }}>{idx + 1}</Text>
          <StaffAvatar e={r.employee} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontWeight: "600", color: colors.foreground }}>{r.employee.name}</Text>
            <Row gap={4} wrap>
              <Badge tone="success" label={t("available")} />
              <Badge label={t("weeklyHoursN", { n: r.hours })} />
              {r.sameRole && <Badge tone="brand" label={t("sameRole")} />}
            </Row>
          </View>
          <Button size="sm" title={t("assign")} onPress={() => { wf.updateShift(shift.id, { employeeId: r.employee.id }); toast(t("assigned", { name: r.employee.name }), "success"); onClose(); }} />
        </Row>
      ))}
    </Sheet>
  );
}

function ShiftSheet({ init, onClose }: { init: { shift: Shift | null; day: DayKey; blockId: string }; onClose: () => void }) {
  const { t } = useT();
  const L = useWorkforceLabels();
  const wf = useWorkforce();
  const toast = useToast();
  const [day, setDay] = useState<DayKey>(init.day);
  const [blockId, setBlockId] = useState(init.blockId);
  const [employeeId, setEmployeeId] = useState(init.shift?.employeeId ?? "");
  const save = () => {
    if (!employeeId) return toast(t("chooseEmployee"), "error");
    const dup = wf.shifts.some((s) => s.id !== init.shift?.id && s.employeeId === employeeId && s.day === day && s.blockId === blockId);
    if (dup) return toast(t("alreadyInSlot"), "error");
    if (init.shift) wf.updateShift(init.shift.id, { day, blockId, employeeId });
    else wf.addShift({ day, blockId, employeeId });
    toast(init.shift ? t("shiftUpdated") : t("shiftAssigned"), "success");
    onClose();
  };
  return (
    <Sheet visible onClose={onClose} title={init.shift ? t("editShift") : t("assignShift")}>
      <Select label={t("day")} value={day} onChange={setDay} options={DAYS.map((d) => ({ value: d.key, label: L.dayName(d.key) }))} />
      <Select label={t("time")} value={blockId} onChange={setBlockId} options={BLOCKS.map((b) => ({ value: b.id, label: `${L.blockName(b.id)} ${L.range(b.id)}` }))} />
      <Select
        label={t("employee")}
        value={employeeId}
        onChange={setEmployeeId}
        placeholder={t("chooseEmployee")}
        options={wf.employees.map((e) => ({
          value: e.id,
          label: `${e.name} — ${L.role(e.role)}${isAvailable(e, day, blockId) ? "" : ` (${t("unavailable")})`} • ${hoursFor(e.id, wf.shifts)}h`,
        }))}
      />
      <Row gap={8}>
        <Button variant="outline" title={t("cancel")} onPress={onClose} style={{ flex: 1 }} />
        <Button title={t("save")} onPress={save} style={{ flex: 1 }} />
      </Row>
    </Sheet>
  );
}
