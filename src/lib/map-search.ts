// 지도 검색 (Product Spec §4.3, SCREEN_MAP §2.2). Pure, unit-tested in tests/map-search.test.mjs.
// - One search area at a time: a saved region chip, GPS (temporary), or "이 지역 재검색" on the map.
// - 0 results → widen only this search by 10 km steps, at most +30 km, stop at the first hit.
//   The saved radius is never changed.
// - Pins: nearby jobs merge into a "공고 N개" cluster; several jobs at the exact same spot fan out
//   around it (zooming in can't separate them, so they are never a cluster on their own).
// The .ts extension lets Node run this file directly in unit tests (Metro and tsc accept it too).
import { distanceKm } from "./job-match.ts";

export type LatLng = { latitude: number; longitude: number };
export type MapRegion = LatLng & { latitudeDelta: number; longitudeDelta: number };
type Placed = { id: string; latitude: number | null; longitude: number | null };

export const EXPAND_STEP_KM = 10;
export const MAX_EXTRA_KM = 30;
export const GPS_RADIUS_KM = 10;

const hasCoords = (j: Placed) => j.latitude != null && j.longitude != null && !(j.latitude === 0 && j.longitude === 0);

export type AreaResult<J> = {
  jobs: J[];
  /** The radius the user set (saved region radius, GPS default or the re-search radius). */
  radiusKm: number;
  /** Temporary extra distance used for this search only (0, 10, 20 or 30). */
  extraKm: number;
  /** True when nothing was found even at +30 km. */
  exhausted: boolean;
};

export function searchArea<J extends Placed>(jobs: J[], center: LatLng, radiusKm: number): AreaResult<J> {
  const placed = jobs.filter(hasCoords).map((j) => ({ j, km: distanceKm(center, { latitude: j.latitude!, longitude: j.longitude! }) }));
  for (let extra = 0; extra <= MAX_EXTRA_KM; extra += EXPAND_STEP_KM) {
    const hits = placed.filter((x) => x.km <= radiusKm + extra).map((x) => x.j);
    if (hits.length) return { jobs: hits, radiusKm, extraKm: extra, exhausted: false };
  }
  return { jobs: [], radiusKm, extraKm: MAX_EXTRA_KM, exhausted: true };
}

/** Mainland Australia + Tasmania (rough bounding box). GPS mode is only used inside it. */
export function isInAustralia(p: LatLng) {
  return p.latitude <= -9 && p.latitude >= -44 && p.longitude >= 112 && p.longitude <= 154;
}

/** A map region that shows a circle of `km` around `center` with a little margin. */
export function regionForRadius(center: LatLng, km: number): MapRegion {
  const latitudeDelta = (km * 2 * 1.3) / 111;
  const longitudeDelta = latitudeDelta / Math.max(0.2, Math.cos((center.latitude * Math.PI) / 180));
  return { ...center, latitudeDelta, longitudeDelta };
}

/** Half of the shorter side of the visible map, in km (radius for "이 지역 재검색" with no area). */
export function visibleRadiusKm(r: MapRegion) {
  const ns = r.latitudeDelta * 111;
  const ew = r.longitudeDelta * 111 * Math.cos((r.latitude * Math.PI) / 180);
  return Math.max(1, Math.min(50, Math.round(Math.min(ns, ew) / 2)));
}

/** Did the user pan or zoom far enough from the searched view to offer "이 지역 재검색"? */
export function movedEnough(from: MapRegion, to: MapRegion) {
  const dLat = Math.abs(from.latitude - to.latitude) / from.latitudeDelta;
  const dLng = Math.abs(from.longitude - to.longitude) / from.longitudeDelta;
  const zoom = to.latitudeDelta / from.latitudeDelta;
  return dLat > 0.2 || dLng > 0.2 || zoom > 1.5 || zoom < 1 / 1.5;
}

export type MapPoint<J> =
  | { kind: "pin"; key: string; coordinate: LatLng; job: J }
  | { kind: "fan"; key: string; coordinate: LatLng; jobs: J[] }
  | { kind: "cluster"; key: string; coordinate: LatLng; jobs: J[] };

