// 홈 (seeker). Order from Product Spec §4.1 / final UI package S-01:
// header → banner slides → 빠른 이동 → networking → latest jobs (horizontal) → events → life & work info
// → workplace reviews → videos → notices (latest 5) → footer.
// Sections without a data source yet render an honest empty state — the prototype's sample
// events, notices and reviews are never shown as if they were real.
import { useQuery } from "@tanstack/react-query";
import { Redirect, router, type Href } from "expo-router";
import { ArrowRight, Briefcase, ChevronDown, ChevronUp, FileText, MapPin, ShieldCheck, Users, type LucideIcon } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { AppHeader } from "@/components/AppHeader";
import { JobMiniCard } from "@/components/JobCard";
import { Text } from "@/components/Text";
import { Badge, Loading, Notice } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT, type TKey } from "@/lib/i18n";
import { sortNewest } from "@/lib/job-browse";
import { fetchActiveJobs } from "@/lib/jobs-api";
import { BUSINESS_INFO, PRIVACY_URL, TERMS_URL } from "@/lib/legal";
import { supabaseConfigured } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";

const LATEST_COUNT = 5;

export default function Home() {
  const { t } = useT();
  const { isEmployer } = useAuth();
  const jobs = useQuery({ queryKey: ["jobs", "active"], queryFn: fetchActiveJobs, enabled: supabaseConfigured });

  if (isEmployer) return <Redirect href="/dashboard" />;
  const latest = sortNewest(jobs.data ?? []).slice(0, LATEST_COUNT);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader brand search />
      <ScrollView contentContainerStyle={{ gap: 12 }}>
        {/* Banner slides */}
        <View style={[styles.section, { paddingTop: 8 }]}>
          {!supabaseConfigured && <View style={{ marginBottom: 12 }}><Notice tone="warning">{t("notConfigured")}</Notice></View>}
          <BannerCarousel />
        </View>

        {/* 빠른 이동 */}
        <Section title={t("quickMoves")}>
          <View style={styles.quickRow}>
            <QuickLink icon={Briefcase} label={t("quickJobs")} href="/jobs" />
            <QuickLink icon={MapPin} label={t("quickMap")} href={{ pathname: "/jobs", params: { view: "map" } }} />
            <QuickLink icon={ShieldCheck} label={t("quickVisa")} href="/visa-extension" />
            <QuickLink icon={FileText} label={t("quickApplications")} href="/applications" />
          </View>
        </Section>

        {/* Networking entry (feed arrives in bundle 09) */}
        <Section title={t("networkingTitle")} trailing={<Badge tone="muted" label={t("comingSoon")} />}>
          <View style={styles.networkCard}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.eyebrow}>NETWORK</Text>
              <Text style={styles.networkTitle}>{t("networkingHeadline")}</Text>
              <Text style={styles.networkBody}>{t("networkingBody")}</Text>
            </View>
            <View style={styles.networkIcon}><Users size={26} color={colors.brand} strokeWidth={1.8} /></View>
          </View>
        </Section>

        {/* Latest jobs — real post time, newest first */}
        <Section title={t("latestJobs")} onSeeAll={() => router.push("/jobs")}>
          {jobs.isLoading ? (
            <Loading />
          ) : jobs.isError ? (
            <Notice tone="error">{t("jobsLoadError")}</Notice>
          ) : latest.length === 0 ? (
            <EmptyLine text={t("noJobs")} />
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -20 }}
              contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 2, gap: 12 }}
            >
              {latest.map((j) => <JobMiniCard key={j.id} job={j} width={300} />)}
            </ScrollView>
          )}
        </Section>

        {/* Admin-managed content (bundle 11). Empty until real content is published. */}
        <Section title={t("homeEvents")}><EmptyLine text={t("homeEventsEmpty")} /></Section>
        <Section title={t("homeLifeInfo")}><EmptyLine text={t("homeLifeInfoEmpty")} /></Section>
        <Section title={t("homeReviews")}><EmptyLine text={t("homeReviewsEmpty")} /></Section>
        <Section title={t("homeVideos")}><EmptyLine text={t("homeVideosEmpty")} /></Section>
        {/* Notices: latest 5 + 전체보기 once notices exist */}
        <Section title={t("homeNotices")}><EmptyLine text={t("homeNoticesEmpty")} /></Section>

        <Footer />
      </ScrollView>
    </View>
  );
}

