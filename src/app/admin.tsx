// Moderation (web: src/routes/admin.tsx) — approve / reject job posts. Admin role only.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import { Briefcase, Check, FileCheck, ShieldAlert, Users, X } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/Text";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Divider, H2, Loading, P, Row, Screen, Stat } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { statusTone } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { fetchAllJobsForAdmin, setJobStatus } from "@/lib/jobs-api";
import { colors } from "@/lib/theme";

export default function Admin() {
  const { t, jobStatus } = useT();
  const { user, isAdmin, loading } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data: jobs = [], isLoading } = useQuery({ queryKey: ["jobs", "admin"], queryFn: fetchAllJobsForAdmin, enabled: !!user && isAdmin });

  if (loading) return <Loading />;
  if (!user || !isAdmin) {
    return (
      <Screen>
        <Card style={{ alignItems: "center", gap: 8, padding: 24 }}>
          <ShieldAlert size={28} color={colors.warningForeground} />
          <H2>{t("adminOnly")}</H2>
          <P muted style={{ textAlign: "center" }}>{t("adminOnlyBody")}</P>
        </Card>
      </Screen>
    );
  }

  const pending = jobs.filter((j) => j.status === "Pending");
  const active = jobs.filter((j) => j.status === "Active");
  const totalApps = jobs.reduce((n, j) => n + j.applications, 0);
  const sorted = [...pending, ...jobs.filter((j) => j.status !== "Pending")];

  const moderate = async (id: string, status: "Active" | "Rejected") => {
    setBusyId(id);
    try {
      await setJobStatus(id, status);
      await qc.invalidateQueries({ queryKey: ["jobs"] });
    } catch {
      toast(t("somethingWrong"), "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t("moderation") }} />
      <Row style={{ justifyContent: "space-between" }}>
        <P muted style={{ flex: 1 }}>{t("moderationSub")}</P>
        <Badge tone="warning" label={t("pendingN", { n: pending.length })} />
      </Row>
      <Row gap={10}>
        <Stat icon={Briefcase} label={t("totalJobs")} value={jobs.length} />
        <Stat icon={FileCheck} label={t("activeJobs")} value={active.length} />
        <Stat icon={Users} label={t("totalApplications")} value={totalApps} />
      </Row>
      {isLoading ? <Loading /> : (
        <Card style={{ padding: 0, overflow: "hidden" }}>
          {sorted.map((j, i) => (
            <View key={j.id}>
              {i > 0 && <Divider />}
              <View style={{ padding: 14, gap: 8 }}>
                <Pressable onPress={() => router.push(`/job/${j.id}`)}>
                  <Row style={{ justifyContent: "space-between" }} gap={8}>
                    <Text numberOfLines={1} style={{ flex: 1, fontWeight: "600", color: colors.foreground }}>{j.title}</Text>
                    <Badge tone={statusTone(j.status)} label={jobStatus(j.status)} />
                  </Row>
                  <P small muted>{j.business} · {j.suburb}, {j.state} · {t("totalApplications")} {j.applications}</P>
                </Pressable>
                <Row gap={8}>
                  {j.status !== "Active" && <Button size="sm" variant="outline" icon={Check} loading={busyId === j.id} title={t("approve")} onPress={() => moderate(j.id, "Active")} />}
                  {j.status !== "Rejected" && <Button size="sm" variant="outline" icon={X} loading={busyId === j.id} title={t("reject")} onPress={() => moderate(j.id, "Rejected")} />}
                </Row>
              </View>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
