// Real map (Apple Maps on iOS, Google Maps on Android).
// 3차: "공고 N개" clusters (tap → zoom in), same-spot jobs fanned out around the real spot,
// the search area drawn as a circle (saved/GPS radius solid, temporary widening dashed) and an
// "이 지역 재검색" button that appears after the user pans or zooms. Pins never refresh on their own.
// Pure logic lives in src/lib/map-search.ts.
import { router } from "expo-router";
import { LocateFixed, RotateCw } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import MapView, { Circle, Marker, Polyline, type Region } from "react-native-maps";
import { Text } from "./Text";
import type { Job } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { useLocation } from "@/lib/location";
import {
  fanPositions, groupPins, movedEnough, regionForRadius, ringPoints, zoomToCluster, type LatLng, type MapRegion,
} from "@/lib/map-search";
import { colors, radius } from "@/lib/theme";

const AUSTRALIA: Region = { latitude: -27.5, longitude: 134, latitudeDelta: 34, longitudeDelta: 34 };

function regionFor(jobs: Job[]): Region {
  const pts = jobs.filter((j) => j.latitude || j.longitude);
  if (!pts.length) return AUSTRALIA;
  const lats = pts.map((p) => p.latitude);
  const lngs = pts.map((p) => p.longitude);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(0.05, (maxLat - minLat) * 1.4),
    longitudeDelta: Math.max(0.05, (maxLng - minLng) * 1.4),
  };
}

/** The area the pins were searched in. `extraKm` > 0 = widened for this search only. */
export type MapArea = { center: LatLng; radiusKm: number; extraKm: number; kind: "region" | "gps" | "moved" };

