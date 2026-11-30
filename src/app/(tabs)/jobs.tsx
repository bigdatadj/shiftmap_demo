// 채용공고 — 전체/맞춤/스크랩/최근 본 tabs, two independent search fields, ALL-first category chips,
// expandable filter panel, list/map toggle (filters kept when switching). Newest first by default.
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { MapPin, Search, SlidersHorizontal, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SignInCard } from "@/components/common";
import { JobCard } from "@/components/JobCard";
import { JobMap } from "@/components/JobMap";
import { Text } from "@/components/Text";
import { Chip, EmptyState, Input, Loading, Notice, P, Row, Segmented, Select } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { DISTANCES, EMPLOYMENT_TYPES, SHIFT_TIMES, type ChipKey, type EmploymentType, type Job, type ShiftTime } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import {
  CATEGORY_CHIP_KEYS, EMPTY_FILTERS, filterJobs, hasPanelFilters, recentJobs, sortNewest, type BrowseFilters, type CategoryChip,
} from "@/lib/job-browse";
import { fetchActiveJobs, fetchSavedJobs } from "@/lib/jobs-api";
import { useLocation } from "@/lib/location";
import { useRecentJobs } from "@/lib/recent-jobs";
import { supabaseConfigured } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";

type Tab = "all" | "custom" | "scrap" | "recent";
type ViewMode = "list" | "map";
const TABS: Tab[] = ["all", "custom", "scrap", "recent"];
const TAB_LABEL = { all: "jobsTabAll", custom: "jobsTabCustom", scrap: "jobsTabScrap", recent: "jobsTabRecent" } as const;
const MIN_PAYS = [25, 28, 30, 35, 40];

