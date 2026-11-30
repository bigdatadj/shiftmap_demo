// 홈 (seeker). Order from the handoff spec §3.2:
// header → banner slides → 4 shortcuts → networking → latest jobs (horizontal) → events → life & work info
// → workplace reviews → videos → notices (latest 5) → footer.
// Sections without a data source yet (networking, events, info, reviews, videos, notices) render an
// honest empty state — no sample content is shown as if it were real.
import { useQuery } from "@tanstack/react-query";
import { Redirect, router, type Href } from "expo-router";
import {
  Bell, Bookmark, Briefcase, ChevronDown, ChevronRight, ChevronUp, FileText, FileUser, Globe, Map as MapIcon, Menu, MessageCircle, Search, UserRound, type LucideIcon,
} from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { JobMiniCard } from "@/components/JobCard";
import { Text } from "@/components/Text";
import { Badge, Divider, ListItem, Loading, Notice, Sheet } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT, type TKey } from "@/lib/i18n";
import { sortNewest } from "@/lib/job-browse";
import { fetchActiveJobs } from "@/lib/jobs-api";
import { BUSINESS_INFO, PRIVACY_URL, TERMS_URL } from "@/lib/legal";
import { supabaseConfigured } from "@/lib/supabase";
import { colors, radius, shadow } from "@/lib/theme";

const LATEST_COUNT = 5;

export default function Home() {
  const { t } = useT();
  const { isEmployer } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const jobs = useQuery({ queryKey: ["jobs", "active"], queryFn: fetchActiveJobs, enabled: supabaseConfigured });

  if (isEmployer) return <Redirect href="/dashboard" />;
  const latest = sortNewest(jobs.data ?? []).slice(0, LATEST_COUNT);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
      {/* 1. Header: logo / search / notifications / menu */}
      <View style={styles.header}>
        <Text style={styles.logo} accessibilityRole="header">{t("brandName")}</Text>
        <View style={{ flexDirection: "row", gap: 4 }}>
          <HeaderIcon icon={Search} label={t("openSearch")} onPress={() => router.push("/jobs")} />
          <HeaderIcon icon={Bell} label={t("notifications")} onPress={() => router.push("/notifications")} />
          <HeaderIcon icon={Menu} label={t("allMenu")} onPress={() => setMenuOpen(true)} />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 32, gap: 28 }}>
        {!supabaseConfigured && <View style={{ paddingHorizontal: 16 }}><Notice tone="warning">{t("notConfigured")}</Notice></View>}

        {/* 2. Banner slides */}
        <BannerCarousel />

        {/* 3. Shortcuts */}
        <View style={styles.quickRow}>
          <QuickLink icon={Briefcase} label={t("quickJobs")} href="/jobs" />
          <QuickLink icon={MapIcon} label={t("quickMap")} href={{ pathname: "/jobs", params: { view: "map" } }} />
          <QuickLink icon={Globe} label={t("quickVisa")} href="/visa-extension" />
          <QuickLink icon={FileText} label={t("quickApplications")} href="/applications" />
        </View>

        {/* 4. Networking (bundle 09) */}
        <Section title={t("networking")} trailing={<Badge tone="muted" label={t("comingSoon")} />}>
          <View style={styles.softCard}>
            <Text style={styles.softText}>{t("networkingBody")}</Text>
          </View>
        </Section>

        {/* 5. Latest jobs — real post time, newest first */}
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
              style={{ marginHorizontal: -16 }}
              contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 4, gap: 10 }}
            >
              {latest.map((j) => <JobMiniCard key={j.id} job={j} />)}
            </ScrollView>
          )}
        </Section>

        {/* 6–9. Admin-managed content (bundle 11). Empty until real content is published. */}
        <Section title={t("homeEvents")}><EmptyLine text={t("homeEventsEmpty")} /></Section>
        <Section title={t("homeLifeInfo")}><EmptyLine text={t("homeLifeInfoEmpty")} /></Section>
        <Section title={t("homeReviews")}><EmptyLine text={t("homeReviewsEmpty")} /></Section>
        <Section title={t("homeVideos")}><EmptyLine text={t("homeVideosEmpty")} /></Section>

        {/* 10. Notices — latest 5 + 전체보기 once notices exist */}
        <Section title={t("homeNotices")}><EmptyLine text={t("homeNoticesEmpty")} /></Section>

        <Footer />
      </ScrollView>

      <MenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------- header
