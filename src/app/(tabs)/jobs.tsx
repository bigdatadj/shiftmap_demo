// 채용공고 (S-02) — 전체/맞춤/스크랩/최근 본 tabs, two independent search fields, "필터 열기" panel
// (고용형태/거리/근무시간/최저 시급), ALL-first category chips, list/map toggle that keeps filters.
// Newest first by default. Layout follows the final UI package; in list mode everything scrolls together.
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronRight, List, Map as MapIcon, MapPin, Search, SlidersHorizontal, X, type LucideIcon } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { AppHeader } from "@/components/AppHeader";
import { SignInCard } from "@/components/common";
import { JobCard } from "@/components/JobCard";
import { JobMap } from "@/components/JobMap";
import { Text } from "@/components/Text";
import { Button, Chip, EmptyState, Input, Loading, Notice, P, Select } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { DISTANCES, EMPLOYMENT_TYPES, SHIFT_TIMES, type ChipKey, type EmploymentType, type Job, type ShiftTime } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import {
  CATEGORY_CHIP_KEYS, EMPTY_FILTERS, filterJobs, hasPanelFilters, recentJobs, sortNewest, type BrowseFilters, type CategoryChip,
} from "@/lib/job-browse";
import { customJobs, hasPreferences, type JobMatch } from "@/lib/job-match";
import { fetchActiveJobs, fetchSavedJobs } from "@/lib/jobs-api";
import { useLocation } from "@/lib/location";
import { fetchPreferences } from "@/lib/preferences-api";
import { useRecentJobs } from "@/lib/recent-jobs";
import { supabaseConfigured } from "@/lib/supabase";
import { colors, radius, shadow } from "@/lib/theme";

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

  const prefsQ = useQuery({
    queryKey: ["preferences", user?.id],
    enabled: supabaseConfigured && !!user && isSeeker,
    queryFn: () => fetchPreferences(user!.id),
  });
  const prefsSet = !!prefsQ.data && hasPreferences(prefsQ.data.prefs, prefsQ.data.regions);
  // 맞춤공고: real matches only, unique by job id, ranked by matches then newest (src/lib/job-match.ts)
  const matches = useMemo(
    () => (prefsQ.data ? customJobs(active.data ?? [], prefsQ.data.prefs, prefsQ.data.regions) : []),
    [active.data, prefsQ.data],
  );
  const matchById = useMemo(() => new Map(matches.map((m) => [m.job.id, m as JobMatch<Job>])), [matches]);

  const source: Job[] = useMemo(() => {
    if (tab === "scrap") return scrap.data ?? [];
    if (tab === "recent") return recentJobs(active.data ?? [], recent);
    if (tab === "custom") return matches.map((m) => m.job);
    return sortNewest(active.data ?? []);
  }, [tab, scrap.data, active.data, recent, matches]);

  const list = useMemo(() => filterJobs(source, filters, distanceKm), [source, filters, distanceKm]);
  const panelCount = [filters.employmentType, filters.workHours, filters.minPay > 0 ? filters.minPay : null, filters.maxKm].filter((v) => v !== null).length;
  const loading = tab === "custom" ? active.isLoading || prefsQ.isLoading : tab === "scrap" ? scrap.isLoading : active.isLoading;
  const failed = tab === "scrap" ? scrap.isError : tab === "custom" ? active.isError || prefsQ.isError : active.isError;
  const refetch = () => void (tab === "scrap" ? scrap.refetch() : active.refetch());
  const selected = activeId ? list.find((j) => j.id === activeId) : undefined;
  const needsSignIn = tab === "scrap" && !user;

  const catLabel = (c: CategoryChip) =>
    c === "All" ? "ALL" : c === "Hospitality" ? t("chipHospitality") : c === "Care" ? t("chipCare") : chip(c as ChipKey);
  const empty = tab === "custom" ? (prefsSet ? t("customEmpty") : t("customNoPrefs")) : tab === "scrap" ? t("scrapEmpty") : tab === "recent" ? t("recentEmpty") : t("noJobs");
  const filterLabel = `${panelOpen ? t("closeFilters") : t("openFilters")}${panelCount > 0 ? ` · ${panelCount}` : ""}`;

  // Search, filters and chips — shared by list (scrolls with the cards) and map (fixed above the map).
  const controls = (
    <View>
      <View style={styles.block}>
        <View style={styles.search}>
          <Search size={18} color={colors.subtle} />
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
        </View>
        <View style={styles.search}>
          <MapPin size={18} color={colors.subtle} />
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
        </View>

        <Pressable
          onPress={() => setPanelOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityState={{ expanded: panelOpen }}
          style={({ pressed }) => [styles.filterBtn, (panelOpen || panelCount > 0) && styles.filterBtnOn, pressed && { opacity: 0.85 }]}
        >
          <SlidersHorizontal size={17} color={colors.brandStrong} />
          <Text style={styles.filterText}>{filterLabel}</Text>
        </Pressable>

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

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
          {CATEGORY_CHIP_KEYS.map((c) => (
            <Chip key={c} label={catLabel(c)} active={filters.category === c} onPress={() => set({ category: c })} />
          ))}
        </ScrollView>
      </View>

      <View style={styles.toggleWrap}>
        <View style={styles.toggle} accessibilityRole="tablist">
          <ToggleOption icon={List} label={t("list")} on={view === "list"} onPress={() => { setView("list"); setActiveId(null); }} />
          <ToggleOption icon={MapIcon} label={t("map")} on={view === "map"} onPress={() => { setView("map"); setActiveId(null); }} />
        </View>
      </View>

      {status === "denied" && filters.maxKm !== null && (
        <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}><Notice tone="info">{t("locationDenied")}</Notice></View>
      )}
    </View>
  );

  const listHead = (
    <View style={styles.listHead}>
      <Text style={styles.listLabel}>
        {t("jobsListLabel")}
        {!loading && !needsSignIn && <Text style={styles.listCount}>{`  ${list.length}`}</Text>}
      </Text>
      {tab === "custom" && prefsSet ? (
        <Pressable onPress={() => router.push("/preferences")} accessibilityRole="button" hitSlop={6} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
          <Text style={styles.sortLink}>{t("prefsTitle")}</Text>
          <ChevronRight size={14} color={colors.brandStrong} />
        </Pressable>
      ) : (
        <Text style={styles.sort}>{t("sortNewest")}</Text>
      )}
    </View>
  );

  const emptyView = loading ? (
    <Loading />
  ) : failed ? (
    <Notice tone="error">{t("jobsLoadError")}</Notice>
  ) : (
    <View style={{ gap: 12 }}>
      <EmptyState text={empty} />
      {tab === "custom" && (
        <Button
          variant={prefsSet ? "outline" : "primary"}
          title={prefsSet ? t("prefsTitle") : t("setPrefsCta")}
          onPress={() => router.push("/preferences")}
        />
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader title={t("tabJobs")} />
      {/* Top tabs */}
      <View style={styles.tabs}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 22, paddingHorizontal: 20 }}>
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

      {needsSignIn ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          {controls}
          <SignInCard title={t("signInScrap")} />
        </ScrollView>
      ) : view === "list" ? (
        <FlatList
          data={list}
          keyExtractor={(j) => j.id}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <>
              {controls}
              {listHead}
              {tab === "recent" && list.length > 0 && <P small muted style={{ paddingHorizontal: 20, marginBottom: 10 }}>{t("recentNote")}</P>}
            </>
          }
          contentContainerStyle={{ paddingBottom: 40 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          refreshControl={<RefreshControl refreshing={active.isRefetching || scrap.isRefetching} onRefresh={refetch} />}
          renderItem={({ item }) => (
            <View style={{ paddingHorizontal: 20 }}>
              <JobCard job={item} match={tab === "custom" ? matchById.get(item.id) : undefined} />
            </View>
          )}
          ListEmptyComponent={<View style={{ paddingHorizontal: 20 }}>{emptyView}</View>}
        />
      ) : (
        <View style={{ flex: 1 }}>
          {controls}
          <View style={{ flex: 1, paddingHorizontal: 20, paddingBottom: 16, gap: 10 }}>
            <JobMap jobs={list} activeId={activeId} onSelect={setActiveId} style={{ flex: 1 }} />
            {!loading && list.length === 0 && (
              tab === "custom" && !prefsSet ? emptyView : <Notice tone="info">{empty}</Notice>
            )}
            {selected && (
              <View>
                <Pressable onPress={() => setActiveId(null)} style={styles.closeCard} accessibilityLabel={t("close")}>
                  <X size={14} color={colors.foreground} />
                </Pressable>
                <JobCard job={selected} active match={tab === "custom" ? matchById.get(selected.id) : undefined} />
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

function ToggleOption({ icon: Icon, label, on, onPress }: { icon: LucideIcon; label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.toggleOpt, on && styles.toggleOptOn]}>
      <Icon size={16} color={on ? colors.brandStrong : colors.mutedForeground} />
      <Text style={[styles.toggleText, on && { color: colors.brandStrong }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: { backgroundColor: colors.card, borderBottomWidth: 1, borderColor: colors.border },
  tab: { paddingVertical: 12, borderBottomWidth: 2.5, borderColor: "transparent" },
  tabOn: { borderColor: colors.brand },
  tabText: { fontSize: 15, fontWeight: "700", color: colors.subtle },
  tabTextOn: { color: colors.foreground, fontWeight: "800" },
  block: { backgroundColor: colors.card, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, gap: 10 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, borderRadius: radius.lg, backgroundColor: colors.card, height: 48, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, borderWidth: 0, paddingLeft: 0, height: 46, backgroundColor: "transparent" },
  filterBtn: { height: 50, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.card },
  filterBtnOn: { borderColor: colors.brand, backgroundColor: colors.accent },
  filterText: { fontSize: 16, fontWeight: "700", color: colors.brandStrong },
  panel: { padding: 12, gap: 10, backgroundColor: colors.background, borderRadius: radius.xl },
  panelGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cell: { width: "47%", flexGrow: 1, gap: 4 },
  cellLabel: { fontSize: 12.5, fontWeight: "600", color: colors.mutedForeground },
  reset: { fontSize: 13.5, fontWeight: "600", color: colors.brandStrong, padding: 4 },
  toggleWrap: { alignItems: "center", paddingTop: 16, paddingBottom: 4 },
  toggle: { flexDirection: "row", backgroundColor: "#ECF0F5", borderRadius: radius.lg, padding: 4 },
  toggleOpt: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 22, paddingVertical: 9, borderRadius: radius.md },
  toggleOptOn: { backgroundColor: colors.card, ...shadow.card },
  toggleText: { fontSize: 14, fontWeight: "700", color: colors.mutedForeground },
  listHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12 },
  listLabel: { fontSize: 15, fontWeight: "700", color: colors.foreground },
  listCount: { fontSize: 15, fontWeight: "700", color: colors.brandStrong },
  sort: { fontSize: 13, color: colors.mutedForeground },
  sortLink: { fontSize: 13, fontWeight: "700", color: colors.brandStrong },
  closeCard: { position: "absolute", right: 8, top: -10, zIndex: 2, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
});
