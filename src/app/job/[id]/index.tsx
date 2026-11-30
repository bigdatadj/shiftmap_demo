// Job detail (web: src/routes/jobs.$jobId.index.tsx)
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Bookmark, Briefcase, CheckCircle2, Clock, DollarSign, FileText, Flag, Globe, MapPin, ShieldAlert, ShieldCheck, Sparkles, Zap } from "lucide-react-native";
import { useEffect } from "react";
import { Linking, Pressable, View } from "react-native";
import { Text } from "@/components/Text";
import { JobMap } from "@/components/JobMap";
import { payText } from "@/components/JobCard";
import { useToast } from "@/components/toast";
import { Badge, Button, Card, H1, H3, Loading, Notice, P, Row, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import type { PremiumFeature } from "@/lib/domain";
import { useT, type TKey } from "@/lib/i18n";
import { fetchJobById, fetchSavedJobIds, setSaved } from "@/lib/jobs-api";
import { useLocation } from "@/lib/location";
import { useRecentJobs } from "@/lib/recent-jobs";
import { useSubscription } from "@/lib/subscription";
import { colors } from "@/lib/theme";

const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? "support@example.com";
const QUESTIONS: TKey[] = ["q1", "q2", "q3", "q4", "q5", "q6", "q7"];

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, cat, emp, shiftL, spec } = useT();
  const { user, isSeeker, isEmployer } = useAuth();
  const { requireAuth, requirePremium, unlocks, planName } = useSubscription();
  const { distanceKm } = useLocation();
  const toast = useToast();
  const qc = useQueryClient();
  const { data: job, isLoading } = useQuery({ queryKey: ["job", id], queryFn: () => fetchJobById(id) });
  const { recordView } = useRecentJobs();
  const viewedId = job?.status === "Active" ? job.id : null;
  useEffect(() => {
    if (viewedId) recordView(viewedId);
  }, [viewedId, recordView]);
  const { data: savedIds = [] } = useQuery({ queryKey: ["saved-ids", user?.id], enabled: !!user && isSeeker, queryFn: () => fetchSavedJobIds(user!.id) });
  const saved = !!job && savedIds.includes(job.id);

  if (isLoading) return <Loading />;
  if (!job) {
    return (
      <Screen>
        <Card style={{ alignItems: "center", gap: 8 }}>
          <H1>{t("jobNotFound")}</H1>
          <P muted>{t("jobNotFoundBody")}</P>
          <Button title={t("backToJobs")} onPress={() => router.replace("/jobs")} />
        </Card>
      </Screen>
    );
  }

  const km = distanceKm(job);
  const toggleSave = () => requireAuth("save", async () => {
    try {
      await setSaved(user!.id, job.id, !saved);
      await qc.invalidateQueries({ queryKey: ["saved-ids"] });
      await qc.invalidateQueries({ queryKey: ["saved-jobs"] });
      if (!saved) toast(t("saved"), "success");
    } catch {
      toast(t("somethingWrong"), "error");
    }
  });
  const premium = (f: PremiumFeature) => {
    if (requirePremium(f) && unlocks(f)) toast(t("comingSoonPremium", { plan: planName }));
  };
  const report = () => {
    const subject = encodeURIComponent(`Report job ${job.id}`);
    void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}`).catch(() => toast(t("reportSent")));
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: job.business }} />
      <Card style={{ gap: 8 }}>
        <Row wrap gap={5}>
          <Badge tone="accent" label={cat(job.category)} />
          <Badge label={emp(job.employmentType)} />
          {job.noExperience && <Badge label={t("badgeNoExperience")} />}
          {job.weekendAvailable && <Badge label={t("badgeWeekend")} />}
          {job.hiringToday && <Badge tone="warning" icon={Zap} label={t("badgeHiringToday")} />}
          {job.verifiedBusiness && <Badge icon={ShieldCheck} label={t("badgeVerifiedBusiness")} />}
        </Row>
        <H1>{job.title}</H1>
        <P muted style={{ fontSize: 16 }}>{job.business}</P>
        <View style={{ gap: 6, marginTop: 4 }}>
          <Meta icon={MapPin} text={`${job.suburb}, ${job.state} ${job.postcode}${km !== null ? ` • ${t("kmAway", { km })}` : ""}`} />
          <Meta icon={DollarSign} text={`${payText(job)}${t("perHour")}`} />
          <Meta icon={Briefcase} text={emp(job.employmentType)} />
          <Meta icon={Clock} text={job.shiftTimes.map(shiftL).join(", ")} />
        </View>
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={{ fontSize: 12, fontWeight: "600", color: colors.mutedForeground }}>{t("hourlyPay").toUpperCase()}</Text>
        <Text style={{ fontSize: 30, fontWeight: "800", color: colors.brand }}>{payText(job)}</Text>
        {!isEmployer && (
          <Button size="lg" title={t("applyNow")} onPress={() => requireAuth("apply", () => router.push(`/job/${job.id}/apply`))} />
        )}
        {!isEmployer && (
          <Button variant="outline" icon={Bookmark} title={saved ? t("saved") : t("saveJob")} onPress={toggleSave} />
        )}
        <Button variant="ghost" icon={Flag} title={t("reportJob")} onPress={report} />
      </Card>

      {job.visaExtensionPossible && (
        <Notice tone="brand" icon={Globe}>
          <Text style={{ fontSize: 13.5, lineHeight: 19, color: colors.foreground }}>
            <Text style={{ fontWeight: "700" }}>{t("visaNoticeTitle")} </Text>
            {t("visaNoticeBody")}
            {job.specifiedWorkType ? ` ${t("visaClaimed", { type: spec(job.specifiedWorkType) })}` : ""}
          </Text>
        </Notice>
      )}

      <Card style={{ gap: 8 }}>
        <H3>{t("aboutRole")}</H3>
        <P muted>{job.description}</P>
        <H3 style={{ marginTop: 8 }}>{t("schedule")}</H3>
        <P muted>{job.schedule}</P>
        {job.requirements.length > 0 && <H3 style={{ marginTop: 8 }}>{t("requirements")}</H3>}
        {job.requirements.map((r) => <Bullet key={r} text={r} color={colors.success} />)}
        {job.benefits.length > 0 && <H3 style={{ marginTop: 8 }}>{t("benefits")}</H3>}
        {job.benefits.map((b) => <Bullet key={b} text={b} color={colors.brand} />)}
      </Card>

      <Card style={{ gap: 8 }}>
        <H3>{t("questionsTitle")}</H3>
        {QUESTIONS.map((q) => (
          <Row key={q} gap={8} style={{ alignItems: "flex-start" }}>
            <FileText size={15} color={colors.brand} style={{ marginTop: 2 }} />
            <P muted style={{ flex: 1 }}>{t(q)}</P>
          </Row>
        ))}
      </Card>

      {!isEmployer && (
        <Card style={{ gap: 8 }}>
          <Row gap={6}><Sparkles size={16} color={colors.brand} /><H3>{t("getHiredFaster")}</H3></Row>
          {([["interviewPrep", "aiInterview"], ["resumeFeedback", "aiResume"], ["priorityAlerts", "priorityAlerts"]] as const).map(([f, label]) => (
            <Pressable key={f} onPress={() => premium(f)} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12 }}>
              <Text style={{ fontSize: 14, color: colors.foreground }}>{t(label)}</Text>
              <Badge tone="brand" label="Plus" />
            </Pressable>
          ))}
        </Card>
      )}

      <Notice tone="warning" icon={ShieldAlert}>
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 13.5, lineHeight: 19, color: colors.warningForeground }}>
            <Text style={{ fontWeight: "700" }}>{t("safetyTitle")} </Text>{t("safetyBody")}
          </Text>
          <Pressable onPress={() => Linking.openURL("https://www.fairwork.gov.au")}><Text style={{ fontWeight: "700", textDecorationLine: "underline", color: colors.warningForeground }}>{t("fairWork")}</Text></Pressable>
        </View>
      </Notice>

      {(job.latitude !== 0 || job.longitude !== 0) && (
        <View style={{ gap: 6 }}>
          <JobMap jobs={[job]} activeId={job.id} onSelect={() => {}} style={{ height: 200 }} showLocate={false} />
          <P small muted>{job.suburb}, {job.state} {job.postcode}</P>
        </View>
      )}
      {!user && <View style={{ height: 8 }} />}
    </Screen>
  );
}

function Meta({ icon: Icon, text }: { icon: typeof MapPin; text: string }) {
  return (
    <Row gap={6}>
      <Icon size={15} color={colors.mutedForeground} />
      <P muted style={{ flex: 1 }}>{text}</P>
    </Row>
  );
}

function Bullet({ text, color }: { text: string; color: string }) {
  return (
    <Row gap={8} style={{ alignItems: "flex-start" }}>
      <CheckCircle2 size={16} color={color} style={{ marginTop: 2 }} />
      <P muted style={{ flex: 1 }}>{text}</P>
    </Row>
  );
}