function HeaderIcon({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={({ pressed }) => [styles.headerIcon, pressed && { backgroundColor: colors.muted }]}>
      <Icon size={22} color={colors.foreground} strokeWidth={1.9} />
    </Pressable>
  );
}

// ---------------------------------------------------------------- banners
type Banner = { title: TKey; body: TKey; icon: LucideIcon; tint: string; href: Href };
const BANNERS: Banner[] = [
  { title: "bannerMapTitle", body: "bannerMapBody", icon: MapIcon, tint: colors.accent, href: { pathname: "/jobs", params: { view: "map" } } },
  { title: "bannerVisaTitle", body: "bannerVisaBody", icon: Globe, tint: colors.successSoft, href: "/visa-extension" },
  { title: "bannerProfileTitle", body: "bannerProfileBody", icon: UserRound, tint: colors.warningSoft, href: "/profile" },
];

function BannerCarousel() {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const cardW = width - 32;
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (cardW + 10));
    setIndex(Math.max(0, Math.min(BANNERS.length - 1, i)));
  };
  return (
    <View style={{ gap: 10 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardW + 10}
        decelerationRate="fast"
        onMomentumScrollEnd={onEnd}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
      >
        {BANNERS.map((b, i) => (
          <Pressable
            key={b.title}
            onPress={() => router.push(b.href)}
            accessibilityRole="button"
            accessibilityLabel={`${t(b.title)}. ${t(b.body)}`}
            accessibilityHint={t("bannerLabel", { n: i + 1, total: BANNERS.length })}
            style={[styles.banner, { width: cardW, backgroundColor: b.tint }]}
          >
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.bannerTitle}>{t(b.title)}</Text>
              <Text style={styles.bannerBody}>{t(b.body)}</Text>
            </View>
            <View style={styles.bannerIcon}><b.icon size={26} color={colors.brand} strokeWidth={1.8} /></View>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.dots} accessible accessibilityLabel={t("bannerLabel", { n: index + 1, total: BANNERS.length })}>
        {BANNERS.map((b, i) => <View key={b.title} style={[styles.dot, i === index && styles.dotOn]} />)}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- shortcuts / sections
function QuickLink({ icon: Icon, label, href }: { icon: LucideIcon; label: string; href: Href }) {
  return (
    <Pressable onPress={() => router.push(href)} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.quick, pressed && { opacity: 0.7 }]}>
      <View style={styles.quickIcon}><Icon size={24} color={colors.brand} strokeWidth={1.8} /></View>
      <Text style={styles.quickLabel} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

function Section({ title, onSeeAll, trailing, children }: { title: string; onSeeAll?: () => void; trailing?: ReactNode; children: ReactNode }) {
  const { t } = useT();
  return (
    <View style={{ paddingHorizontal: 16, gap: 12 }}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
        {onSeeAll ? (
          <Pressable onPress={onSeeAll} accessibilityRole="button" hitSlop={8} style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={styles.seeAll}>{t("viewAll")}</Text>
            <ChevronRight size={16} color={colors.mutedForeground} />
          </Pressable>
        ) : trailing}
      </View>
      {children}
    </View>
  );
}

function EmptyLine({ text }: { text: string }) {
  return (
    <View style={styles.softCard}>
      <Text style={styles.softText}>{text}</Text>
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
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
        {links.map((l) => (
          <Pressable key={l.label} onPress={() => void Linking.openURL(l.url)} accessibilityRole="link" hitSlop={6}>
            <Text style={styles.footerLink}>{l.label}</Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => setBizOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityState={{ expanded: bizOpen }}
          hitSlop={6}
          style={{ flexDirection: "row", alignItems: "center", gap: 2 }}
        >
          <Text style={styles.footerLink}>{t("businessInfo")}</Text>
          <Chevron size={14} color={colors.mutedForeground} />
        </Pressable>
      </View>
      {bizOpen && (
        <View style={{ gap: 4 }}>
          {biz.map(([k, v]) => (
            <Text key={k} style={styles.footerCopy} selectable>{`${t(k)}  ${v}`}</Text>
          ))}
        </View>
      )}
      <Text style={styles.footerCopy}>© Shift Map Australia</Text>
    </View>
  );
}

// ---------------------------------------------------------------- full menu
function MenuSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useT();
  const go = (href: Href) => { onClose(); router.push(href); };
  const items: { icon: LucideIcon; label: TKey; href: Href }[] = [
    { icon: Briefcase, label: "quickJobs", href: "/jobs" },
    { icon: MapIcon, label: "quickMap", href: { pathname: "/jobs", params: { view: "map" } } },
    { icon: Globe, label: "quickVisa", href: "/visa-extension" },
    { icon: FileText, label: "quickApplications", href: "/applications" },
    { icon: Bookmark, label: "savedJobs", href: "/saved" },
    { icon: FileUser, label: "tabResume", href: "/resume" },
    { icon: UserRound, label: "myProfile", href: "/profile" },
    { icon: MessageCircle, label: "tabMessages", href: "/messages" },
  ];
  return (
    <Sheet visible={visible} onClose={onClose} title={t("allMenu")}>
      <View style={{ marginHorizontal: -16 }}>
        {items.map((it, i) => (
          <View key={it.label}>
            {i === 4 && <Divider />}
            <ListItem icon={it.icon} title={t(it.label)} onPress={() => go(it.href)} right={<ChevronRight size={18} color={colors.subtle} />} />
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 20, paddingRight: 8, height: 52 },
  logo: { fontSize: 21, fontWeight: "800", color: colors.brand, letterSpacing: -0.5 },
  headerIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  banner: { minHeight: 132, borderRadius: radius.xxl, padding: 20, flexDirection: "row", alignItems: "center", gap: 12 },
  bannerTitle: { fontSize: 18, lineHeight: 25, fontWeight: "700", color: colors.foreground, letterSpacing: -0.3 },
  bannerBody: { fontSize: 14, lineHeight: 20, color: colors.mutedForeground },
  bannerIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.input },
  dotOn: { width: 16, backgroundColor: colors.foreground },
  quickRow: { flexDirection: "row", marginHorizontal: 16, paddingVertical: 16, backgroundColor: colors.card, borderRadius: radius.xxl, ...shadow.card },
  quick: { flex: 1, alignItems: "center", gap: 8, paddingHorizontal: 2 },
  quickIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  quickLabel: { fontSize: 13, fontWeight: "600", color: colors.foreground, textAlign: "center" },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sectionTitle: { flex: 1, fontSize: 19, fontWeight: "700", color: colors.foreground, letterSpacing: -0.3 },
  seeAll: { fontSize: 14, color: colors.mutedForeground },
  softCard: { backgroundColor: colors.card, borderRadius: radius.xl, paddingVertical: 18, paddingHorizontal: 16 },
  softText: { fontSize: 14, lineHeight: 20, color: colors.mutedForeground },
  footer: { marginTop: 8, paddingHorizontal: 20, paddingTop: 20, gap: 10, borderTopWidth: 1, borderColor: colors.border },
  footerLink: { fontSize: 13, fontWeight: "600", color: colors.mutedForeground },
  footerCopy: { fontSize: 12.5, color: colors.mutedForeground },
});