// ---------------------------------------------------------------- banners
type Banner = { tag: TKey; title: TKey; body: TKey; cta: TKey; href: Href; tint: string };
const BANNERS: Banner[] = [
  { tag: "bannerJobsTag", title: "bannerJobsTitle", body: "bannerJobsBody", cta: "bannerJobsCta", href: "/jobs", tint: "#EAF3FF" },
  { tag: "bannerVisaTag", title: "bannerVisaTitle", body: "bannerVisaBody", cta: "bannerVisaCta", href: "/visa-extension", tint: "#E8F7F1" },
  { tag: "bannerProfileTag", title: "bannerProfileTitle", body: "bannerProfileBody", cta: "bannerProfileCta", href: "/profile", tint: "#F1EEFF" },
];

function BannerCarousel() {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const cardW = width - 40;
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (cardW + 10));
    setIndex(Math.max(0, Math.min(BANNERS.length - 1, i)));
  };
  return (
    <View style={{ gap: 12 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardW + 10}
        decelerationRate="fast"
        onMomentumScrollEnd={onEnd}
        style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}
      >
        {BANNERS.map((b, i) => (
          <View key={b.tag} accessibilityHint={t("bannerLabel", { n: i + 1, total: BANNERS.length })} style={[styles.banner, { width: cardW, backgroundColor: b.tint }]}>
            <View style={styles.bannerDeco} />
            <View style={styles.bannerTag}><Text style={styles.bannerTagText}>{t(b.tag)}</Text></View>
            <Text style={styles.bannerTitle}>{t(b.title)}</Text>
            <Text style={styles.bannerBody}>{t(b.body)}</Text>
            <Pressable onPress={() => router.push(b.href)} accessibilityRole="button" style={({ pressed }) => [styles.bannerCta, pressed && { opacity: 0.85 }]}>
              <Text style={styles.bannerCtaText}>{t(b.cta)}</Text>
              <ArrowRight size={16} color="#fff" />
            </Pressable>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots} accessible accessibilityLabel={t("bannerLabel", { n: index + 1, total: BANNERS.length })}>
        {BANNERS.map((b, i) => <View key={b.tag} style={[styles.dot, i === index && styles.dotOn]} />)}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- sections
function Section({ title, onSeeAll, trailing, children }: { title: string; onSeeAll?: () => void; trailing?: ReactNode; children: ReactNode }) {
  const { t } = useT();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
        {onSeeAll ? (
          <Pressable onPress={onSeeAll} accessibilityRole="button" hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
            <Text style={styles.seeAll}>{t("viewAll")}</Text>
            <ArrowRight size={14} color={colors.mutedForeground} />
          </Pressable>
        ) : trailing}
      </View>
      {children}
    </View>
  );
}

function QuickLink({ icon: Icon, label, href }: { icon: LucideIcon; label: string; href: Href }) {
  return (
    <Pressable onPress={() => router.push(href)} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.quick, pressed && { opacity: 0.7 }]}>
      <View style={styles.quickIcon}><Icon size={24} color={colors.brand} strokeWidth={1.8} /></View>
      <Text style={styles.quickLabel} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

function EmptyLine({ text }: { text: string }) {
  return (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- footer
function Footer() {
  const { t } = useT();
  const [bizOpen, setBizOpen] = useState(false);
  const links: { label: string; url: string }[] = [
    { label: t("terms"), url: TERMS_URL },
    { label: t("privacy"), url: PRIVACY_URL },
  ].filter((l) => !!l.url);
  const biz: [TKey, string][] = [
    ["bizRepresentative", BUSINESS_INFO.representative],
    ["bizRegistration", BUSINESS_INFO.registrationNumber],
    ["bizAddress", BUSINESS_INFO.address],
    ["bizEmail", BUSINESS_INFO.email],
    ["bizPhone", BUSINESS_INFO.phone],
  ];
  const Chevron = bizOpen ? ChevronUp : ChevronDown;
  return (
    <View style={styles.footer}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        {links.map((l) => (
          <View key={l.label} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable onPress={() => void Linking.openURL(l.url)} accessibilityRole="link" hitSlop={6}>
              <Text style={styles.footerLink}>{l.label}</Text>
            </Pressable>
            <Text style={styles.footerText}>·</Text>
          </View>
        ))}
        <Pressable
          onPress={() => setBizOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityState={{ expanded: bizOpen }}
          hitSlop={6}
          style={{ flexDirection: "row", alignItems: "center", gap: 2 }}
        >
          <Text style={styles.footerLink}>{t("businessInfo")}</Text>
          <Chevron size={13} color={colors.mutedForeground} />
        </Pressable>
      </View>
      {bizOpen && (
        <View style={{ gap: 4 }}>
          {biz.map(([k, v]) => (
            <Text key={k} style={styles.footerText} selectable>{`${t(k)}  ${v}`}</Text>
          ))}
        </View>
      )}
      <Text style={styles.footerText}>© Shift Map Australia</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { backgroundColor: colors.card, paddingHorizontal: 20, paddingVertical: 22 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 16 },
  sectionTitle: { flex: 1, fontSize: 18, fontWeight: "800", color: colors.foreground, letterSpacing: -0.6 },
  seeAll: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground },
  banner: { minHeight: 216, borderRadius: radius.xxl, padding: 22, overflow: "hidden", gap: 8 },
  bannerDeco: { position: "absolute", right: -50, bottom: -70, width: 200, height: 200, borderRadius: 100, backgroundColor: "rgba(255,255,255,0.55)" },
  bannerTag: { alignSelf: "flex-start", backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  bannerTagText: { fontSize: 12, fontWeight: "700", color: colors.brandStrong },
  bannerTitle: { fontSize: 21, lineHeight: 29, fontWeight: "800", color: colors.foreground, letterSpacing: -0.6, marginTop: 4 },
  bannerBody: { fontSize: 13.5, lineHeight: 19, color: colors.mutedForeground },
  bannerCta: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.brand, borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 10, marginTop: 8 },
  bannerCtaText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.input },
  dotOn: { width: 18, backgroundColor: colors.brand },
  quickRow: { flexDirection: "row" },
  quick: { flex: 1, alignItems: "center", gap: 9 },
  quickIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  quickLabel: { fontSize: 13, fontWeight: "700", color: colors.foreground, textAlign: "center" },
  networkCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "#F2F8FF", borderRadius: radius.xxl, borderWidth: 1, borderColor: "#DCEBFF", padding: 20 },
  eyebrow: { fontSize: 12, fontWeight: "800", color: colors.brandStrong, letterSpacing: 0.6 },
  networkTitle: { fontSize: 17, fontWeight: "800", color: colors.foreground, letterSpacing: -0.4 },
  networkBody: { fontSize: 13.5, color: colors.mutedForeground },
  networkIcon: { width: 60, height: 60, borderRadius: 18, backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  emptyCard: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, paddingVertical: 20, paddingHorizontal: 18 },
  emptyText: { fontSize: 14, color: colors.mutedForeground },
  footer: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 32, gap: 10, backgroundColor: colors.background },
  footerLink: { fontSize: 12.5, fontWeight: "600", color: colors.mutedForeground },
  footerText: { fontSize: 12.5, color: colors.mutedForeground },
});
