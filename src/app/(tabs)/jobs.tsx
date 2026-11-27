// Browse jobs — list / map (web: src/routes/jobs.index.tsx)
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { MapPin, Search, SlidersHorizontal, X } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CategoryChips } from "@/components/common";
import { JobCard } from "@/components/JobCard";
import { JobMap } from "@/components/JobMap";
import { Button, Chip, Field, Input, Loading, Notice, P, Row, Segmented, Sheet } from "@/components/ui";
import { DISTANCES, EMPLOYMENT_TYPES, SHIFT_TIMES, matchesChip, type ChipKey, type EmploymentType, type ShiftTime } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { fetchActiveJobs } from "@/lib/jobs-api";
import { useLocation } from "@/lib/location";
import { supabaseConfigured } from "@/lib/supabase";
import { colors, radius } from "@/lib/theme";

export default function Jobs() {
  const { t, emp, shiftL } = useT();
  const params = useLocalSearchParams<{ q?: string; loc?: string; chip?: ChipKey }>();
  const { coords, distanceKm, status, requestLocation } = useLocation();
  const [query, setQuery] = useState(params.q ?? "");
  const [location, setLocation] = useState(params.loc ?? "");
  const [chip, setChip] = useState<ChipKey>(params.chip ?? "All");
  const [empType, setEmpType] = useState<EmploymentType | "All">("All");
  const [distance, setDistance] = useState<number | null>(null);
  const [minPay, setMinPay] = useState(0);
  const [shift, setShift] = useState<ShiftTime | "All">("All");
  const [view, setView] = useState<"list" | "map">("list");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (params.q !== undefined) setQuery(params.q);
    if (params.loc !== undefined) setLocation(params.loc);
    if (params.chip) setChip(params.chip);
  }, [params.q, params.loc, params.chip]);

  const { data: jobs = [], isLoading, refetch, isRefetching } = useQuery({ queryKey: ["jobs", "active"], queryFn: fetchActiveJobs, enabled: supabaseConfigured });

  const filtered = useMemo(() => {
    const list = jobs.filter((j) => {
      if (!matchesChip(j, chip)) return false;
      if (query && !`${j.title} ${j.business}`.toLowerCase().includes(query.toLowerCase())) return false;
      if (location && !`${j.suburb} ${j.state} ${j.postcode}`.toLowerCase().includes(location.toLowerCase())) return false;
      if (empType !== "All" && j.employmentType !== empType) return false;
      if (j.payMin < minPay) return false;
      if (shift !== "All" && !j.shiftTimes.includes(shift)) return false;
      if (distance !== null) {
        const d = distanceKm(j);
        if (d !== null && d > distance) return false;
      }
      return true;
    });
    if (coords) list.sort((a, b) => (distanceKm(a) ?? 1e9) - (distanceKm(b) ?? 1e9));
    return list;
  }, [jobs, chip, query, location, empType, minPay, shift, distance, coords, distanceKm]);

  const hasFilters = chip !== "All" || empType !== "All" || shift !== "All" || minPay > 0 || distance !== null;
  const clear = () => { setChip("All"); setEmpType("All"); setShift("All"); setMinPay(0); setDistance(null); };

  const resultText = isLoading ? t("loading")
    : coords && distance !== null ? t("jobsNear", { n: filtered.length, km: distance })
    : t("jobsFound", { n: filtered.length });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Row gap={8}>
          <Row gap={6} style={[styles.search, { flex: 1 }]}>
            <Search size={16} color={colors.mutedForeground} />
            <Input value={query} onChangeText={setQuery} placeholder={t("searchJobs")} style={styles.searchInput} returnKeyType="search" />
          </Row>
          <Pressable onPress={() => setFiltersOpen(true)} style={[styles.filterBtn, hasFilters && { borderColor: colors.brand }]}>
            <SlidersHorizontal size={18} color={hasFilters ? colors.brand : colors.foreground} />
          </Pressable>
        </Row>
        <Row gap={6} style={styles.search}>
          <MapPin size={16} color={colors.mutedForeground} />
          <Input value={location} onChangeText={setLocation} placeholder={t("searchLocation")} style={styles.searchInput} />
        </Row>
      </View>
      <CategoryChips value={chip} onChange={setChip} />
      <Row style={{ paddingHorizontal: 16, paddingVertical: 8, justifyContent: "space-between" }}>
        <Text style={{ fontWeight: "700", color: colors.foreground, flex: 1 }} numberOfLines={1}>{resultText}</Text>
        <View style={{ width: 170 }}>
          <Segmented value={view} onChange={setView} options={[{ value: "list", label: t("list") }, { value: "map", label: t("map") }]} />
        </View>
      </Row>
      {status === "denied" && <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}><Notice tone="info">{t("locationDenied")}</Notice></View>}

      {view === "list" ? (
        <FlatList
          data={filtered}
          keyExtractor={(j) => j.id}
          contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
          renderItem={({ item }) => <JobCard job={item} />}
          ListEmptyComponent={isLoading ? <Loading /> : <View style={styles.empty}><P muted style={{ textAlign: "center" }}>{t("noJobs")}</P></View>}
        />
      ) : (
        <View style={{ flex: 1, padding: 16, paddingTop: 4, gap: 10 }}>
          <JobMap jobs={filtered} activeId={activeId} onSelect={setActiveId} style={{ flex: 1 }} />
          {activeId && filtered.find((j) => j.id === activeId) && (
            <View>
              <Pressable onPress={() => setActiveId(null)} style={styles.closeCard}><X size={14} color={colors.foreground} /></Pressable>
              <JobCard job={filtered.find((j) => j.id === activeId)!} active />
            </View>
          )}
        </View>
      )}

      <Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} title={t("filters")}>
        <Field label={t("type")}>
          <Row wrap gap={6}>
            {(["All", ...EMPLOYMENT_TYPES] as const).map((e) => (
              <Chip key={e} label={e === "All" ? t("all") : emp(e)} active={empType === e} onPress={() => setEmpType(e)} />
            ))}
          </Row>
        </Field>
        <Field label={t("shift")}>
          <Row wrap gap={6}>
            {(["All", ...SHIFT_TIMES] as const).map((s) => (
              <Chip key={s} label={s === "All" ? t("all") : shiftL(s)} active={shift === s} onPress={() => setShift(s)} />
            ))}
          </Row>
        </Field>
        <Field label={t("distance")} hint={!coords ? t("myLocation") + " →" : undefined}>
          <Row wrap gap={6}>
            <Chip label={t("anyDistance")} active={distance === null} onPress={() => setDistance(null)} />
            {DISTANCES.map((d) => (
              <Chip key={d} label={`${d} km`} active={distance === d} onPress={async () => { if (!coords) await requestLocation(); setDistance(d); }} />
            ))}
          </Row>
        </Field>
        <Field label={t("minPay")}>
          <Input keyboardType="number-pad" value={minPay ? String(minPay) : ""} onChangeText={(v) => setMinPay(Number(v.replace(/\D/g, "")) || 0)} placeholder="$/hr" />
        </Field>
        <Row gap={8} style={{ marginTop: 4 }}>
          {hasFilters && <Button variant="outline" title={t("clear")} onPress={clear} style={{ flex: 1 }} />}
          <Button title={t("done")} onPress={() => setFiltersOpen(false)} style={{ flex: 1 }} />
        </Row>
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6, gap: 8 },
  search: { paddingLeft: 12, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card, height: 44 },
  searchInput: { flex: 1, borderWidth: 0, paddingLeft: 0, height: 42, backgroundColor: "transparent" },
  filterBtn: { width: 44, height: 44, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.card },
  empty: { borderWidth: 1, borderStyle: "dashed", borderColor: colors.border, borderRadius: radius.xl, padding: 32 },
  closeCard: { position: "absolute", right: 8, top: -10, zIndex: 2, width: 26, height: 26, borderRadius: 13, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
});

