// Job list card (채용공고). The whole card and its CTA both open the job detail.
// Badges: only facts the platform has checked (verified business). No "visa OK" style badges.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowRight, Bookmark, Briefcase, CalendarDays, Check, ChevronDown, ChevronRight, ChevronUp, Clock, MapPin, ShieldCheck } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useAuth } from "@/lib/auth";
import type { Job } from "@/lib/domain";
import { useT, type TKey } from "@/lib/i18n";
import { topReasons, type JobMatch, type Reason } from "@/lib/job-match";
import { fetchSavedJobIds, setSaved } from "@/lib/jobs-api";
import { useLocation } from "@/lib/location";
import { useSubscription } from "@/lib/subscription";
import { colors, radius, shadow } from "@/lib/theme";
import { Text } from "./Text";
import { useToast } from "./toast";
import { Badge, Row } from "./ui";

export function payText(job: Pick<Job, "payMin" | "payMax">) {
  if (!(job.payMin > 0) && !(job.payMax > 0)) return "";
  return job.payMax > job.payMin ? `$${job.payMin}–${job.payMax}` : `$${job.payMin}`;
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

export function JobCard({ job, active, match }: { job: Job; active?: boolean; match?: JobMatch<Job> }) {
  const { t, cat, emp, shiftL } = useT();
  const { distanceKm } = useLocation();
  const km = distanceKm(job);
  const open = () => router.push(`/job/${job.id}`);
  const place = [job.suburb, job.state].filter(Boolean).join(", ");
  const shifts = job.shiftTimes.map(shiftL).join("·");
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${job.title}, ${job.business}`}
      style={({ pressed }) => [styles.card, active && styles.active, pressed && { opacity: 0.95 }]}
    >
      <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
        <Row gap={6} wrap style={{ flex: 1 }}>
          <View style={styles.catPill}><Text style={styles.catText}>{cat(job.category)}</Text></View>
          {job.verifiedBusiness && <Badge tone="brand" icon={ShieldCheck} label={t("badgeVerified")} />}
        </Row>
        <ScrapButton job={job} />
      </Row>
      <Text numberOfLines={2} style={styles.title}>{job.title}</Text>
      <Text numberOfLines={1} style={styles.business}>{job.business}</Text>
      {match && <MatchReasons match={match} />}

      <Row style={{ justifyContent: "space-between", alignItems: "flex-end", marginTop: 12 }}>
        <Pay job={job} size={22} />
        <Text style={styles.posted}>{job.postedDaysAgo === 0 ? t("postedToday") : t("postedDaysAgo", { n: job.postedDaysAgo })}</Text>
      </Row>

      <View style={styles.metaGrid}>
        <Meta icon={MapPin} text={km !== null ? `${place} · ${t("kmAway", { km })}` : place} />
        <Meta icon={Briefcase} text={emp(job.employmentType)} />
        {!!shifts && <Meta icon={Clock} text={shifts} />}
        {!!job.schedule && <Meta icon={CalendarDays} text={job.schedule} />}
      </View>

      <Pressable onPress={open} accessibilityRole="button" style={({ pressed }) => [styles.cta, pressed && { backgroundColor: colors.muted }]}>
        <Text style={styles.ctaText}>{t("jobDetailsCta")}</Text>
        <ChevronRight size={17} color={colors.foreground} />
      </Pressable>
    </Pressable>
  );
}

/** Compact card for the home 최신 채용공고 horizontal list. Tap → job detail. */
export function JobMiniCard({ job, width = 300 }: { job: Job; width?: number }) {
  const { t, cat, emp } = useT();
  const open = () => router.push(`/job/${job.id}`);
  const place = [job.suburb, job.state].filter(Boolean).join(", ");
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${job.title}, ${job.business}`}
      style={({ pressed }) => [styles.mini, { width }, pressed && { opacity: 0.95 }]}
    >
      <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
        <Row gap={6} style={{ flexShrink: 1 }}>
          <View style={styles.catPill}><Text style={styles.catText} numberOfLines={1}>{cat(job.category)}</Text></View>
          {job.verifiedBusiness && <ShieldCheck size={16} color={colors.brandStrong} accessibilityLabel={t("badgeVerified")} />}
        </Row>
        <Pay job={job} size={18} />
      </Row>
      <Text numberOfLines={1} style={[styles.title, { fontSize: 17, marginTop: 12 }]}>{job.title}</Text>
      <Text numberOfLines={1} style={styles.business}>{[job.business, place].filter(Boolean).join(" · ")}</Text>
      <View style={styles.miniFoot}>
        <Text style={styles.miniMeta} numberOfLines={1}>{[emp(job.employmentType), job.schedule].filter(Boolean).join(" · ")}</Text>
        <Row gap={2}>
          <Text style={styles.miniLink}>{t("viewDetails")}</Text>
          <ArrowRight size={14} color={colors.brandStrong} />
        </Row>
      </View>
    </Pressable>
  );
}

