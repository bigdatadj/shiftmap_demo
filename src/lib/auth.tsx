// Auth session + role context (same model as the web app's src/lib/auth.tsx).
import type { Session, User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "./supabase";

export type Role = "seeker" | "employer" | "admin";

interface AuthValue {
  user: User | null;
  session: Session | null;
  roles: Role[];
  loading: boolean;
  isAdmin: boolean;
  isEmployer: boolean;
  isSeeker: boolean;
  signOut: () => Promise<void>;
  refreshRoles: () => Promise<Role[]>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [rolesLoading, setRolesLoading] = useState(true);

  const loadRoles = useCallback(async (userId: string | undefined): Promise<Role[]> => {
    if (!userId) {
      setRoles([]);
      setRolesLoading(false);
      return [];
    }
    setRolesLoading(true);
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    const next = (data ?? []).map((r: { role: string }) => r.role as Role);
    setRoles(next);
    setRolesLoading(false);
    return next;
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      // Don't await Supabase calls inside this callback (it can deadlock the auth lock).
      setTimeout(() => void loadRoles(next?.user?.id), 0);
      setSessionLoading(false);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      void loadRoles(data.session?.user?.id);
      setSessionLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadRoles]);

  const value: AuthValue = {
    user: session?.user ?? null,
    session,
    roles,
    loading: sessionLoading || (!!session && rolesLoading),
    isAdmin: roles.includes("admin"),
    isEmployer: roles.includes("employer"),
    isSeeker: roles.includes("seeker"),
    signOut: async () => {
      await supabase.auth.signOut();
    },
    refreshRoles: () => loadRoles(session?.user?.id),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
