// Unit tests for src/lib/map-search.ts (지도 검색: 영역 검색, 임시 반경 확대, 핀 묶음).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fanPositions, groupPins, isInAustralia, movedEnough, regionForRadius, ringPoints, searchArea, visibleRadiusKm, zoomToCluster,
} from "../src/lib/map-search.ts";
import { customJobs, distanceKm } from "../src/lib/job-match.ts";

const surry = { latitude: -33.886, longitude: 151.211 };
const at = (id, latitude, longitude, over = {}) => ({ id, latitude, longitude, category: "Cafes", ...over });
// ~1 km of latitude
const kmNorth = (p, km) => ({ latitude: p.latitude + km / 111.2, longitude: p.longitude });

test("area search keeps only jobs inside the radius and skips jobs without a workplace", () => {
  const near = kmNorth(surry, 3), far = kmNorth(surry, 8);
  const jobs = [at("near", near.latitude, near.longitude), at("far", far.latitude, far.longitude), at("none", null, null), at("zero", 0, 0)];
  const r = searchArea(jobs, surry, 5);
  assert.deepEqual(r.jobs.map((j) => j.id), ["near"]);
  assert.equal(r.extraKm, 0);
  assert.equal(r.radiusKm, 5);
  assert.equal(r.exhausted, false);
});

test("0 results → widens by 10 km steps and stops at the first hit", () => {
  const p18 = kmNorth(surry, 18), p27 = kmNorth(surry, 27);
  const r = searchArea([at("18", p18.latitude, p18.longitude), at("27", p27.latitude, p27.longitude)], surry, 5);
  assert.equal(r.extraKm, 20); // 5 → 15 (none) → 25 (finds 18 km, not 27 km)
  assert.deepEqual(r.jobs.map((j) => j.id), ["18"]);
  assert.equal(r.radiusKm, 5); // saved radius untouched
});

test("widening stops at +30 km", () => {
  const p40 = kmNorth(surry, 40);
  const r = searchArea([at("40", p40.latitude, p40.longitude)], surry, 5);
  assert.deepEqual(r.jobs, []);
  assert.equal(r.extraKm, 30);
  assert.equal(r.exhausted, true);
});

test("GPS mode only inside Australia", () => {
  assert.equal(isInAustralia(surry), true);
  assert.equal(isInAustralia({ latitude: -42.88, longitude: 147.33 }), true); // Hobart
  assert.equal(isInAustralia({ latitude: 37.57, longitude: 126.98 }), false); // Seoul
  assert.equal(isInAustralia({ latitude: -36.85, longitude: 174.76 }), false); // Auckland
});

test("same exact spot fans out, nearby spots cluster, lone jobs are pins", () => {
  const view = { latitudeDelta: 0.1, longitudeDelta: 0.1 };
  const jobs = [
    at("a", -33.8861, 151.2111), at("b", -33.8861, 151.2111), at("c", -33.8861, 151.2111), // same building
    at("d", -33.9501, 151.1501), at("e", -33.9502, 151.1503), // two shops next door
    at("f", -33.80, 151.30), // alone
    at("a", -33.8861, 151.2111), // duplicate id → counted once
  ];
  const out = groupPins(jobs, view);
  const byKind = (k) => out.filter((p) => p.kind === k);
  assert.equal(byKind("fan").length, 1);
  assert.deepEqual(byKind("fan")[0].jobs.map((j) => j.id), ["a", "b", "c"]);
  assert.equal(byKind("cluster").length, 1);
  assert.deepEqual(byKind("cluster")[0].jobs.map((j) => j.id).sort(), ["d", "e"]);
  assert.deepEqual(byKind("pin").map((p) => p.job.id), ["f"]);
});

test("zoomed out, a same-spot group and a neighbour merge into one cluster", () => {
  const out = groupPins([at("a", -33.88, 151.21), at("b", -33.88, 151.21), at("c", -33.881, 151.212)], { latitudeDelta: 20, longitudeDelta: 20 });
  assert.equal(out.length, 1);
  assert.equal(out[0].kind, "cluster");
  assert.equal(out[0].jobs.length, 3);
});

test("fan markers sit evenly around the real spot at the same screen distance", () => {
  const view = { longitudeDelta: 0.05 };
  const pts = fanPositions(surry, 4, view, 350, 40);
  assert.equal(pts.length, 4);
  const d = pts.map((p) => distanceKm(surry, p));
  for (const x of d) assert.ok(Math.abs(x - d[0]) < d[0] * 0.02);
  assert.ok(pts[0].latitude > surry.latitude); // first one at 12 o'clock
  assert.ok(pts[1].longitude > surry.longitude); // then clockwise
});

test("tapping a cluster always zooms in", () => {
  const cur = { latitudeDelta: 0.2, longitudeDelta: 0.2 };
  const r = zoomToCluster([surry, kmNorth(surry, 0.2)], cur);
  assert.ok(r.latitudeDelta <= cur.latitudeDelta / 2);
  assert.ok(r.latitude > surry.latitude && r.latitude < kmNorth(surry, 0.2).latitude);
});

test("re-search button only after a real pan or zoom", () => {
  const base = regionForRadius(surry, 10);
  assert.equal(movedEnough(base, { ...base, latitude: base.latitude + base.latitudeDelta * 0.05 }), false);
  assert.equal(movedEnough(base, { ...base, longitude: base.longitude + base.longitudeDelta * 0.4 }), true);
  assert.equal(movedEnough(base, { ...base, latitudeDelta: base.latitudeDelta * 2, longitudeDelta: base.longitudeDelta * 2 }), true);
});

test("visible radius is clamped and the radius view covers the circle", () => {
  const r = regionForRadius(surry, 10);
  assert.ok(visibleRadiusKm(r) >= 10 && visibleRadiusKm(r) <= 14);
  assert.equal(visibleRadiusKm({ ...surry, latitudeDelta: 40, longitudeDelta: 40 }), 50);
});

test("temporary ring is a closed loop at the given distance", () => {
  const pts = ringPoints(surry, 15);
  assert.deepEqual(pts[0], pts[pts.length - 1]);
  for (const p of pts) assert.ok(Math.abs(distanceKm(surry, p) - 15) < 0.3);
});

test("맞춤 on one area: saved conditions still apply, saved regions don't", () => {
  const p = { categories: ["Cafes"], employmentTypes: [], workHours: [], minPay: null };
  const far = { id: "r", label: "Perth", latitude: -31.95, longitude: 115.86, radiusKm: 5, position: 1 };
  const jobs = [at("cafe", surry.latitude, surry.longitude, { category: "Cafes", createdAt: "2026-11-01T00:00:00Z", shiftTimes: [] }),
    at("farm", surry.latitude, surry.longitude, { category: "Farm Work", createdAt: "2026-11-02T00:00:00Z", shiftTimes: [] })];
  assert.deepEqual(customJobs(jobs, p, [far]), []); // saved region excludes both
  const inArea = searchArea(customJobs(jobs, p, []).map((m) => m.job), surry, 5);
  assert.deepEqual(inArea.jobs.map((j) => j.id), ["cafe"]); // job type is still required
});
