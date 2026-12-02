// 맞춤 구직조건 storage (tables job_preferences + preferred_regions, owner-only RLS).
import type { EmploymentType, ShiftTime } from "./domain";
import type { CategoryChip } from "./job-browse";
import { EMPTY_PREFERENCES, type JobPreferences, type PreferredRegion } from "./job-match";
import { supabase } from "./supabase";

export const MAX_REGIONS = 3;
export const REGION_RADII = [3, 5, 10, 20, 30, 50];

type PrefRow = { categories: string[]; employment_types: string[]; work_hours: string[]; min_pay: number | string | null };
type RegionRow = { id: string; label: string; latitude: number; longitude: number; radius_km: number; position: number };

export async function fetchPreferences(userId: string): Promise<{ prefs: JobPreferences; regions: PreferredRegion[] }> {
  const [p, r] = await Promise.all([
    supabase.from("job_preferences").select("categories, employment_types, work_hours, min_pay").eq("user_id", userId).maybeSingle(),
    supabase.from("preferred_regions").select("id, label, latitude, longitude, radius_km, position").eq("user_id", userId).order("position"),
  ]);
  if (p.error) throw p.error;
  if (r.error) throw r.error;
  const row = p.data as PrefRow | null;
  const prefs: JobPreferences = row
    ? {
        categories: row.categories as Exclude<CategoryChip, "All">[],
        employmentTypes: row.employment_types as EmploymentType[],
        workHours: row.work_hours as ShiftTime[],
        minPay: row.min_pay == null ? null : Number(row.min_pay),
      }
    : EMPTY_PREFERENCES;
  const regions = ((r.data ?? []) as RegionRow[]).map((x) => ({
    id: x.id, label: x.label, latitude: x.latitude, longitude: x.longitude, radiusKm: x.radius_km, position: x.position,
  }));
  return { prefs, regions };
}

export async function savePreferences(userId: string, p: JobPreferences) {
  const { error } = await supabase.from("job_preferences").upsert({
    user_id: userId,
    categories: p.categories,
    employment_types: p.employmentTypes,
    work_hours: p.workHours,
    min_pay: p.minPay,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function addRegion(userId: string, existing: PreferredRegion[], r: { label: string; latitude: number; longitude: number; radiusKm: number }) {
  const used = new Set(existing.map((x) => x.position));
  const position = [1, 2, 3].find((n) => !used.has(n));
  if (!position) throw new Error("REGION_LIMIT_REACHED");
  const { error } = await supabase.from("preferred_regions").insert({
    user_id: userId, label: r.label, latitude: r.latitude, longitude: r.longitude, radius_km: r.radiusKm, position,
  });
  if (error) throw error;
}

export async function updateRegionRadius(id: string, radiusKm: number) {
  const { error } = await supabase.from("preferred_regions").update({ radius_km: radiusKm }).eq("id", id);
  if (error) throw error;
}

export async function deleteRegion(id: string) {
  const { error } = await supabase.from("preferred_regions").delete().eq("id", id);
  if (error) throw error;
}
