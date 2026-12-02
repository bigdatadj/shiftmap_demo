// Route access rules for the root stack (src/app/_layout.tsx).
// The app is login-only: every screen in APP_ROUTES needs a signed-in user with a verified phone
// number and an account type.
// AUTH_ROUTES are shown only while that is not true; PUBLIC_ROUTES are deep-link targets that
// must work in both states. tests/routes.test.mjs fails if a new screen file is not listed here,
// so a new page can never become reachable without signing in by accident.
export const APP_ROUTES = [
  "(tabs)",
  "job/[id]/index",
  "job/[id]/apply",
  "employer/new",
  "employer/business",
  "employer/staff",
  "profile",
  "preferences",
  "saved",
  "visa-extension",
  "paywall",
  "notifications",
  "my-schedule",
  "my-availability",
  "admin",
] as const;

/** Sign-in steps: auth (sign in, then account type) and the phone check between them. */
export const AUTH_ROUTES = ["auth", "phone-verify"] as const;

/** OAuth / email-link landing pages: they create or use the session themselves. */
export const PUBLIC_ROUTES = ["auth-callback", "reset-password"] as const;
