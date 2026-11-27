// Home (web: src/routes/index.tsx)
import { useQuery } from "@tanstack/react-query";
import { Redirect, router } from "expo-router";
import { ArrowRight, Building2, Clock, DollarSign, Globe, MapPin, Search, ShieldCheck, Zap } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { JobCard } from "@/components/JobCard";
import { Button, Card, H2, IconBox, Input, Loading, Notice, P, Row } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { fetchActiveJobs } from "@/lib/jobs-api";
import { supabaseConfigured } from "@/lib/supabase";
import { useSubscription } from "@/lib/subscription";
import { colors, radius } from "@/lib/theme";

export default function Home() {
  const { t } = useT();
  const { isEmployer, user } = useAuth();
  const { requireAuth } = useSubscription();
  const [q, setQ] = useState("");
  const [loc, setLoc] = useState("");
  const { data: jobs = [], isLoading } = useQuery({ queryKey: ["jobs", "active"], queryFn: fetchActiveJobs, enabled: supabaseConfigured });

  if (isEmployer) return <Redirect href="/dashboard" />;

  const features = [
    { icon: MapPin, title: t("featMapTitle"), body: t("featMapBody") },
    { icon: DollarSign, title: t("featPayTitle"), body: t("featPayBody") },
    { icon: Zap, title: t("featFastTitle"), body: t("featFastBody") },
    { icon: Building2, title: t("featLocalTitle"), body: t("featLocalBody") },
  ];
  const trust = [
    { icon: ShieldCheck, title: t("trustSaferTitle"), body: t("trustSaferBody") },
    { icon: Clock, title: t("trustShiftTitle"), body: t("trustShiftBody") },
    { icon: MapPin, title: t("trustLocalTitle"), body: t("trustLocalBody") },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Hero */}
        <View style={styles.hero}>
          <Row gap={8} style={{ marginBottom: 18 }}>
            <View style={styles.logo}><MapPin size={18} color="#fff" /></View>
            <Text style={styles.brand}>ShiftMap AU</Text>
          </Row>
          <View style={styles.pill}>
            <View style={styles.dot} />
            <Text style={styles.pillText}>{t("heroBadge")}</Text>
          </View>
          <Text style={styles.heroTitle}>{t("heroTitle")}</Text>
          <P muted style={{ marginTop: 10 }}>{t("heroBody")}</P>

          <Card style={{ marginTop: 18, padding: 10, gap: 8 }}>
            <Row gap={8} style={styles.searchRow}>
              <Search size={16} color={colors.mutedForeground} />
              <Input value={q} onChangeText={setQ} placeholder={t("searchKeyword")} style={styles.searchInput} returnKeyType="search"
                onSubmitEditing={() => router.push({ pathname: "/jobs", params: { q, loc } })} />
            </Row>
            <Row gap={8} style={styles.searchRow}>
              <MapPin size={16} color={colors.mutedForeground} />
              <Input value={loc} onChangeText={setLoc} placeholder={t("searchSuburb")} style={styles.searchInput} returnKeyType="search"
                onSubmitEditing={() => router.push({ pathname: "/jobs", params: { q, loc } })} />
            </Row>
            <Button size="lg" title={t("findJobs")} onPress={() => router.push({ pathname: "/jobs", params: { q, loc } })} />
          </Card>
          {!user && (
            <Row style={{ marginTop: 12, justifyContent: "center" }} gap={10}>
              <Button size="sm" variant="outline" title={t("postJob")} onPress={() => requireAuth("post", () => router.push("/employer/new"))} />
              <P small muted>{t("freeForBusinesses")}</P>
            </Row>
          )}
        </View>

        <View style={{ paddingHorizontal: 16, gap: 14 }}>
          {!supabaseConfigured && <Notice tone="warning">{t("notConfigured")}</Notice>}

          {/* Visa extension banner */}
          <Pressable onPress={() => router.push("/visa-extension")} style={styles.visaBanner}>
            <Globe size={22} color={colors.brand} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", fontSize: 15, color: colors.foreground }}>{t("visaBannerTitle")}</Text>
              <P small muted>{t("visaBannerBody")}</P>
            </View>
            <ArrowRight size={18} color={colors.brand} />
          </Pressable>

          {/* Hiring now */}
          <Row style={{ justifyContent: "space-between", marginTop: 8 }}>
            <View>
              <H2>{t("hiringNow")}</H2>
              <P small muted>{t("hiringNowSub")}</P>
            </View>
            <Button size="sm" variant="ghost" title={t("viewAll")} icon={ArrowRight} onPress={() => router.push("/jobs")} />
          </Row>
          {isLoading ? <Loading /> : jobs.slice(0, 4).map((j) => <JobCard key={j.id} job={j} />)}

          {/* Features */}
          <View style={styles.grid}>
            {features.map((f) => (
              <Card key={f.title} style={styles.gridItem}>
                <IconBox icon={f.icon} />
                <Text style={styles.featTitle}>{f.title}</Text>
                <P small muted>{f.body}</P>
              </Card>
            ))}
          </View>

          {/* Trust */}
          {trust.map((f) => (
            <Card key={f.title} style={{ flexDirection: "row", gap: 12 }}>
              <f.icon size={22} color={colors.brand} />
              <View style={{ flex: 1 }}>
                <Text style={styles.featTitle}>{f.title}</Text>
                <P small muted>{f.body}</P>
              </View>
            </Card>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, paddingTop: 12, backgroundColor: colors.mapBg, borderBottomWidth: 1, borderColor: colors.border, marginBottom: 16 },
  logo: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  brand: { fontSize: 17, fontWeight: "800", color: colors.foreground },
  pill: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderColor: colors.border, backgroundColor: "#ffffffcc", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  pillText: { fontSize: 12, color: colors.mutedForeground, fontWeight: "500" },
  heroTitle: { marginTop: 14, fontSize: 30, lineHeight: 36, fontWeight: "800", letterSpacing: -0.8, color: colors.foreground },
  searchRow: { paddingLeft: 10, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
  searchInput: { flex: 1, borderWidth: 0, paddingLeft: 0, backgroundColor: "transparent" },
  visaBanner: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#edf2fe", borderWidth: 1, borderColor: "#c3d3fa", borderRadius: radius.xl, padding: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 8 },
  gridItem: { width: "48%", flexGrow: 1, gap: 6, padding: 14 },
  featTitle: { fontSize: 15, fontWeight: "700", color: colors.foreground, marginTop: 4 },
});
