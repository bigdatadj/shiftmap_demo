import { router } from "expo-router";
import { Briefcase, Clock, Globe, MapPin, ShieldCheck, Zap } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Job } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { useLocation } from "@/lib/location";
import { colors, radius, shadow } from "@/lib/theme";
import { Badge, Button, Row } from "./ui";

export function payText(job: Pick<Job, "payMin" | "payMax">) {
  return job.payMax > job.payMin ? `$${job.payMin}–$${job.payMax}` : `$${job.payMin}`;
}

export function JobBadges({ job, max = 6 }: { job: Job; max?: number }) {
  const { t, cat } = useT();
  const items = [
    <Badge key="c" tone="accent" label={cat(job.category)} />,
    job.hiringToday && <Badge key="h" tone="warning" icon={Zap} label={t("badgeHiringToday")} />,
    job.visaFriendly && <Badge key="v" tone="success" label={t("badgeVisaFriendly")} />,
    job.visaExtensionPossible && <Badge key="x" tone="brand" icon={Globe} label={t("badgeVisaExtension")} />,
    job.noExperience && <Badge key="n" label={t("badgeNoExperience")} />,
    job.verifiedBusiness && <Badge key="ver" tone="muted" icon={ShieldCheck} label={t("badgeVerified")} />,
  ].filter(Boolean);
  return <Row wrap gap={5}>{items.slice(0, max)}</Row>;
}

export function JobCard({ job, active, onPress }: { job: Job; active?: boolean; onPress?: () => void }) {
  const { t, emp, shiftL } = useT();
  const { distanceKm } = useLocation();
  const km = distanceKm(job);
  const open = onPress ?? (() => router.push(`/job/${job.id}`));
  return (
    <Pressable onPress={open} style={({ pressed }) => [styles.card, active && { borderColor: colors.brand }, pressed && { opacity: 0.92 }]}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <JobBadges job={job} max={4} />
          <Text numberOfLines={1} style={styles.title}>{job.title}</Text>
          <Text numberOfLines={1} style={styles.business}>{job.business}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.pay}>
            {payText(job)}
            <Text style={styles.perHour}>{t("perHour")}</Text>
          </Text>
          {km !== null && <Text style={styles.meta}>{t("kmAway", { km })}</Text>}
        </View>
      </View>
      <Row gap={14} wrap style={{ marginTop: 10 }}>
        <Meta icon={MapPin} text={`${job.suburb}, ${job.state}`} />
        <Meta icon={Briefcase} text={emp(job.employmentType)} />
        {job.shiftTimes[0] && <Meta icon={Clock} text={job.shiftTimes.map(shiftL).join(", ")} />}
      </Row>
      {job.tags.length > 0 && (
        <Row wrap gap={6} style={{ marginTop: 10 }}>
          {job.tags.slice(0, 3).map((tag) => (
            <View key={tag} style={styles.tag}><Text style={styles.tagText}>{tag}</Text></View>
          ))}
        </Row>
      )}
      <Row style={{ marginTop: 12, justifyContent: "space-between" }}>
        <Text style={styles.meta}>{job.postedDaysAgo === 0 ? t("postedToday") : t("postedDaysAgo", { n: job.postedDaysAgo })}</Text>
        <Button size="sm" title={t("apply")} onPress={() => router.push(`/job/${job.id}/apply`)} />
      </Row>
    </Pressable>
  );
}

function Meta({ icon: Icon, text }: { icon: typeof MapPin; text: string }) {
  return (
    <Row gap={4}>
      <Icon size={13} color={colors.mutedForeground} />
      <Text style={styles.meta} numberOfLines={1}>{text}</Text>
    </Row>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: 14, ...shadow.card },
  title: { fontSize: 16, fontWeight: "700", color: colors.foreground, marginTop: 2 },
  business: { fontSize: 13.5, color: colors.mutedForeground },
  pay: { fontSize: 17, fontWeight: "800", color: colors.brand },
  perHour: { fontSize: 11, fontWeight: "600", color: colors.mutedForeground },
  meta: { fontSize: 12, color: colors.mutedForeground },
  tag: { backgroundColor: colors.muted, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  tagText: { fontSize: 11, color: colors.mutedForeground },
});
