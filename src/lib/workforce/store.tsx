// Device-local workforce store (AsyncStorage) — same behaviour as the web app's localStorage store.
// Swap for database tables later (Lovable roadmap "Phase 4").
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { SEED_EMPLOYEES, SEED_REQUIREMENTS } from "./seed";
import type { Availability, Employee, Shift, StaffingRequirement } from "./types";

type State = {
  employees: Employee[];
  shifts: Shift[];
  requirements: StaffingRequirement[];
  currentEmployeeId: string; // demo "logged in as" staff member
};

type Ctx = State & {
  ready: boolean;
  addEmployee: (e: Omit<Employee, "id" | "color">) => void;
  updateEmployee: (id: string, patch: Partial<Employee>) => void;
  removeEmployee: (id: string) => void;
  setShifts: (s: Shift[]) => void;
  addShift: (s: Omit<Shift, "id">) => void;
  updateShift: (id: string, patch: Partial<Shift>) => void;
  removeShift: (id: string) => void;
  clearShifts: () => void;
  setAvailability: (id: string, a: Availability) => void;
  setCurrentEmployee: (id: string) => void;
  reset: () => void;
};

const KEY = "shiftmap.workforce.v1";
const initial = (): State => ({
  employees: SEED_EMPLOYEES,
  shifts: [],
  requirements: SEED_REQUIREMENTS,
  currentEmployeeId: SEED_EMPLOYEES[0].id,
});

const WorkforceContext = createContext<Ctx | null>(null);
const tones = ["a", "b", "c", "d", "e", "f"];

export function WorkforceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setState({ ...initial(), ...JSON.parse(raw) });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const patch = (fn: (s: State) => Partial<State>) => setState((s) => ({ ...s, ...fn(s) }));

  const value: Ctx = {
    ...state,
    ready,
    addEmployee: (e) => patch((s) => ({ employees: [...s.employees, { ...e, id: randomUUID(), color: tones[s.employees.length % 6] }] })),
    updateEmployee: (id, p) => patch((s) => ({ employees: s.employees.map((e) => (e.id === id ? { ...e, ...p } : e)) })),
    removeEmployee: (id) => patch((s) => ({
      employees: s.employees.filter((e) => e.id !== id),
      shifts: s.shifts.filter((x) => x.employeeId !== id),
      currentEmployeeId: s.currentEmployeeId === id ? (s.employees.find((e) => e.id !== id)?.id ?? "") : s.currentEmployeeId,
    })),
    setShifts: (shifts) => patch(() => ({ shifts })),
    addShift: (sh) => patch((s) => ({ shifts: [...s.shifts, { ...sh, id: randomUUID() }] })),
    updateShift: (id, p) => patch((s) => ({ shifts: s.shifts.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
    removeShift: (id) => patch((s) => ({ shifts: s.shifts.filter((x) => x.id !== id) })),
    clearShifts: () => patch(() => ({ shifts: [] })),
    setAvailability: (id, a) => patch((s) => ({ employees: s.employees.map((e) => (e.id === id ? { ...e, availability: a } : e)) })),
    setCurrentEmployee: (id) => patch(() => ({ currentEmployeeId: id })),
    reset: () => setState(initial()),
  };
  return <WorkforceContext.Provider value={value}>{children}</WorkforceContext.Provider>;
}

export function useWorkforce() {
  const c = useContext(WorkforceContext);
  if (!c) throw new Error("useWorkforce must be used inside WorkforceProvider");
  return c;
}
