// Real map (Apple Maps on iOS, Google Maps on Android) — the web app used an illustrated placeholder.
import { router } from "expo-router";
import { LocateFixed } from "lucide-react-native";
import { useEffect, useMemo, useRef } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { Text } from "./Text";
import MapView, { Marker, type Region } from "react-native-maps";
import type { Job } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { useLocation } from "@/lib/location";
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

export function JobMap({ jobs, activeId, onSelect, style, showLocate = true }: {
  jobs: Job[];
  activeId?: string | null;
  onSelect?: (id: string) => void;
  style?: StyleProp<ViewStyle>;
  showLocate?: boolean;
}) {
  const { t } = useT();
  const { coords, requestLocation, status } = useLocation();
  const ref = useRef<MapView>(null);
  const initial = useMemo(() => regionFor(jobs), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (jobs.length) ref.current?.animateToRegion(regionFor(jobs), 350);
  }, [jobs.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const locate = async () => {
    const c = coords ?? (await requestLocation());
    if (c) ref.current?.animateToRegion({ ...c, latitudeDelta: 0.25, longitudeDelta: 0.25 }, 400);
  };

  return (
    <View style={[styles.wrap, style]}>
      <MapView ref={ref} style={StyleSheet.absoluteFill} initialRegion={initial} showsUserLocation={status === "granted"} toolbarEnabled={false}>
        {jobs.filter((j) => j.latitude || j.longitude).map((j) => {
          const active = activeId === j.id;
          return (
            <Marker
              key={j.id}
              coordinate={{ latitude: j.latitude, longitude: j.longitude }}
              onPress={() => (onSelect ? onSelect(j.id) : router.push(`/job/${j.id}`))}
              tracksViewChanges={false}
              zIndex={active ? 10 : 1}
            >
              <View style={[styles.pin, active && styles.pinActive]}>
                <Text style={styles.pinText}>${j.payMin}</Text>
              </View>
            </Marker>
          );
        })}
      </MapView>
      {showLocate && (
        <Pressable onPress={locate} style={styles.locate}>
          <LocateFixed size={16} color={colors.brand} />
          <Text style={styles.locateText}>{t("myLocation")}</Text>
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
  locate: { position: "absolute", right: 12, bottom: 12, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#fff", borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: colors.border },
  locateText: { fontSize: 13, fontWeight: "600", color: colors.foreground },
});
