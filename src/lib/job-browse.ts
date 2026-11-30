// Pure job-browsing logic for the 채용공고 screen: category chips, filters, newest-first order,
// and the device-local "recently viewed" list. No React or app imports at runtime, so it is
// unit-tested directly with Node (tests/job-browse.test.mjs).
import type { EmploymentType, Job, JobCategory, ShiftTime } from "./domain";

// ------------------------------------------------------------------ category chips (ALL first)
export type CategoryChip =
  | "All" | "Cafes" | "Restaurants" | "Retail" | "Cleaning" | "Warehouse" | "Delivery"
  | "Events" | "Hospitality" | "Farm Work" | "Admin" | "Tutoring" | "Care";

export const CATEGORY_CHIP_KEYS: CategoryChip[] = [
  "All", "Cafes", "Restaurants", "Retail", "Cleaning", "Warehouse", "Delivery",
  "Events", "Hospitality", "Farm Work", "Admin", "Tutoring", "Care",
];

const CHIP_CATEGORIES: Record<Exclude<CategoryChip, "All">, JobCategory[]> = {
  Cafes: ["Cafes"],
  Restaurants: ["Restaurants", "Kitchen Hand"],
  Retail: ["Retail"],
  Cleaning: ["Cleaning", "Housekeeping"],
  Warehouse: ["Warehouse"],
  Delivery: ["Delivery"],
  Events: ["Events"],
  Hospitality: ["Bars", "Hotel", "Resort", "Tourism"],
  "Farm Work": ["Farm Work", "Packing Shed"],
  Admin: ["Admin"],
  Tutoring: ["Tutoring"],
  Care: ["Aged Care", "Childcare"],
};

export function matchesCategory(job: Pick<Job, "category">, chip: CategoryChip): boolean {
  return chip === "All" || CHIP_CATEGORIES[chip].includes(job.category);
}

// ------------------------------------------------------------------ filters
export type BrowseFilters = {
  keyword: string; // job title, category or business name
  region: string; // suburb, postcode or state
  category: CategoryChip;
  employmentType: EmploymentType | null;
  workHours: ShiftTime | null;
  minPay: number; // 0 = any
  maxKm: number | null; // null = any
};

export const EMPTY_FILTERS: BrowseFilters = {
  keyword: "", region: "", category: "All", employmentType: null, workHours: null, minPay: 0, maxKm: null,
};

export function hasPanelFilters(f: BrowseFilters) {
  return f.employmentType !== null || f.workHours !== null || f.minPay > 0 || f.maxKm !== null;
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Applies the search fields, chip and filter panel. Keeps the input order (newest first from the API).
 * `distanceKm` returns null when the user's location is unknown; those jobs are not hidden by distance.
 */
export function filterJobs<J extends Job>(jobs: J[], f: BrowseFilters, distanceKm: (j: J) => number | null = () => null): J[] {
  const kw = norm(f.keyword);
  const rg = norm(f.region);
  return jobs.filter((j) => {
    if (!matchesCategory(j, f.category)) return false;
    if (kw && !`${j.title} ${j.business} ${j.category}`.toLowerCase().includes(kw)) return false;
    if (rg && !`${j.suburb} ${j.postcode} ${j.state} ${j.address}`.toLowerCase().includes(rg)) return false;
    if (f.employmentType && j.employmentType !== f.employmentType) return false;
    if (f.workHours && !j.shiftTimes.includes(f.workHours)) return false;
    if (f.minPay > 0 && Math.max(j.payMin, j.payMax) < f.minPay) return false;
    if (f.maxKm !== null) {
      const d = distanceKm(j);
      if (d !== null && d > f.maxKm) return false;
    }
    return true;
  });
}

/** Newest first by real post time (created_at). */
export function sortNewest<J extends Pick<Job, "createdAt">>(jobs: J[]): J[] {
  return [...jobs].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

// ------------------------------------------------------------------ recently viewed (30 days, on device)
export type RecentEntry = { id: string; viewedAt: number };
export const RECENT_DAYS = 30;
export const RECENT_MAX = 100;
const DAY_MS = 86_400_000;

export function pruneRecent(entries: RecentEntry[], now: number): RecentEntry[] {
  const cutoff = now - RECENT_DAYS * DAY_MS;
  return entries.filter((e) => e.viewedAt >= cutoff).sort((a, b) => b.viewedAt - a.viewedAt).slice(0, RECENT_MAX);
}

export function addRecent(entries: RecentEntry[], id: string, now: number): RecentEntry[] {
  return pruneRecent([{ id, viewedAt: now }, ...entries.filter((e) => e.id !== id)], now);
}

/** Jobs in the order they were viewed (most recent first); jobs no longer listed are skipped. */
export function recentJobs<J extends Pick<Job, "id">>(jobs: J[], entries: RecentEntry[]): J[] {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  return entries.map((e) => byId.get(e.id)).filter((j): j is J => !!j);
}

/** Parses stored JSON defensively (bad or old data → empty list). */
export function parseRecent(raw: string | null): RecentEntry[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v.filter((e): e is RecentEntry => !!e && typeof e.id === "string" && typeof e.viewedAt === "number");
  } catch {
    return [];
  }
}
