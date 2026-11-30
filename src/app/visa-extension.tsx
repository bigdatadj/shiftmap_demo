// Visa extension jobs (web: src/routes/visa-extension-jobs.tsx)
import { useQuery } from "@tanstack/react-query";
import { Stack, router } from "expo-router";
import { AlertTriangle, BedDouble, Bus, CheckCircle2, Globe, MapPin, ShieldCheck } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "@/components/Text";
import { JobMap } from "@/components/JobMap";
import { payText } from "@/components/JobCard";
import { Badge, Button, Card, Chip, H1, H2, Loading, Notice, P, Row, Screen, Select } from "@/components/ui";
import { SPECIFIED_WORK_TYPES, type Job, type JobCategory, type SpecifiedWorkType } from "@/lib/domain";
import { useT, type TKey } from "@/lib/i18n";
import { fetchActiveJobs } from "@/lib/jobs-api";
import { supabaseConfigured } from "@/lib/supabase";
import { colors } from "@/lib/theme";

const INDUSTRIES: JobCategory[] = ["Farm Work", "Packing Shed", "Hotel", "Restaurants", "Bars", "Tourism", "Resort", "Construction", "Cleaning"];
const GUIDE: { icon: string; t: TKey; b: TKey }[] = [
  { icon: "🛂", t: "g1t", b: "g1b" }, { icon: "📅", t: "g2t", b: "g2b" }, { icon: "🏆", t: "g3t", b: "g3b" },
  { icon: "🏗️", t: "g4t", b: "g4b" }, { icon: "📮", t: "g5t", b: "g5b" }, { icon: "🧾", t: "g6t", b: "g6b" }, { icon: "❓", t: "g7t", b: "g7b" },
];
const CHECKLIST: TKey[] = ["c1", "c2", "c3", "c4", "c5", "c6"];

export default function VisaExtension() {
  const { t, cat, spec } = useT();
  const { data: jobs = [], isLoading } = useQuery({ queryKey: ["jobs", "active"], queryFn: fetchActiveJobs, enabled: supabaseConfigured });
  const all = useMemo(() => jobs.filter((j) => j.visaExtensionPossible), [jobs]);
  const [state, setState] = useState("All");
  const [industry, setIndustry] = useState<JobCategory | "All">("All");
  const [specType, setSpecType] = useState<SpecifiedWorkType | "All">("All");
  const [minPay, setMinPay] = useState("0");
  const [flags, setFlags] = useState({ accom: false, transport: false, noExp: false, d88: false, m6: false });
  const states = Array.from(new Set(all.map((j) => j.state))).sort();

  const filtered = all.filter((j) => {
    if (state !== "All" && j.state !== state) return false;
    if (industry !== "All" && j.category !== industry) return false;
    if (specType !== "All" && j.specifiedWorkType !== specType) return false;
    if (flags.accom && !j.accommodationAvailable) return false;
    if (flags.transport && !j.transportAvailable) return false;
    if (flags.noExp && !j.noExperience) return false;
    if (flags.d88 && !j.daysPossible88) return false;
    if (flags.m6 && !j.monthsPossible6) return false;
    if (j.payMin < Number(minPay)) return false;
    return true;
  });
  const flip = (k: keyof typeof flags) => setFlags({ ...flags, [k]: !flags[k] });

  return (
    <Screen padded={false}>
      <Stack.Screen options={{ title: t("visaExtensionJobs") }} />
      <View style={{ padding: 16, gap: 8, backgroundColor: colors.accent, borderBottomWidth: 1, borderColor: colors.border }}>
        <Row gap={6}><Globe size={15} color={colors.brand} /><Text style={{ fontSize: 12, fontWeight: "700", color: colors.brand }}>{t("whm").toUpperCase()}</Text></Row>
        <H1>{t("visaTitle")}</H1>
        <P muted>{t("visaSub")}</P>
      </View>

      <View style={{ padding: 16, gap: 8 }}>
        <Row gap={8}>
          <View style={{ flex: 1 }}><Select compact label={t("state")} value={state} onChange={setState} options={["All", ...states].map((s) => ({ value: s, label: s === "All" ? t("all") : s }))} /></View>
          <View style={{ flex: 1 }}><Select compact label="$" value={minPay} onChange={setMinPay} options={["0", "25", "28", "30", "35"].map((s) => ({ value: s, label: s === "0" ? t("all") : `${s}+` }))} /></View>
        </Row>
        <Select compact label={t("industry")} value={industry} onChange={setIndustry} options={[{ value: "All" as const, label: t("all") }, ...INDUSTRIES.map((c) => ({ value: c, label: cat(c) }))]} />
        <Select compact label={t("specifiedWork")} value={specType} onChange={setSpecType} options={[{ value: "All" as const, label: t("all") }, ...SPECIFIED_WORK_TYPES.map((s) => ({ value: s, label: spec(s) }))]} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Chip label={t("badgeAccommodation")} active={flags.accom} onPress={() => flip("accom")} />
          <Chip label={t("badgeTransport")} active={flags.transport} onPress={() => flip("transport")} />
          <Chip label={t("badgeNoExperience")} active={flags.noExp} onPress={() => flip("noExp")} />
          <Chip label={t("badge88")} active={flags.d88} onPress={() => flip("d88")} />
          <Chip label={t("badge6m")} active={flags.m6} onPress={() => flip("m6")} />
        </ScrollView>
      </View>

      <View style={{ paddingHorizontal: 16, gap: 12 }}>
        <View>
          <H2>{t("featuredVisa")}</H2>
          <P small muted>{t("rolesN", { n: filtered.length })}</P>
        </View>
        {isLoading ? <Loading /> : filtered.length === 0 ? <Notice>{t("noVisaJobs")}</Notice> : filtered.map((j) => <VisaJobCard key={j.id} job={j} />)}

        {filtered.length > 0 && (
          <>
            <H2 style={{ marginTop: 10 }}>{t("regionalMap")}</H2>
            <JobMap jobs={filtered} style={{ height: 320 }} />
          </>
        )}

        <H2 style={{ marginTop: 10 }}>{t("guide")}</H2>
        <P small muted>{t("guideSub")}</P>
        {GUIDE.map((g) => (
          <Card key={g.t} style={{ gap: 4 }}>
            <Text style={{ fontSize: 22 }}>{g.icon}</Text>
            <Text style={{ fontWeight: "700", fontSize: 15, color: colors.foreground }}>{t(g.t)}</Text>
            <P small muted>{t(g.b)}</P>
          </Card>
        ))}

        <H2 style={{ marginTop: 10 }}>{t("checklist")}</H2>
        <P small muted>{t("checklistSub")}</P>
        <Card style={{ gap: 8 }}>
          {CHECKLIST.map((c) => (
            <Row key={c} gap={8} style={{ alignItems: "flex-start" }}>
              <CheckCircle2 size={16} color={colors.success} style={{ marginTop: 2 }} />
              <P style={{ flex: 1 }}>{t(c)}</P>
            </Row>
          ))}
        </Card>

        <Notice tone="warning" icon={AlertTriangle}>{t("visaDisclaimer")}</Notice>
      </View>
    </Screen>
  );
}