const spotKey = (p: LatLng) => `${p.latitude.toFixed(6)},${p.longitude.toFixed(6)}`;

/**
 * Groups jobs for the current view. The grid is anchored to fixed coordinates, so pins don't
 * jump between clusters while panning. `cells` = grid cells across the visible width.
 */
export function groupPins<J extends Placed>(jobs: J[], view: Pick<MapRegion, "latitudeDelta" | "longitudeDelta">, cells = 5): MapPoint<J>[] {
  const cellLng = view.longitudeDelta / cells;
  const cellLat = view.latitudeDelta / (cells * 1.6); // phone maps are taller than wide
  const spots = new Map<string, { coordinate: LatLng; jobs: J[] }>();
  const seen = new Set<string>();
  for (const j of jobs) {
    if (!hasCoords(j) || seen.has(j.id)) continue;
    seen.add(j.id);
    const coordinate = { latitude: j.latitude!, longitude: j.longitude! };
    const k = spotKey(coordinate);
    const s = spots.get(k);
    if (s) s.jobs.push(j);
    else spots.set(k, { coordinate, jobs: [j] });
  }
  const cellsMap = new Map<string, { key: string; coordinate: LatLng; jobs: J[] }[]>();
  for (const [key, s] of spots) {
    const c = `${Math.floor(s.coordinate.latitude / cellLat)}:${Math.floor(s.coordinate.longitude / cellLng)}`;
    const list = cellsMap.get(c) ?? [];
    list.push({ key, ...s });
    cellsMap.set(c, list);
  }
  const out: MapPoint<J>[] = [];
  for (const [cell, group] of cellsMap) {
    if (group.length === 1) {
      const s = group[0];
      out.push(s.jobs.length === 1
        ? { kind: "pin", key: s.jobs[0].id, coordinate: s.coordinate, job: s.jobs[0] }
        : { kind: "fan", key: `fan:${s.key}`, coordinate: s.coordinate, jobs: s.jobs });
      continue;
    }
    const all = group.flatMap((s) => s.jobs);
    const lat = group.reduce((a, s) => a + s.coordinate.latitude * s.jobs.length, 0) / all.length;
    const lng = group.reduce((a, s) => a + s.coordinate.longitude * s.jobs.length, 0) / all.length;
    out.push({ kind: "cluster", key: `cluster:${cell}`, coordinate: { latitude: lat, longitude: lng }, jobs: all });
  }
  return out;
}

/**
 * Where to draw each marker of a same-spot group: evenly around the real spot, `px` points away
 * on screen whatever the zoom. Starts at 12 o'clock and goes clockwise.
 */
export function fanPositions(center: LatLng, n: number, view: Pick<MapRegion, "longitudeDelta">, mapWidthPx: number, px = 0): LatLng[] {
  const ring = px || Math.max(38, n * 9);
  const degPerPxLng = view.longitudeDelta / Math.max(1, mapWidthPx);
  const degPerPxLat = degPerPxLng * Math.cos((center.latitude * Math.PI) / 180);
  return Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return {
      latitude: center.latitude + Math.cos(a) * ring * degPerPxLat,
      longitude: center.longitude + Math.sin(a) * ring * degPerPxLng,
    };
  });
}

/** Region that zooms in on a cluster: its jobs with margin, and always at least 2× closer. */
export function zoomToCluster(points: LatLng[], current: Pick<MapRegion, "latitudeDelta" | "longitudeDelta">): MapRegion {
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.min(current.latitudeDelta / 2, Math.max(0.004, (maxLat - minLat) * 1.6)),
    longitudeDelta: Math.min(current.longitudeDelta / 2, Math.max(0.004, (maxLng - minLng) * 1.6)),
  };
}

/** Points of a circle (for the dashed "임시 확대" ring — map circles can't be dashed). */
export function ringPoints(center: LatLng, km: number, steps = 72): LatLng[] {
  const dLat = km / 111.2;
  const dLng = dLat / Math.max(0.2, Math.cos((center.latitude * Math.PI) / 180));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (2 * Math.PI * i) / steps;
    return { latitude: center.latitude + Math.cos(a) * dLat, longitude: center.longitude + Math.sin(a) * dLng };
  });
}
