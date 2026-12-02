// 맞춤공고 matching (Product Spec §4.2 / §4.3). Pure, unit-tested in tests/job-match.test.mjs.
// - Saved areas (max 3) and job types are hard conditions: jobs outside every area or of another
//   type are not shown. A job inside several areas is listed once, tagged with each area.
// - Pay, employment type and work hours are ranked: more real matches first, then newest.
// - Missing or negotiable job info is "확인 필요" (check), never guessed as a match or a miss.
// - No percentages or scores are shown; the UI shows up to two real reasons plus a detail list.
// The .ts extension lets Node run this file directly in unit tests (Metro and tsc accept it too).
import { matchesCategory, sortNewest, type CategoryChip } from "./job-browse.ts";
import type { EmploymentType, Job, ShiftTime } from "./domain";

export type PreferredRegion = { id: string; label: string; latitude: number; longitude: number; radiusKm: number; position: number };
export type JobPreferences = {
  categories: Exclude<CategoryChip, "All">[];
  employmentTypes: EmploymentType[];
  workHours: ShiftTime[];
  minPay: number | null;
};
export const EMPTY_PREFERENCES: JobPreferences = { categories: [], employmentTypes: [], workHours: [], minPay: null };

export type ReasonKind = "region" | "category" | "pay" | "employment" | "hours";
export type ReasonStatus = "match" | "check" | "miss";
export type Reason = { kind: ReasonKind; status: ReasonStatus; regionLabel?: string; km?: number };
export type JobMatch<J> = { job: J; reasons: Reason[]; regionLabels: string[]; matches: number; misses: number };

export function hasPreferences(p: JobPreferences, regions: PreferredRegion[]) {
  return regions.length > 0 || p.categories.length > 0 || p.employmentTypes.length > 0 || p.workHours.length > 0 || (p.minPay ?? 0) > 0;
}

export function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

type Matchable = Pick<Job, "id" | "category" | "employmentType" | "shiftTimes" | "payMin" | "payMax" | "createdAt"> & {
  latitude: number | null;
  longitude: number | null;
};

/** Returns null when the job must not appear in 맞춤공고. */
export function matchJob<J extends Matchable>(job: J, p: JobPreferences, regions: PreferredRegion[]): JobMatch<J> | null {
  const reasons: Reason[] = [];
  let regionLabels: string[] = [];

  if (regions.length > 0) {
    if (job.latitude == null || job.longitude == null) return null; // no real workplace → can't place it
    const inside = regions
      .map((r) => ({ r, km: distanceKm(r, { latitude: job.latitude!, longitude: job.longitude! }) }))
      .filter((x) => x.km <= x.r.radiusKm)
      .sort((a, b) => a.km - b.km);
    if (inside.length === 0) return null;
    regionLabels = [...inside].sort((a, b) => a.r.position - b.r.position).map((x) => x.r.label);
    reasons.push({ kind: "region", status: "match", regionLabel: inside[0].r.label, km: Math.round(inside[0].km * 10) / 10 });
  }

  if (p.categories.length > 0) {
    if (!p.categories.some((c) => matchesCategory(job, c))) return null;
    reasons.push({ kind: "category", status: "match" });
  }

  if ((p.minPay ?? 0) > 0) {
    const top = Math.max(job.payMin || 0, job.payMax || 0);
    reasons.push({ kind: "pay", status: top <= 0 ? "check" : top >= (p.minPay as number) ? "match" : "miss" });
  }
  if (p.employmentTypes.length > 0) {
    reasons.push({ kind: "employment", status: job.employmentType ? (p.employmentTypes.includes(job.employmentType) ? "match" : "miss") : "check" });
  }
  if (p.workHours.length > 0) {
    reasons.push({
      kind: "hours",
      status: job.shiftTimes.length === 0 ? "check" : job.shiftTimes.some((s) => p.workHours.includes(s)) ? "match" : "miss",
    });
  }

  const matches = reasons.filter((r) => r.status === "match").length;
  const misses = reasons.filter((r) => r.status === "miss").length;
  if (matches === 0) return null; // nothing actually matches → not a recommendation
  return { job, reasons, regionLabels, matches, misses };
}

/** 맞춤공고 list: unique by job id, most real matches first, then fewer misses, then newest. */
export function customJobs<J extends Matchable>(jobs: J[], p: JobPreferences, regions: PreferredRegion[]): JobMatch<J>[] {
  if (!hasPreferences(p, regions)) return [];
  const seen = new Set<string>();
  const out: JobMatch<J>[] = [];
  for (const job of sortNewest(jobs)) {
    if (seen.has(job.id)) continue;
    seen.add(job.id);
    const m = matchJob(job, p, regions);
    if (m) out.push(m);
  }
  // Array.prototype.sort is stable, so equal ranks keep the newest-first order from above.
  return out.sort((a, b) => b.matches - a.matches || a.misses - b.misses);
}

/** Up to two matched reasons for the card, in a fixed, readable order. */
export function topReasons(reasons: Reason[], max = 2): Reason[] {
  const order: ReasonKind[] = ["region", "category", "pay", "hours", "employment"];
  return reasons
    .filter((r) => r.status === "match")
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    .slice(0, max);
}
