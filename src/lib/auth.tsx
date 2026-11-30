// Auth session + role context (same model as the web app's src/lib/auth.tsx).
import type { Session, User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "./supabase";

export type Role = "seeker" | "employer" | "admin";

interface AuthValue {
  user: User | null;
  session: Session | null;
  roles: Role[];
  loading: boolean;
  /** True once the stored session and its roles have been read at launch (never goes back to false). */
  initialized: boolean;
  /** The account type could not be read (e.g. offline). Never treat this as "no account type". */
  rolesError: boolean;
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
  const [initialized, setInitialized] = useState(false);
  const [rolesError, setRolesError] = useState(false);
  const rolesFor = useRef<string | null>(null); // user id whose roles are loaded or loading

  const loadRoles = useCallback(async (userId: string | undefined): Promise<Role[]> => {
    rolesFor.current = userId ?? null;
    if (!userId) {
      setRoles([]);
      setRolesError(false);
      setRolesLoading(false);
      setInitialized(true);
      return [];
    }
    setRolesLoading(true);
    const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    const next = (data ?? []).map((r: { role: string }) => r.role as Role);
    if (rolesFor.current === userId) {
      setRoles(next);
      setRolesError(!!error);
      setRolesLoading(false);
      setInitialized(true);
    }
    return next;
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      // A different user: mark roles as loading right away so the login gate never sees
      // "signed in, no account type" for a moment (token refreshes for the same user don't flicker).
      if ((next?.user?.id ?? null) !== rolesFor.current) {
        rolesFor.current = next?.user?.id ?? null;
        setRoles([]);
        setRolesLoading(!!next?.user);
      }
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
    initialized,
    rolesError,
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
