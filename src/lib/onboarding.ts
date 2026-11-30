// Small in-memory hand-offs between the sign-in steps.

// Where to send a brand-new account once setup finishes (seeker → profile, employer → business).
// The auth screen sets it; the root layout reads it after the login gate opens.
let next: string | null = null;

export function setPostSetupRoute(route: string) {
  next = route;
}

export function takePostSetupRoute(): string | null {
  const r = next;
  next = null;
  return r;
}

// The account type picked on the sign-up screen before a social login. The auth screen is
// unmounted during the phone check, so the choice is kept here until the account-type step.
let pendingRole: "seeker" | "employer" | null = null;

export function setPendingRole(role: "seeker" | "employer" | null) {
  pendingRole = role;
}

export function getPendingRole() {
  return pendingRole;
}
