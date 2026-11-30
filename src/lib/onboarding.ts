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
