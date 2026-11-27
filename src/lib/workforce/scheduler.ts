// Scheduling service (ported from the web app's src/lib/workforce/scheduler.ts).
// Today: a deterministic greedy solver on the device.
// Future: POST the same ScheduleRequest to an OR-Tools CP-SAT backend (EXPO_PUBLIC_SCHEDULER_API_URL).
import { randomUUID } from "expo-crypto";
import {
  BLOCKS, blockById, blockHours,
  type DayKey, type Employee, type ScheduleRequest, type ScheduleResponse, type Shift, type StaffingRequirement,
} from "./types";

export function isAvailable(e: Employee, day: DayKey, blockId: string) {
  const a = e.availability[day];
  const b = blockById(blockId);
  return !!a && a.start <= b.start && a.end >= b.end;
}

export function hoursFor(employeeId: string, shifts: Shift[]) {
  return shifts.filter((s) => s.employeeId === employeeId).reduce((n, s) => n + blockHours(blockById(s.blockId)), 0);
}

/** Greedy with scarcity ordering, role coverage and hour balancing. */
function mockSolve(req: ScheduleRequest): Shift[] {
  const shifts: Shift[] = [...(req.lockedShifts ?? [])];
  const hours = new Map(req.employees.map((e) => [e.id, hoursFor(e.id, shifts)]));
  const busy = new Set(shifts.map((s) => `${s.employeeId}|${s.day}|${s.blockId}`));
  const candidatesFor = (r: StaffingRequirement) => req.employees.filter((e) => isAvailable(e, r.day, r.blockId));

  // Hardest slots first (fewest candidates relative to demand)
  const reqs = [...req.requirements].sort(
    (a, b) => candidatesFor(a).length / a.minStaff - candidatesFor(b).length / b.minStaff,
  );

  for (const r of reqs) {
    const len = blockHours(blockById(r.blockId));
    let assigned = shifts.filter((s) => s.day === r.day && s.blockId === r.blockId).length;
    const pool = candidatesFor(r).filter((e) => !busy.has(`${e.id}|${r.day}|${r.blockId}`));
    let roleCovered = !r.requiredRole || shifts.some(
      (s) => s.day === r.day && s.blockId === r.blockId && req.employees.find((e) => e.id === s.employeeId)?.role === r.requiredRole,
    );

    while (assigned < r.minStaff) {
      const ok = pool.filter((e) => (hours.get(e.id) ?? 0) + len <= e.maxWeeklyHours && !busy.has(`${e.id}|${r.day}|${r.blockId}`));
      if (!ok.length) break;
      ok.sort((a, b) => {
        const roleA = !roleCovered && a.role === r.requiredRole ? -100 : 0;
        const roleB = !roleCovered && b.role === r.requiredRole ? -100 : 0;
        const gapA = (hours.get(a.id) ?? 0) / a.preferredWeeklyHours;
        const gapB = (hours.get(b.id) ?? 0) / b.preferredWeeklyHours;
        return roleA + gapA * 10 - (roleB + gapB * 10);
      });
      const pick = ok[0];
      shifts.push({ id: randomUUID(), employeeId: pick.id, day: r.day, blockId: r.blockId });
      busy.add(`${pick.id}|${r.day}|${r.blockId}`);
      hours.set(pick.id, (hours.get(pick.id) ?? 0) + len);
      if (pick.role === r.requiredRole) roleCovered = true;
      assigned++;
    }
  }
  return shifts;
}

