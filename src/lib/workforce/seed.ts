// Demo staff and staffing needs (ported unchanged from the web app's src/lib/workforce/mock-data.ts).
import { DAYS, type Availability, type Employee, type Role, type StaffingRequirement } from "./types";

const av = (m: Partial<Availability>): Availability => ({
  mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null, ...m,
});
const full = { start: 7, end: 22 };
const am = { start: 7, end: 15 };
const pm = { start: 15, end: 22 };
const day = { start: 7, end: 18 };

export const SEED_EMPLOYEES: Employee[] = [
  { id: "e1", name: "Jisoo Park", role: "Barista", skill: "Senior", maxWeeklyHours: 20, preferredWeeklyHours: 20, unavailableNote: "Uni classes Tue/Thu", color: "a",
    availability: av({ mon: am, wed: am, fri: full, sat: full, sun: am }) },
  { id: "e2", name: "Minji Kim", role: "Barista", skill: "Intermediate", maxWeeklyHours: 24, preferredWeeklyHours: 16, unavailableNote: "", color: "b",
    availability: av({ mon: full, tue: pm, wed: pm, thu: full, sat: day }) },
  { id: "e3", name: "Jiwon Lee", role: "Floor", skill: "Intermediate", maxWeeklyHours: 30, preferredWeeklyHours: 24, unavailableNote: "No Sundays", color: "c",
    availability: av({ mon: day, tue: day, wed: full, thu: day, fri: pm, sat: full }) },
  { id: "e4", name: "Liam Nguyen", role: "Kitchen", skill: "Senior", maxWeeklyHours: 38, preferredWeeklyHours: 30, unavailableNote: "", color: "d",
    availability: av({ tue: full, wed: full, thu: full, fri: full, sat: full }) },
  { id: "e5", name: "Sofia Rossi", role: "Cashier", skill: "Trainee", maxWeeklyHours: 20, preferredWeeklyHours: 15, unavailableNote: "Working holiday — 2nd job Mon", color: "e",
    availability: av({ tue: am, thu: pm, fri: pm, sat: pm, sun: full }) },
  { id: "e6", name: "Hiro Tanaka", role: "Supervisor", skill: "Senior", maxWeeklyHours: 38, preferredWeeklyHours: 32, unavailableNote: "", color: "f",
    availability: av({ mon: full, tue: full, wed: day, thu: day, fri: full }) },
  { id: "e7", name: "Ana Souza", role: "Floor", skill: "Trainee", maxWeeklyHours: 16, preferredWeeklyHours: 12, unavailableNote: "Evenings only weekdays", color: "a",
    availability: av({ mon: pm, wed: pm, fri: pm, sun: full }) },
  { id: "e8", name: "Chloe Martin", role: "Barista", skill: "Intermediate", maxWeeklyHours: 32, preferredWeeklyHours: 28, unavailableNote: "", color: "b",
    availability: av({ tue: am, wed: am, thu: am, fri: am, sat: am }) },
  { id: "e9", name: "Daniel Cho", role: "Floor", skill: "Intermediate", maxWeeklyHours: 30, preferredWeeklyHours: 24, unavailableNote: "TAFE Mon mornings", color: "c",
    availability: av({ mon: pm, tue: pm, wed: pm, thu: pm, fri: pm, sat: pm }) },
  { id: "e10", name: "Priya Singh", role: "Cashier", skill: "Senior", maxWeeklyHours: 30, preferredWeeklyHours: 24, unavailableNote: "", color: "e",
    availability: av({ mon: day, wed: full, thu: full, fri: full, sun: day }) },
];

export const SEED_REQUIREMENTS: StaffingRequirement[] = DAYS.flatMap(({ key }) => {
  const weekend = key === "sat" || key === "sun";
  const fri = key === "fri";
  return [
    { day: key, blockId: "am", minStaff: weekend ? 3 : 2, requiredRole: "Barista" as Role },
    { day: key, blockId: "mid", minStaff: weekend ? 4 : 3, requiredRole: "Kitchen" as Role },
    { day: key, blockId: "pm", minStaff: 2 },
    { day: key, blockId: "eve", minStaff: fri ? 5 : key === "sat" ? 4 : key === "sun" ? 3 : 2, requiredRole: fri ? ("Supervisor" as Role) : undefined },
  ];
});

export const EMPTY_AVAILABILITY: Availability = av({});