// ---------------------------------------------------------------- 맞춤공고 reasons (no scores)
const REASON_ORDER: Reason["kind"][] = ["region", "category", "pay", "hours", "employment"];
const DETAIL_LABEL: Record<Reason["kind"], TKey> = {
  region: "matchArea", category: "matchCategory", pay: "matchPay", hours: "matchHours", employment: "matchEmployment",
};
const SHORT_LABEL: Record<Exclude<Reason["kind"], "region">, TKey> = {
  category: "reasonCategory", pay: "reasonPay", hours: "reasonHours", employment: "reasonEmployment",
};

const kmText = (km?: number) => (km == null ? "" : km < 1 ? "<1km" : `${km}km`);

function reasonText(r: Reason, t: (k: TKey) => string) {
  return r.kind === "region" ? `${r.regionLabel} ${kmText(r.km)}` : t(SHORT_LABEL[r.kind]);
}

function MatchReasons({ match }: { match: JobMatch<Job> }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const top = topReasons(match.reasons);
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <View style={{ marginTop: 10, gap: 8 }}>
      <Row gap={6} wrap>
        {top.map((r) => (
          <View key={r.kind} style={styles.reason}>
            <Check size={12} color={colors.brandStrong} strokeWidth={2.6} />
            <Text style={styles.reasonText} numberOfLines={1}>{reasonText(r, t)}</Text>
          </View>
        ))}
        {match.regionLabels.length > 1 && (
          <Text style={styles.regionTags} numberOfLines={1}>{match.regionLabels.join(" · ")}</Text>
        )}
      </Row>
      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={6} style={{ flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start" }}>
        <Text style={styles.why}>{t("whyThisJob")}</Text>
        <Chevron size={14} color={colors.mutedForeground} />
      </Pressable>
      {open && (
        <View style={styles.whyBox}>
          {[...match.reasons].sort((a, b) => REASON_ORDER.indexOf(a.kind) - REASON_ORDER.indexOf(b.kind)).map((r) => (
            <Row key={r.kind} style={{ justifyContent: "space-between" }}>
              <Text style={styles.whyLabel}>{r.kind === "region" ? `${t(DETAIL_LABEL[r.kind])} · ${r.regionLabel} ${kmText(r.km)}` : t(DETAIL_LABEL[r.kind])}</Text>
              <Text style={[styles.whyStatus, r.status === "match" ? { color: colors.brandStrong } : r.status === "miss" ? { color: colors.mutedForeground } : { color: colors.warningForeground }]}>
                {t(`matchStatus_${r.status}` as TKey)}
              </Text>
            </Row>
          ))}
        </View>
      )}
    </View>
  );
}

function Pay({ job, size }: { job: Job; size: number }) {
  const { t } = useT();
  const pay = payText(job);
  if (!pay) return <Text style={[styles.pay, { fontSize: size }]}>{t("payNegotiable")}</Text>;
  return (
    <Text style={[styles.pay, { fontSize: size }]}>
      {pay}
      <Text style={[styles.perHour, { fontSize: Math.round(size * 0.62) }]}>{t("perHour")}</Text>
    </Text>
  );
}

function Meta({ icon: Icon, text }: { icon: typeof MapPin; text: string }) {
  return (
    <Row gap={6} style={styles.metaCell}>
      <Icon size={15} color={colors.subtle} />
      <Text style={styles.meta} numberOfLines={1}>{text}</Text>
    </Row>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.xxl, padding: 18, borderWidth: 1, borderColor: colors.border, ...shadow.card },
  active: { borderColor: colors.brand, borderWidth: 1.5 },
  mini: { backgroundColor: colors.card, borderRadius: radius.xxl, padding: 18, borderWidth: 1, borderColor: colors.border },
  catPill: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  catText: { fontSize: 12.5, fontWeight: "700", color: colors.brandStrong },
  scrap: { padding: 2 },
  title: { fontSize: 18, fontWeight: "800", color: colors.foreground, marginTop: 14, letterSpacing: -0.4 },
  business: { fontSize: 14, color: colors.mutedForeground, marginTop: 4 },
  pay: { fontWeight: "800", color: colors.brand, letterSpacing: -0.4 },
  perHour: { fontWeight: "700", color: colors.brand },
  posted: { fontSize: 12.5, color: colors.mutedForeground, marginBottom: 3 },
  metaGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 8, marginTop: 12 },
  metaCell: { width: "50%", paddingRight: 8 },
  meta: { fontSize: 13.5, color: colors.mutedForeground, flexShrink: 1 },
  cta: { marginTop: 16, height: 46, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  ctaText: { fontSize: 15, fontWeight: "700", color: colors.foreground },
  miniFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderColor: colors.border },
  miniMeta: { flex: 1, fontSize: 13, color: colors.mutedForeground },
  miniLink: { fontSize: 13, fontWeight: "700", color: colors.brandStrong },
  reason: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4, maxWidth: "100%" },
  reasonText: { fontSize: 12.5, fontWeight: "700", color: colors.brandStrong },
  regionTags: { fontSize: 12.5, color: colors.mutedForeground },
  why: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground },
  whyBox: { backgroundColor: colors.background, borderRadius: radius.lg, padding: 12, gap: 8 },
  whyLabel: { fontSize: 13.5, color: colors.foreground, flexShrink: 1 },
  whyStatus: { fontSize: 13, fontWeight: "700" },
});