export default function Jobs() {
  const { t, emp, shiftL, chip } = useT();
  const params = useLocalSearchParams<{ tab?: Tab; view?: ViewMode; q?: string; loc?: string }>();
  const { user, isSeeker } = useAuth();
  const { coords, distanceKm, status, requestLocation } = useLocation();
  const { entries: recent } = useRecentJobs();

  const [tab, setTab] = useState<Tab>(TABS.includes(params.tab as Tab) ? (params.tab as Tab) : "all");
  const [view, setView] = useState<ViewMode>(params.view === "map" ? "map" : "list");
  const [filters, setFilters] = useState<BrowseFilters>({ ...EMPTY_FILTERS, keyword: params.q ?? "", region: params.loc ?? "" });
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const set = (patch: Partial<BrowseFilters>) => setFilters((f) => ({ ...f, ...patch }));

  // Deep links from Home / MY (지도검색 → view=map, 맞춤공고 → tab=custom, header search → q/loc).
  // Applied while rendering when the link changes (React's "adjust state on prop change" pattern).
  const linkKey = [params.tab, params.view, params.q, params.loc].join("|");
  const [appliedLink, setAppliedLink] = useState(linkKey);
  if (appliedLink !== linkKey) {
    setAppliedLink(linkKey);
    if (params.tab && TABS.includes(params.tab)) setTab(params.tab);
    if (params.view === "map" || params.view === "list") setView(params.view);
    if (params.q !== undefined || params.loc !== undefined) {
      setFilters((f) => ({ ...f, keyword: params.q ?? f.keyword, region: params.loc ?? f.region }));
    }
  }

  const active = useQuery({ queryKey: ["jobs", "active"], queryFn: fetchActiveJobs, enabled: supabaseConfigured });
  const scrap = useQuery({
    queryKey: ["saved-jobs", user?.id],
    enabled: supabaseConfigured && tab === "scrap" && !!user && isSeeker,
    queryFn: () => fetchSavedJobs(user!.id),
  });

  const source: Job[] = useMemo(() => {
    if (tab === "scrap") return scrap.data ?? [];
    if (tab === "recent") return recentJobs(active.data ?? [], recent);
    if (tab === "custom") return []; // needs saved preferences (later bundle) — never guessed
    return sortNewest(active.data ?? []);
  }, [tab, scrap.data, active.data, recent]);

  const list = useMemo(() => filterJobs(source, filters, distanceKm), [source, filters, distanceKm]);
  const panelCount = [filters.employmentType, filters.workHours, filters.minPay > 0 ? filters.minPay : null, filters.maxKm].filter((v) => v !== null).length;
  const loading = tab === "custom" ? false : tab === "scrap" ? scrap.isLoading : active.isLoading;
  const failed = tab === "scrap" ? scrap.isError : active.isError;
  const refetch = () => void (tab === "scrap" ? scrap.refetch() : active.refetch());
  const selected = activeId ? list.find((j) => j.id === activeId) : undefined;
  const needsSignIn = tab === "scrap" && !user;

  const catLabel = (c: CategoryChip) =>
    c === "All" ? "ALL" : c === "Hospitality" ? t("chipHospitality") : c === "Care" ? t("chipCare") : chip(c as ChipKey);
  const empty = tab === "custom" ? t("customEmpty") : tab === "scrap" ? t("scrapEmpty") : tab === "recent" ? t("recentEmpty") : t("noJobs");

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
      {/* Title + top tabs */}
      <View style={styles.top}>
        <Text style={styles.title} accessibilityRole="header">{t("tabJobs")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 18 }}>
          {TABS.map((k) => {
            const on = tab === k;
            return (
              <Pressable
                key={k}
                onPress={() => { setTab(k); setActiveId(null); }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.tab, on && styles.tabOn]}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{t(TAB_LABEL[k])}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Two independent search conditions */}
      <View style={styles.searchWrap}>
        <Row gap={8} style={styles.search}>
          <Search size={17} color={colors.subtle} />
          <Input
            value={filters.keyword}
            onChangeText={(v) => set({ keyword: v })}
            placeholder={t("searchKeywordField")}
            accessibilityLabel={t("searchKeywordField")}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {!!filters.keyword && (
            <Pressable onPress={() => set({ keyword: "" })} hitSlop={8} accessibilityLabel={t("clear")}><X size={16} color={colors.subtle} /></Pressable>
          )}
        </Row>
        <Row gap={8} style={styles.search}>
          <MapPin size={17} color={colors.subtle} />
          <Input
            value={filters.region}
            onChangeText={(v) => set({ region: v })}
            placeholder={t("searchRegionField")}
            accessibilityLabel={t("searchRegionField")}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {!!filters.region && (
            <Pressable onPress={() => set({ region: "" })} hitSlop={8} accessibilityLabel={t("clear")}><X size={16} color={colors.subtle} /></Pressable>
          )}
        </Row>
      </View>

      {/* Category chips — ALL selected by default */}
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 8 }}>
          {CATEGORY_CHIP_KEYS.map((c) => (
            <Chip key={c} label={catLabel(c)} active={filters.category === c} onPress={() => set({ category: c })} />
          ))}
        </ScrollView>
      </View>

      {/* Filter toggle · count · list/map */}
      <Row style={styles.toolbar}>
        <Pressable
          onPress={() => setPanelOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityState={{ expanded: panelOpen }}
          style={[styles.filterBtn, (panelOpen || panelCount > 0) && styles.filterBtnOn]}
        >
          <SlidersHorizontal size={15} color={panelCount > 0 ? colors.brandStrong : colors.foreground} />
          <Text style={[styles.filterText, panelCount > 0 && { color: colors.brandStrong }]}>
            {panelCount > 0 ? t("filtersCount", { n: panelCount }) : t("filters")}
          </Text>
        </Pressable>
        <Text style={styles.count} numberOfLines={1}>
          {loading ? t("loading") : t("jobsFound", { n: list.length })}
        </Text>
        <View style={{ width: 120 }}>
          <Segmented
            value={view}
            onChange={(v) => { setView(v); setActiveId(null); }}
            options={[{ value: "list", label: t("list") }, { value: "map", label: t("map") }]}
          />
        </View>
      </Row>

      {panelOpen && (
        <View style={styles.panel}>
          <View style={styles.panelGrid}>
            <View style={styles.cell}>
              <Text style={styles.cellLabel}>{t("employmentTypeLabel")}</Text>
              <Select<EmploymentType | "any">
                compact
                value={filters.employmentType ?? "any"}
                placeholder={t("employmentTypeLabel")}
                options={[{ value: "any", label: t("anyOption") }, ...EMPLOYMENT_TYPES.map((e) => ({ value: e, label: emp(e) }))]}
                onChange={(v) => set({ employmentType: v === "any" ? null : v })}
              />
            </View>
            <View style={styles.cell}>
              <Text style={styles.cellLabel}>{t("distance")}</Text>
              <Select<string>
                compact
                value={filters.maxKm === null ? "any" : String(filters.maxKm)}
                placeholder={t("distance")}
                options={[{ value: "any", label: t("anyOption") }, ...DISTANCES.map((d) => ({ value: String(d), label: `${d} km` }))]}
                onChange={(v) => {
                  if (v !== "any" && !coords) void requestLocation();
                  set({ maxKm: v === "any" ? null : Number(v) });
                }}
              />
            </View>
            <View style={styles.cell}>
              <Text style={styles.cellLabel}>{t("workHours")}</Text>
              <Select<ShiftTime | "any">
                compact
                value={filters.workHours ?? "any"}
                placeholder={t("workHours")}
                options={[{ value: "any", label: t("anyOption") }, ...SHIFT_TIMES.map((s) => ({ value: s, label: shiftL(s) }))]}
                onChange={(v) => set({ workHours: v === "any" ? null : v })}
              />
            </View>
            <View style={styles.cell}>
              <Text style={styles.cellLabel}>{t("minPay")}</Text>
              <Select<string>
                compact
                value={filters.minPay ? String(filters.minPay) : "any"}
                placeholder={t("minPay")}
                options={[{ value: "any", label: t("anyOption") }, ...MIN_PAYS.map((p) => ({ value: String(p), label: `$${p}+` }))]}
                onChange={(v) => set({ minPay: v === "any" ? 0 : Number(v) })}
              />
            </View>
          </View>
          {hasPanelFilters(filters) && (
            <Pressable
              onPress={() => set({ employmentType: null, workHours: null, minPay: 0, maxKm: null })}
              accessibilityRole="button"
              style={{ alignSelf: "flex-end" }}
            >
              <Text style={styles.reset}>{t("filterReset")}</Text>
            </Pressable>
          )}
        </View>
      )}

      {status === "denied" && filters.maxKm !== null && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}><Notice tone="info">{t("locationDenied")}</Notice></View>
      )}

      {needsSignIn ? (
        <SignInCard title={t("signInScrap")} />
      ) : view === "list" ? (
        <FlatList
          data={list}
          keyExtractor={(j) => j.id}
          contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={active.isRefetching || scrap.isRefetching} onRefresh={refetch} />}
          renderItem={({ item }) => <JobCard job={item} />}
          ListHeaderComponent={tab === "recent" && list.length > 0 ? <P small muted>{t("recentNote")}</P> : undefined}
          ListEmptyComponent={loading ? <Loading /> : failed ? <Notice tone="error">{t("jobsLoadError")}</Notice> : <EmptyState text={empty} />}
        />
      ) : (
        <View style={{ flex: 1, padding: 16, paddingTop: 4, gap: 10 }}>
          <JobMap jobs={list} activeId={activeId} onSelect={setActiveId} style={{ flex: 1 }} />
          {!loading && list.length === 0 && <Notice tone="info">{empty}</Notice>}
          {selected && (
            <View>
              <Pressable onPress={() => setActiveId(null)} style={styles.closeCard} accessibilityLabel={t("close")}>
                <X size={14} color={colors.foreground} />
              </Pressable>
              <JobCard job={selected} active />
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 8, gap: 6, backgroundColor: colors.card, borderBottomWidth: 1, borderColor: colors.border },
  title: { fontSize: 22, fontWeight: "800", color: colors.foreground, letterSpacing: -0.4 },
  tab: { paddingVertical: 10, borderBottomWidth: 2, borderColor: "transparent" },
  tabOn: { borderColor: colors.foreground },
  tabText: { fontSize: 15, fontWeight: "600", color: colors.mutedForeground },
  tabTextOn: { color: colors.foreground, fontWeight: "700" },
  searchWrap: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  search: { paddingHorizontal: 12, borderRadius: radius.lg, backgroundColor: colors.card, height: 46, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, borderWidth: 0, paddingLeft: 0, height: 44, backgroundColor: "transparent" },
  toolbar: { paddingHorizontal: 16, paddingBottom: 8, gap: 8 },
  filterBtn: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  filterBtnOn: { borderColor: colors.brand, backgroundColor: colors.accent },
  filterText: { fontSize: 13.5, fontWeight: "600", color: colors.foreground },
  count: { flex: 1, fontSize: 13, color: colors.mutedForeground },
  panel: { marginHorizontal: 16, marginBottom: 8, padding: 12, gap: 10, backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border },
  panelGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cell: { width: "47%", flexGrow: 1, gap: 4 },
  cellLabel: { fontSize: 12.5, fontWeight: "600", color: colors.mutedForeground },
  reset: { fontSize: 13.5, fontWeight: "600", color: colors.brandStrong, padding: 4 },
  closeCard: { position: "absolute", right: 8, top: -10, zIndex: 2, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
});