function VisaJobCard({ job }: { job: Job }) {
  const { t, cat, spec } = useT();
  return (
    <Card style={{ gap: 6 }}>
      <Row wrap gap={5}>
        <Badge tone="brand" icon={Globe} label={t("badgeVisaExtensionPossible")} />
        {job.regionalArea && <Badge tone="success" label={t("badgeRegional")} />}
        {job.verifiedBusiness && <Badge icon={ShieldCheck} label={t("badgeVerified")} />}
      </Row>
      <Text style={{ fontSize: 17, fontWeight: "700", color: colors.foreground }}>{job.title}</Text>
      <P muted>{job.business}</P>
      <Row gap={4}><MapPin size={13} color={colors.mutedForeground} /><P small muted>{job.suburb}, {job.state} {job.postcode}</P></Row>
      <P small muted>{t("industry")}: {cat(job.category)}</P>
      {job.specifiedWorkType && <P small muted>{t("specifiedWork")}: {spec(job.specifiedWorkType)}</P>}
      <Text style={{ fontSize: 22, fontWeight: "800", color: colors.brand }}>{payText(job)}<Text style={{ fontSize: 12, color: colors.mutedForeground }}>{t("perHour")}</Text></Text>
      <Row wrap gap={5}>
        {job.accommodationAvailable && <Badge tone="muted" icon={BedDouble} label={t("badgeAccommodation")} />}
        {job.transportAvailable && <Badge tone="muted" icon={Bus} label={t("badgeTransport")} />}
        {job.daysPossible88 && <Badge tone="muted" label={t("badge88")} />}
        {job.monthsPossible6 && <Badge tone="muted" label={t("badge6m")} />}
      </Row>
      <Row gap={8} style={{ marginTop: 4 }}>
        <Button size="sm" variant="outline" title={t("checkEligibility")} onPress={() => router.push(`/job/${job.id}`)} style={{ flex: 1 }} />
        <Button size="sm" title={t("applyNow")} onPress={() => router.push(`/job/${job.id}/apply`)} style={{ flex: 1 }} />
      </Row>
    </Card>
  );
}
