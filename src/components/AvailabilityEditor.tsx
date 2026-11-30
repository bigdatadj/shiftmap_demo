// Per-day availability editor (web: src/components/workforce/AvailabilityEditor.tsx)
import { Switch, View } from "react-native";
import { Text } from "./Text";
import { useWorkforceLabels } from "@/lib/workforce/labels";
import { DAYS, fmtHour, type Availability } from "@/lib/workforce/types";
import { useT } from "@/lib/i18n";
import { colors } from "@/lib/theme";
import { Row, Select } from "./ui";

const HOURS = Array.from({ length: 17 }, (_, i) => 6 + i); // 06:00–22:00

export function AvailabilityEditor({ value, onChange }: { value: Availability; onChange: (a: Availability) => void }) {
  const { t } = useT();
  const L = useWorkforceLabels();
  return (
    <View style={{ gap: 8 }}>
      {DAYS.map((d) => {
        const a = value[d.key];
        return (
          <Row key={d.key} gap={8} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 10 }}>
            <Text style={{ width: 52, fontWeight: "700", color: colors.foreground }}>{L.dayShort(d.key)}</Text>
            <Switch
              value={!!a}
              onValueChange={(on) => onChange({ ...value, [d.key]: on ? { start: 9, end: 17 } : null })}
              trackColor={{ true: colors.brand, false: colors.input }}
            />
            {a ? (
              <Row gap={6} style={{ flex: 1 }}>
                <View style={{ flex: 1 }}>
                  <Select compact value={String(a.start)} onChange={(v) => onChange({ ...value, [d.key]: { start: Number(v), end: Math.max(Number(v) + 1, a.end) } })}
                    options={HOURS.slice(0, -1).map((h) => ({ value: String(h), label: fmtHour(h) }))} />
                </View>
                <Text style={{ color: colors.mutedForeground }}>–</Text>
                <View style={{ flex: 1 }}>
                  <Select compact value={String(a.end)} onChange={(v) => onChange({ ...value, [d.key]: { start: Math.min(a.start, Number(v) - 1), end: Number(v) } })}
                    options={HOURS.slice(1).map((h) => ({ value: String(h), label: fmtHour(h) }))} />
                </View>
              </Row>
            ) : (
              <Text style={{ flex: 1, color: colors.mutedForeground }}>{t("dayOff")}</Text>
            )}
          </Row>
        );
      })}
    </View>
  );
}
