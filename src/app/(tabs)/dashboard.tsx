// Employer dashboard (web: src/routes/employer.index.tsx + DashboardWorkforce)
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Briefcase, CalendarClock, Clock, Plus, Users } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SignInCard } from "@/components/common";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, Divider, H2, Loading, P, Row, Stat } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { statusTone, type Job } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { fetchMyJobs, jobErrorCode, setJobStatus } from "@/lib/jobs-api";
import { useSubscription } from "@/lib/subscription";
import { colors } from "@/lib/theme";
import { coverage, hoursFor } from "@/lib/workforce/scheduler";
import { useWorkforce } from "@/lib/workforce/store";

export default function Dashboard() {
  const { t, jobStatus, emp } = useT();
  const { user, isEmployer } = useAuth();
  const { plan, openPaywall } = useSubscription();
  const toast = useToast();
  const qc = useQueryClient();
  const wf = useWorkforce();
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data: jobs = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["jobs", "mine", user?.id],
    queryFn: () => fetchMyJobs(user!.id),
    enabled: !!user && isEmployer,
  });

  const active = jobs.filter((j) => j.status === "Active").length;
  const pending = jobs.filter((j) => j.status === "Pending").length;
  const totalApps = jobs.reduce((n, j) => n + j.applications, 0);
  const openCount = active + pending;
  const limit = plan.activeJobLimit || 1;

  const cov = useMemo(() => coverage(wf.employees, wf.shifts, wf.requirements), [wf.employees, wf.shifts, wf.requirements]);
  const short = cov.filter((c) => c.assigned < c.required).length;
  const totalHours = wf.employees.reduce((n, e) => n + hoursFor(e.id, wf.shifts), 0);

  if (!user) return <SignInCard title={t("onlyEmployers")} />;
  if (isLoading) return <Loading />;

  const toggle = (j: Job) => {
    const next = j.status === "Closed" ? "Pending" : "Closed";
    const run = async () => {
      setBusyId(j.id);
      try {
        await setJobStatus(j.id, next);
        await qc.invalidateQueries({ queryKey: ["jobs"] });
      } catch (e) {
        if (jobErrorCode(e) === "limit") openPaywall("extraJobs");
        else toast(t("somethingWrong"), "error");
      } finally {
        setBusyId(null);
      }
    };
    if (next === "Closed") Alert.alert(t("closeJob"), t("closeJobConfirm"), [{ text: t("cancel"), style: "cancel" }, { text: t("closeJob"), style: "destructive", onPress: run }]);
    else void run();
  };

  const post = () => (openCount >= limit ? openPaywall("extraJobs") : router.push("/employer/new"));

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      <Row style={{ justifyContent: "space-between" }}>
        <P muted style={{ flex: 1 }}>{t("employerDashboardSub")}</P>
        <Button size="sm" icon={Plus} title={t("postJob")} onPress={post} />
      </Row>

      <Pressable onPress={() => router.push("/shifts")}>
        <Card style={{ gap: 8 }}>
          <Row style={{ justifyContent: "space-between" }}>
            <Row gap={8}><CalendarClock size={18} color={colors.brand} /><Text style={{ fontWeight: "700", fontSize: 15, color: colors.foreground }}>{t("workforce")}</Text></Row>
            <Badge tone={short && wf.shifts.length ? "destructive" : "success"} label={short && wf.shifts.length ? t("understaffedN", { n: short }) : t("fullyStaffed")} />
          </Row>
          <Row gap={6} wrap>
            <Badge label={t("employeesN", { n: wf.employees.length })} />
            <Badge label={t("shiftsN", { n: wf.shifts.length })} />
            <Badge label={t("labourHours", { n: totalHours })} />
          </Row>
        </Card>
      </Pressable>

      <H2 style={{ marginTop: 4 }}>{t("hiring")}</H2>
      <Row gap={10}>
        <Stat icon={Briefcase} label={t("activeJobs")} value={active} />
        <Stat icon={Users} label={t("totalApplications")} value={totalApps} />
        <Stat icon={Clock} label={t("awaitingReview")} value={pending} />
      </Row>
      <Pressable onPress={() => openPaywall()}>
        <P small muted>{t("jobLimit", { used: openCount, limit, plan: plan.name })} ›</P>
      </Pressable>

      <Card style={{ padding: 0, overflow: "hidden" }}>
        <Row style={{ justifyContent: "space-between", padding: 16 }}>
          <Text style={{ fontWeight: "700", fontSize: 16, color: colors.foreground }}>{t("yourJobPosts")}</Text>
          <P small muted>{t("totalN", { n: jobs.length })}</P>
        </Row>
        <Divider />
        {jobs.length === 0 && (
          <View style={{ padding: 24, alignItems: "center", gap: 10 }}>
            <P muted>{t("noJobPosts")}</P>
            <Button size="sm" variant="soft" title={t("postFirstShift")} onPress={post} />
          </View>
        )}
        {jobs.map((j, i) => (
          <View key={j.id}>
            {i > 0 && <Divider />}
            <Pressable onPress={() => router.push(`/job/${j.id}`)} style={{ padding: 16, gap: 6 }}>
              <Row style={{ justifyContent: "space-between" }} gap={10}>
                <Text numberOfLines={1} style={{ flex: 1, fontWeight: "600", fontSize: 15, color: colors.foreground }}>{j.title}</Text>
                <Badge tone={statusTone(j.status)} label={jobStatus(j.status)} />
              </Row>
              <P small muted numberOfLines={1}>
                {j.suburb}, {j.state} • {emp(j.employmentType)} • {t("totalApplications")} {j.applications} • {j.postedDaysAgo === 0 ? t("today") : t("daysAgo", { n: j.postedDaysAgo })}
              </P>
              {(j.status === "Active" || j.status === "Pending" || j.status === "Closed") && (
                <Row>
                  <Button size="sm" variant="outline" loading={busyId === j.id} title={j.status === "Closed" ? t("reopenJob") : t("closeJob")} onPress={() => toggle(j)} />
                </Row>
              )}
            </Pressable>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}