export async function generateSchedule(req: ScheduleRequest): Promise<ScheduleResponse> {
  const apiUrl = process.env.EXPO_PUBLIC_SCHEDULER_API_URL;
  const t0 = Date.now();
  if (apiUrl) {
    const res = await fetch(`${apiUrl}/schedule/optimize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
    if (!res.ok) throw new Error(`Scheduler error ${res.status}`);
    return (await res.json()) as ScheduleResponse;
  }
  await new Promise((r) => setTimeout(r, 900)); // short pause so the result feels considered
  return { shifts: mockSolve(req), solver: "mock-greedy", durationMs: Date.now() - t0 };
}

// ---------- analysis ----------

export type Coverage = { day: DayKey; blockId: string; required: number; assigned: number; requiredRole?: string; roleMissing: boolean };

export function coverage(employees: Employee[], shifts: Shift[], reqs: StaffingRequirement[]): Coverage[] {
  return reqs.map((r) => {
    const here = shifts.filter((s) => s.day === r.day && s.blockId === r.blockId);
    const roleMissing = !!r.requiredRole && !here.some((s) => employees.find((e) => e.id === s.employeeId)?.role === r.requiredRole);
    return { day: r.day, blockId: r.blockId, required: r.minStaff, assigned: here.length, requiredRole: r.requiredRole, roleMissing };
  });
}

/** Insights are returned as translation keys + values so the screen can show them in ko/en. */
export type Insight = {
  id: string;
  level: "critical" | "warning" | "info" | "success";
  kind: "short" | "noRole" | "max" | "low" | "ok";
  day?: DayKey;
  blockId?: string;
  role?: string;
  shortBy?: number;
  coverName?: string;
  name?: string;
  hours?: number;
  preferred?: number;
};

export function analyze(employees: Employee[], shifts: Shift[], reqs: StaffingRequirement[]): Insight[] {
  const out: Insight[] = [];
  const first = (n: string) => n.split(" ")[0];
  for (const c of coverage(employees, shifts, reqs)) {
    const b = blockById(c.blockId);
    if (c.assigned < c.required) {
      const cover = employees.find(
        (e) => isAvailable(e, c.day, c.blockId)
          && !shifts.some((s) => s.employeeId === e.id && s.day === c.day && s.blockId === c.blockId)
          && hoursFor(e.id, shifts) + blockHours(b) <= e.maxWeeklyHours,
      );
      out.push({ id: `short-${c.day}-${c.blockId}`, level: "critical", kind: "short", day: c.day, blockId: c.blockId, shortBy: c.required - c.assigned, coverName: cover ? first(cover.name) : undefined });
    } else if (c.roleMissing) {
      out.push({ id: `role-${c.day}-${c.blockId}`, level: "warning", kind: "noRole", day: c.day, blockId: c.blockId, role: c.requiredRole });
    }
  }
  for (const e of employees) {
    const h = hoursFor(e.id, shifts);
    if (h >= e.maxWeeklyHours) out.push({ id: `max-${e.id}`, level: "warning", kind: "max", name: first(e.name), hours: e.maxWeeklyHours });
    else if (shifts.length && h < e.preferredWeeklyHours * 0.5) out.push({ id: `low-${e.id}`, level: "info", kind: "low", name: first(e.name), hours: h, preferred: e.preferredWeeklyHours });
  }
  if (shifts.length && !out.some((i) => i.level === "critical")) out.unshift({ id: "ok", level: "success", kind: "ok" });
  return out;
}

export function replacementsFor(shift: Shift, employees: Employee[], shifts: Shift[]) {
  const current = employees.find((e) => e.id === shift.employeeId);
  const len = blockHours(blockById(shift.blockId));
  return employees
    .filter((e) => e.id !== shift.employeeId)
    .filter((e) => isAvailable(e, shift.day, shift.blockId))
    .filter((e) => !shifts.some((s) => s.employeeId === e.id && s.day === shift.day && s.blockId === shift.blockId))
    .map((e) => ({ employee: e, hours: hoursFor(e.id, shifts), sameRole: e.role === current?.role }))
    .filter((r) => r.hours + len <= r.employee.maxWeeklyHours)
    .sort((a, b) => Number(b.sameRole) - Number(a.sameRole) || a.hours - b.hours)
    .slice(0, 4);
}

export const DEFAULT_BLOCKS = BLOCKS;