export function JobMap({
  jobs, activeId, onSelect, style, showLocate = true, onLocate, locateActive, area, focusKey, onResearch,
}: {
  jobs: Job[];
  activeId?: string | null;
  onSelect?: (id: string) => void;
  style?: StyleProp<ViewStyle>;
  showLocate?: boolean;
  /** Replaces the default "move to my location" (the jobs screen uses it for GPS mode). */
  onLocate?: () => void;
  locateActive?: boolean;
  area?: MapArea | null;
  /** Change it to move the camera to the area (or to fit the jobs when there is no area). */
  focusKey?: string;
  /** Shows "이 지역 재검색" after the user moves the map; called with the visible region. */
  onResearch?: (view: MapRegion) => void;
}) {
  const { t } = useT();
  const { coords, requestLocation, status, locating } = useLocation();
  const ref = useRef<MapView>(null);
  const target = useMemo<Region>(
    () => (area ? regionForRadius(area.center, area.radiusKm + area.extraKm) : regionFor(jobs)),
    [focusKey ?? jobs.length, area?.center.latitude, area?.center.longitude, area?.radiusKm, area?.extraKm], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [view, setView] = useState<Region>(target);
  const [searched, setSearched] = useState<Region>(target);
  const [width, setWidth] = useState(360);
  // Camera moves we make ourselves (focus, cluster zoom) must not offer "이 지역 재검색".
  // The map reshapes regions to its own aspect ratio, so the next region it reports is the baseline.
  const programmatic = useRef(true);
  const moveTo = (r: Region) => {
    programmatic.current = true;
    ref.current?.animateToRegion(r, 350);
  };

  useEffect(() => {
    moveTo(target); // the region the map reports when it settles becomes the new baseline
  }, [target]);

  const points = useMemo(() => groupPins(jobs, view), [jobs, view]);
  const showResearch = !!onResearch && movedEnough(searched, view);

  const select = (id: string) => (onSelect ? onSelect(id) : router.push(`/job/${id}`));
  const locate = async () => {
    if (onLocate) return onLocate();
    const c = coords ?? (await requestLocation());
    if (c) moveTo({ ...c, latitudeDelta: 0.25, longitudeDelta: 0.25 });
  };

  const pin = (job: Job, coordinate: LatLng, key: string, centered = false) => {
    const active = activeId === job.id;
    return (
      <Marker
        key={key}
        coordinate={coordinate}
        onPress={() => select(job.id)}
        tracksViewChanges={false}
        anchor={centered ? { x: 0.5, y: 0.5 } : undefined}
        zIndex={active ? 10 : 2}
      >
        <View style={[styles.pin, active && styles.pinActive]}>
          <Text style={styles.pinText}>${job.payMin}</Text>
        </View>
      </Marker>
    );
  };

  return (
    <View style={[styles.wrap, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <MapView
        ref={ref}
        style={StyleSheet.absoluteFill}
        initialRegion={target}
        showsUserLocation={status === "granted"}
        toolbarEnabled={false}
        onRegionChangeComplete={(r) => {
          setView(r);
          if (programmatic.current) {
            programmatic.current = false;
            setSearched(r);
          }
        }}
      >
        {area && (
          <Circle
            center={area.center}
            radius={area.radiusKm * 1000}
            strokeColor={colors.brand}
            strokeWidth={1.5}
            fillColor="rgba(49,130,246,0.08)"
          />
        )}
        {area && area.extraKm > 0 && (
          <Polyline
            coordinates={ringPoints(area.center, area.radiusKm + area.extraKm)}
            strokeColor={colors.brandStrong}
            strokeWidth={1.5}
            lineDashPattern={[6, 6]}
          />
        )}
        {points.map((p) => {
          if (p.kind === "pin") return pin(p.job, p.coordinate, p.key);
          if (p.kind === "cluster") {
            return (
              <Marker
                key={p.key}
                coordinate={p.coordinate}
                anchor={{ x: 0.5, y: 0.5 }}
                tracksViewChanges={false}
                zIndex={3}
                onPress={() => moveTo(zoomToCluster(p.jobs.map((j) => ({ latitude: j.latitude, longitude: j.longitude })), view))}
              >
                <View style={styles.cluster}>
                  <Text style={styles.clusterText}>{t("mapClusterCount", { n: p.jobs.length })}</Text>
                </View>
              </Marker>
            );
          }
          // Same exact spot: markers fanned out around it, each linked to the real spot.
          const spots = fanPositions(p.coordinate, p.jobs.length, view, width);
          return [
            <Marker key={`${p.key}:dot`} coordinate={p.coordinate} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} zIndex={1}>
              <View style={styles.spot} />
            </Marker>,
            ...p.jobs.map((j, i) => (
              <Polyline key={`${p.key}:line:${j.id}`} coordinates={[p.coordinate, spots[i]]} strokeColor={colors.subtle} strokeWidth={1} />
            )),
            ...p.jobs.map((j, i) => pin(j, spots[i], `${p.key}:${j.id}`, true)),
          ];
        })}
      </MapView>

      {showResearch && (
        <Pressable
          onPress={() => { setSearched(view); onResearch?.(view); }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.research, pressed && { opacity: 0.85 }]}
        >
          <RotateCw size={14} color="#fff" />
          <Text style={styles.researchText}>{t("mapResearch")}</Text>
        </Pressable>
      )}

      {area && (
        <View style={styles.legend} pointerEvents="none">
          <View style={styles.legendRow}>
            <View style={[styles.swatch, { borderColor: colors.brand }]} />
            <Text style={styles.legendText}>
              {t(area.kind === "gps" ? "mapLegendGps" : area.kind === "moved" ? "mapLegendArea" : "mapLegendSaved", { km: area.radiusKm })}
            </Text>
          </View>
          {area.extraKm > 0 && (
            <View style={styles.legendRow}>
              <View style={[styles.swatch, styles.swatchDashed]} />
              <Text style={styles.legendText}>{t("mapLegendExtra", { km: area.extraKm })}</Text>
            </View>
          )}
        </View>
      )}

      {showLocate && (
        <Pressable
          onPress={locate}
          accessibilityRole="button"
          accessibilityState={{ selected: !!locateActive }}
          style={[styles.locate, locateActive && styles.locateOn]}
        >
          {locating ? <ActivityIndicator size="small" color={colors.brand} /> : <LocateFixed size={16} color={locateActive ? "#fff" : colors.brand} />}
          <Text style={[styles.locateText, locateActive && { color: "#fff" }]}>{t("myLocation")}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: "hidden", borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.mapBg },
  pin: { backgroundColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 2, borderColor: "#fff" },
  pinActive: { backgroundColor: colors.foreground, transform: [{ scale: 1.15 }] },
  pinText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  cluster: { backgroundColor: "#fff", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 2, borderColor: colors.brand },
  clusterText: { color: colors.brandStrong, fontWeight: "800", fontSize: 12.5 },
  spot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.foreground, borderWidth: 2, borderColor: "#fff" },
  research: { position: "absolute", top: 12, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.foreground, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 },
  researchText: { color: "#fff", fontSize: 13.5, fontWeight: "700" },
  legend: { position: "absolute", left: 12, bottom: 12, gap: 4, backgroundColor: "rgba(255,255,255,0.94)", borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 7 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendText: { fontSize: 12, fontWeight: "600", color: colors.foreground },
  swatch: { width: 14, height: 0, borderTopWidth: 2 },
  swatchDashed: { borderColor: colors.brandStrong, borderStyle: "dashed" },
  locate: { position: "absolute", right: 12, bottom: 12, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#fff", borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: colors.border },
  locateOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  locateText: { fontSize: 13, fontWeight: "600", color: colors.foreground },
});
