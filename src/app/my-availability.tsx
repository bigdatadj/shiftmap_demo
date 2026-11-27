// Staff member's availability (web: src/routes/my-availability.tsx) — demo, device-local.
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { AvailabilityEditor } from "@/components/AvailabilityEditor";
import { useToast } from "@/components/toast";
import { Button, Notice, Screen, Select } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useWorkforceLabels } from "@/lib/workforce/labels";
import { EMPTY_AVAILABILITY } from "@/lib/workforce/seed";
import { useWorkforce } from "@/lib/workforce/store";
import type { Availability } from "@/lib/workforce/types";

export default function MyAvailability() {
  const { t } = useT();
  const L = useWorkforceLabels();
  const wf = useWorkforce();
  const toast = useToast();
  const me = wf.employees.find((e) => e.id === wf.currentEmployeeId) ?? wf.employees[0];
  const [value, setValue] = useState<Availability>(me?.availability ?? EMPTY_AVAILABILITY);
  useEffect(() => { if (me) setValue(me.availability); }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen>
      <Stack.Screen options={{ title: t("myAvailability") }} />
      <Select label={t("viewingAs")} value={me?.id ?? ""} onChange={wf.setCurrentEmployee} options={wf.employees.map((e) => ({ value: e.id, label: `${e.name} — ${L.role(e.role)}` }))} />
      <AvailabilityEditor value={value} onChange={setValue} />
      <Button title={t("save")} disabled={!me} onPress={() => { if (me) { wf.setAvailability(me.id, value); toast(t("availabilitySaved"), "success"); } }} />
      <Notice tone="info">{t("demoNote")}</Notice>
    </Screen>
  );
}
