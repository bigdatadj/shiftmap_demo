// Job list card (채용공고). The whole card and its CTA both open the job detail.
// Badges: only facts the platform has checked (verified business). No "visa OK" style badges.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Bookmark, Briefcase, Clock, MapPin, ShieldCheck } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import { useAuth } from "@/lib/auth";
import type { Job } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { fetchSavedJobIds, setSaved } from "@/lib/jobs-api";
import { useLocation } from "@/lib/location";
import { useSubscription } from "@/lib/subscription";
import { colors, radius, shadow } from "@/lib/theme";
import { Text } from "./Text";
import { useToast } from "./toast";
import { Badge, Row } from "./ui";

export function payText(job: Pick<Job, "payMin" | "payMax">) {
  if (!(job.payMin > 0) && !(job.payMax > 0)) return "";
  return job.payMax > job.payMin ? `$${job.payMin}–$${job.payMax}` : `$${job.payMin}`;
}

/** Saved-job ids for the signed-in seeker (same cache key as the job detail screen). */
export function useSavedIds() {
  const { user, isSeeker } = useAuth();
  const { data = [] } = useQuery({ queryKey: ["saved-ids", user?.id], enabled: !!user && isSeeker, queryFn: () => fetchSavedJobIds(user!.id) });
  return data;
}

function ScrapButton({ job }: { job: Job }) {
  const { t } = useT();
  const { user, isSeeker } = useAuth();
  const { requireAuth } = useSubscription();
  const savedIds = useSavedIds();
  const qc = useQueryClient();
  const toast = useToast();
  if (user && !isSeeker) return null; // employers don't scrap jobs
  const saved = savedIds.includes(job.id);
  const toggle = () => requireAuth("save", async () => {
    try {
      await setSaved(user!.id, job.id, !saved);
      await qc.invalidateQueries({ queryKey: ["saved-ids"] });
      await qc.invalidateQueries({ queryKey: ["saved-jobs"] });
    } catch {
      toast(t("somethingWrong"), "error");
    }
  });
  return (
    <Pressable
      onPress={toggle}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={saved ? t("unscrapJob") : t("scrapJob")}
      accessibilityState={{ selected: saved }}
      style={styles.scrap}
    >
      <Bookmark size={20} color={saved ? colors.brand : colors.subtle} fill={saved ? colors.brand : "transparent"} />
    </Pressable>
  );
}

export function JobCard({ job, active }: { job: Job; active?: boolean }) {
  const { t, cat, emp, shiftL } = useT();
  const { distanceKm } = useLocation();
  const km = distanceKm(job);
  const open = () => router.push(`/job/${job.id}`);
  const pay = payText(job);
  const place = [job.suburb, job.state].filter(Boolean).join(", ");
  const when = [job.schedule, job.shiftTimes.map(shiftL).join(", ")].filter(Boolean).join(" · ");
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${job.title}, ${job.business}`}
      style={({ pressed }) => [styles.card, active && styles.active, pressed && { opacity: 0.94 }]}
    >
      <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <Row gap={6} wrap style={{ flex: 1 }}>
          <Text style={styles.category}>{cat(job.category)}</Text>
          {job.verifiedBusiness && <Badge tone="brand" icon={ShieldCheck} label={t("badgeVerified")} />}
        </Row>
        <ScrapButton job={job} />
      </Row>
      <Text numberOfLines={2} style={styles.title}>{job.title}</Text>
      <Text numberOfLines={1} style={styles.business}>{job.business}</Text>

      <Text style={styles.pay}>
        {pay ? (
          <>
            {pay}
            <Text style={styles.perHour}>{t("perHour")}</Text>
          </>
        ) : (
          t("payNegotiable")
        )}
      </Text>

      <View style={{ gap: 4, marginTop: 8 }}>
        <Meta icon={MapPin} text={km !== null ? `${place} · ${t("kmAway", { km })}` : place} />
        <Meta icon={Briefcase} text={emp(job.employmentType)} />
        {!!when && <Meta icon={Clock} text={when} />}
      </View>

      <Row style={{ marginTop: 12, justifyContent: "space-between" }}>
        <Text style={styles.posted}>{job.postedDaysAgo === 0 ? t("postedToday") : t("postedDaysAgo", { n: job.postedDaysAgo })}</Text>
        <Pressable onPress={open} accessibilityRole="button" hitSlop={6} style={styles.cta}>
          <Text style={styles.ctaText}>{t("viewDetails")}</Text>
        </Pressable>
      </Row>
    </Pressable>
  );
}

/** Compact card for horizontal lists (home 최신 채용공고). Tap → job detail. */
export function JobMiniCard({ job, width = 240 }: { job: Job; width?: number }) {
  const { t, cat } = useT();
  const pay = payText(job);
  return (
    <Pressable
      onPress={() => router.push(`/job/${job.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${job.title}, ${job.business}`}
      style={({ pressed }) => [styles.mini, { width }, pressed && { opacity: 0.94 }]}
    >
      <Row gap={6} wrap>
        <Text style={styles.category}>{cat(job.category)}</Text>
        {job.verifiedBusiness && <Badge tone="brand" icon={ShieldCheck} label={t("badgeVerified")} />}
      </Row>
      <Text numberOfLines={1} style={[styles.title, { fontSize: 16 }]}>{job.title}</Text>
      <Text numberOfLines={1} style={styles.business}>{job.business}</Text>
      <Text style={[styles.pay, { fontSize: 16 }]}>
        {pay ? (
          <>
            {pay}
            <Text style={styles.perHour}>{t("perHour")}</Text>
          </>
        ) : (
          t("payNegotiable")
        )}
      </Text>
      <View style={{ marginTop: 6 }}>
        <Meta icon={MapPin} text={[job.suburb, job.state].filter(Boolean).join(", ")} />
      </View>
    </Pressable>
  );
}

function Meta({ icon: Icon, text }: { icon: typeof MapPin; text: string }) {
  return (
    <Row gap={6}>
      <Icon size={14} color={colors.subtle} />
      <Text style={styles.meta} numberOfLines={1}>{text}</Text>
    </Row>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.xl, padding: 16, borderWidth: 1.5, borderColor: "transparent", ...shadow.card },
  active: { borderColor: colors.brand },
  mini: { backgroundColor: colors.card, borderRadius: radius.xl, padding: 16, ...shadow.card },
  category: { fontSize: 13, fontWeight: "600", color: colors.brandStrong },
  scrap: { padding: 2 },
  title: { fontSize: 17, fontWeight: "700", color: colors.foreground, marginTop: 6, letterSpacing: -0.2 },
  business: { fontSize: 14, color: colors.mutedForeground, marginTop: 2 },
  pay: { fontSize: 17, fontWeight: "700", color: colors.foreground, marginTop: 10 },
  perHour: { fontSize: 13, fontWeight: "500", color: colors.mutedForeground },
  meta: { fontSize: 13.5, color: colors.mutedForeground, flexShrink: 1 },
  posted: { fontSize: 12.5, color: colors.mutedForeground },
  cta: { backgroundColor: colors.accent, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 8 },
  ctaText: { fontSize: 13.5, fontWeight: "700", color: colors.brandStrong },
});
