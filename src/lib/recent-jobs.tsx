// "최근 본 공고": job ids the user opened, kept on this device for 30 days (works signed out too).
// Saved jobs (스크랩) live in the database and are not affected by this list.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addRecent, parseRecent, pruneRecent, type RecentEntry } from "./job-browse";

const KEY = "shiftmap.recentJobs.v1";

type Value = { entries: RecentEntry[]; recordView: (jobId: string) => void };
const Ctx = createContext<Value | null>(null);

export function RecentJobsProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<RecentEntry[]>([]);

  useEffect(() => {
    void AsyncStorage.getItem(KEY)
      .then((raw) => setEntries(pruneRecent(parseRecent(raw), Date.now())))
      .catch(() => {});
  }, []);

  const recordView = useCallback((jobId: string) => {
    setEntries((prev) => {
      const next = addRecent(prev, jobId, Date.now());
      void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(() => ({ entries, recordView }), [entries, recordView]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRecentJobs() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useRecentJobs must be used inside RecentJobsProvider");
  return ctx;
}
