// Unit tests for src/lib/job-browse.ts — run with `npm test` (Node's built-in runner, TypeScript stripped).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMPTY_FILTERS, addRecent, filterJobs, matchesCategory, parseRecent, pruneRecent, recentJobs, sortNewest,
} from "../src/lib/job-browse.ts";
import { seekerStatus } from "../src/lib/seeker-status.ts";

const DAY = 86_400_000;
const job = (over) => ({
  id: "j", title: "Barista", business: "Bean Bar", category: "Cafes", employmentType: "Casual",
  shiftTimes: ["Morning"], payMin: 28, payMax: 32, suburb: "Surry Hills", state: "NSW", postcode: "2010",
  address: "1 Crown St", createdAt: "2026-11-01T00:00:00Z", ...over,
});

test("ALL chip keeps every job; category chips group related categories", () => {
  assert.equal(matchesCategory(job({ category: "Warehouse" }), "All"), true);
  assert.equal(matchesCategory(job({ category: "Kitchen Hand" }), "Restaurants"), true);
  assert.equal(matchesCategory(job({ category: "Cafes" }), "Restaurants"), false);
  assert.equal(matchesCategory(job({ category: "Childcare" }), "Care"), true);
});

test("keyword and region are independent conditions", () => {
  const jobs = [
    job({ id: "a" }),
    job({ id: "b", title: "Cleaner", business: "Sparkle", category: "Cleaning", suburb: "Fitzroy", state: "VIC", postcode: "3065" }),
  ];
  assert.deepEqual(filterJobs(jobs, { ...EMPTY_FILTERS, keyword: "bean" }).map((j) => j.id), ["a"]);
  assert.deepEqual(filterJobs(jobs, { ...EMPTY_FILTERS, region: "3065" }).map((j) => j.id), ["b"]);
  assert.deepEqual(filterJobs(jobs, { ...EMPTY_FILTERS, keyword: "bean", region: "vic" }), []);
});

test("panel filters: employment type, work hours, minimum pay, distance", () => {
  const jobs = [
    job({ id: "a", employmentType: "Casual", shiftTimes: ["Morning"], payMin: 25, payMax: 27 }),
    job({ id: "b", employmentType: "Part-time", shiftTimes: ["Evening"], payMin: 30, payMax: 30 }),
  ];
  assert.deepEqual(filterJobs(jobs, { ...EMPTY_FILTERS, employmentType: "Part-time" }).map((j) => j.id), ["b"]);
  assert.deepEqual(filterJobs(jobs, { ...EMPTY_FILTERS, workHours: "Morning" }).map((j) => j.id), ["a"]);
  assert.deepEqual(filterJobs(jobs, { ...EMPTY_FILTERS, minPay: 28 }).map((j) => j.id), ["b"]);
  const dist = (j) => (j.id === "a" ? 2 : 12);
  assert.deepEqual(filterJobs(jobs, { ...EMPTY_FILTERS, maxKm: 5 }, dist).map((j) => j.id), ["a"]);
  // unknown location never hides jobs
  assert.equal(filterJobs(jobs, { ...EMPTY_FILTERS, maxKm: 5 }).length, 2);
});

test("filtering keeps the newest-first order and sortNewest orders by post time", () => {
  const jobs = [job({ id: "old", createdAt: "2026-10-01T00:00:00Z" }), job({ id: "new", createdAt: "2026-11-20T00:00:00Z" })];
  assert.deepEqual(sortNewest(jobs).map((j) => j.id), ["new", "old"]);
  const sorted = sortNewest(jobs);
  assert.deepEqual(filterJobs(sorted, EMPTY_FILTERS).map((j) => j.id), ["new", "old"]);
});

test("recently viewed: dedupe, newest first, 30-day expiry", () => {
  const now = Date.parse("2026-11-30T00:00:00Z");
  let list = [];
  list = addRecent(list, "a", now - 40 * DAY);
  list = addRecent(list, "b", now - 2 * DAY);
  list = addRecent(list, "c", now - DAY);
  list = addRecent(list, "b", now);
  const pruned = pruneRecent(list, now);
  assert.deepEqual(pruned.map((e) => e.id), ["b", "c"]);
  assert.deepEqual(recentJobs([job({ id: "c" }), job({ id: "b" })], pruned).map((j) => j.id), ["b", "c"]);
  // closed/removed jobs are skipped
  assert.deepEqual(recentJobs([job({ id: "c" })], pruned).map((j) => j.id), ["c"]);
});

test("parseRecent tolerates bad stored data", () => {
  assert.deepEqual(parseRecent(null), []);
  assert.deepEqual(parseRecent("not json"), []);
  assert.deepEqual(parseRecent('{"a":1}'), []);
  assert.deepEqual(parseRecent('[{"id":"x","viewedAt":1},{"id":2}]'), [{ id: "x", viewedAt: 1 }]);
});


test("seekers never see rejection or internal review states", () => {
  assert.equal(seekerStatus("Submitted"), "applied");
  assert.equal(seekerStatus("Hired"), "hired");
  assert.equal(seekerStatus("Rejected"), null);
  assert.equal(seekerStatus("Reviewed"), null);
  assert.equal(seekerStatus("Shortlisted"), null);
});
