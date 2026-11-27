// Workforce management domain types (ported unchanged from the web app's src/lib/workforce/types.ts).
// Shaped so they can be sent as-is to a future OR-Tools CP-SAT scheduling API.

export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export const DAYS: { key: DayKey; en: string; ko: string; shortEn: string; shortKo: string }[] = [
  { key: "mon", en: "Monday", ko: "월요일", shortEn: "Mon", shortKo: "월" },
  { key: "tue", en: "Tuesday", ko: "화요일", shortEn: "Tue", shortKo: "화" },
  { key: "wed", en: "Wednesday", ko: "수요일", shortEn: "Wed", shortKo: "수" },
  { key: "thu", en: "Thursday", ko: "목요일", shortEn: "Thu", shortKo: "목" },
  { key: "fri", en: "Friday", ko: "금요일", shortEn: "Fri", shortKo: "금" },
  { key: "sat", en: "Saturday", ko: "토요일", shortEn: "Sat", shortKo: "토" },
  { key: "sun", en: "Sunday", ko: "일요일", shortEn: "Sun", shortKo: "일" },
];

export type Role = "Barista" | "Kitchen" | "Floor" | "Cashier" | "Supervisor";
export const ROLES: Role[] = ["Barista", "Kitchen", "Floor", "Cashier", "Supervisor"];
export const ROLE_KO: Record<Role, string> = { Barista: "바리스타", Kitchen: "주방", Floor: "홀", Cashier: "캐셔", Supervisor: "매니저" };

export type SkillLevel = "Trainee" | "Intermediate" | "Senior";
export const SKILLS: SkillLevel[] = ["Trainee", "Intermediate", "Senior"];
export const SKILL_KO: Record<SkillLevel, string> = { Trainee: "수습", Intermediate: "중급", Senior: "숙련" };

/** Time block (hour-of-day, 24h). */
export type TimeBlock = { id: string; en: string; ko: string; start: number; end: number };
export const BLOCKS: TimeBlock[] = [
  { id: "am", en: "Morning", ko: "오전", start: 7, end: 11 },
  { id: "mid", en: "Midday", ko: "점심", start: 11, end: 15 },
  { id: "pm", en: "Afternoon", ko: "오후", start: 15, end: 18 },
  { id: "eve", en: "Evening", ko: "저녁", start: 18, end: 22 },
];

export type DayAvailability = { start: number; end: number } | null;
export type Availability = Record<DayKey, DayAvailability>;

export type Employee = {
  id: string;
  name: string;
  role: Role;
  skill: SkillLevel;
  availability: Availability;
  maxWeeklyHours: number;
  preferredWeeklyHours: number;
  unavailableNote: string;
  color: string; // tone key a–f
};

export type Shift = { id: string; employeeId: string; day: DayKey; blockId: string };

export type StaffingRequirement = { day: DayKey; blockId: string; minStaff: number; requiredRole?: Role };

export type ScheduleRequest = {
  employees: Employee[];
  requirements: StaffingRequirement[];
  blocks: TimeBlock[];
  lockedShifts?: Shift[];
};

export type ScheduleResponse = { shifts: Shift[]; solver: "mock-greedy" | "cp-sat"; durationMs: number };

export const fmtHour = (h: number) => `${String(h).padStart(2, "0")}:00`;
export const blockHours = (b: TimeBlock) => b.end - b.start;
export const blockById = (id: string) => BLOCKS.find((b) => b.id === id)!;
