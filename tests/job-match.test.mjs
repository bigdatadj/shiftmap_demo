// Unit tests for src/lib/job-match.ts (맞춤공고).
import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_PREFERENCES, customJobs, hasPreferences, matchJob, topReasons } from "../src/lib/job-match.ts";

const job = (over) => ({
  id: "j", category: "Cafes", employmentType: "Casual", shiftTimes: ["Morning"], payMin: 30, payMax: 34,
  latitude: -33.886, longitude: 151.211, createdAt: "2026-11-27T00:00:00Z", ...over,
});
const surry = { id: "r1", label: "Surry Hills", latitude: -33.886, longitude: 151.211, radiusKm: 5, position: 1 };
const bondi = { id: "r2", label: "Bondi", latitude: -33.891, longitude: 151.274, radiusKm: 10, position: 2 };
const perth = { id: "r3", label: "Perth", latitude: -31.953, longitude: 115.857, radiusKm: 20, position: 3 };

test("no preferences → no recommendations", () => {
  assert.equal(hasPreferences(EMPTY_PREFERENCES, []), false);
  assert.deepEqual(customJobs([job()], EMPTY_PREFERENCES, []), []);
});

test("saved areas are hard conditions; a job in several areas is listed once with every area tag", () => {
  const jobs = [job({ id: "sydney" }), job({ id: "melb", latitude: -37.814, longitude: 144.963 }), job({ id: "sydney" })];
  const out = customJobs(jobs, EMPTY_PREFERENCES, [surry, bondi, perth]);
  assert.deepEqual(out.map((m) => m.job.id), ["sydney"]);
  assert.deepEqual(out[0].regionLabels, ["Surry Hills", "Bondi"]);
  assert.equal(out[0].reasons[0].regionLabel, "Surry Hills"); // nearest area first
});

test("jobs without coordinates are not guessed into an area", () => {
  assert.equal(matchJob(job({ latitude: null, longitude: null }), EMPTY_PREFERENCES, [surry]), null);
});

test("job type is a hard condition (grouped chips)", () => {
  const p = { ...EMPTY_PREFERENCES, categories: ["Restaurants"] };
  assert.equal(matchJob(job({ category: "Cafes" }), p, []), null);
  assert.ok(matchJob(job({ category: "Kitchen Hand" }), p, []));
});

test("missing or negotiable info is 확인 필요, not a match or a miss", () => {
  const p = { ...EMPTY_PREFERENCES, minPay: 30, workHours: ["Evening"] };
  const m = matchJob(job({ payMin: 0, payMax: 0, shiftTimes: [] }), { ...p, categories: ["Cafes"] }, []);
  assert.deepEqual(m.reasons.map((r) => [r.kind, r.status]), [["category", "match"], ["pay", "check"], ["hours", "check"]]);
  // with nothing actually matching, the job is not recommended
  assert.equal(matchJob(job({ payMin: 0, payMax: 0, shiftTimes: [] }), p, []), null);
});

test("ranking: more real matches first, then fewer misses, then newest", () => {
  const p = { ...EMPTY_PREFERENCES, minPay: 30, workHours: ["Morning"], employmentTypes: ["Casual"] };
  const jobs = [
    job({ id: "one-match-new", payMin: 20, payMax: 25, shiftTimes: ["Evening"], createdAt: "2026-11-30T00:00:00Z" }),
    job({ id: "three-old", createdAt: "2026-11-01T00:00:00Z" }),
    job({ id: "three-new", createdAt: "2026-11-29T00:00:00Z" }),
    job({ id: "two-match", employmentType: "Part-time", createdAt: "2026-11-28T00:00:00Z" }),
  ];
  assert.deepEqual(customJobs(jobs, p, []).map((m) => m.job.id), ["three-new", "three-old", "two-match", "one-match-new"]);
});

test("card shows at most two matched reasons, area first", () => {
  const p = { ...EMPTY_PREFERENCES, categories: ["Cafes"], minPay: 30, workHours: ["Morning"] };
  const m = matchJob(job(), p, [surry]);
  assert.deepEqual(topReasons(m.reasons).map((r) => r.kind), ["region", "category"]);
});
