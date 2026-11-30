// Feature switches read from .env / eas.json (EXPO_PUBLIC_*). Changing one needs an app restart
// (and a new build for TestFlight / store builds).

/**
 * Mobile number check right after sign-in (Product Spec §5). OFF until an SMS provider (e.g. Twilio)
 * is connected in Supabase → Authentication → Sign In / Providers → Phone; with it ON and no SMS
 * provider nobody can get past the phone step. Turn on with EXPO_PUBLIC_REQUIRE_PHONE_VERIFICATION=true.
 * Must be ON before launch.
 */
export const REQUIRE_PHONE_VERIFICATION = process.env.EXPO_PUBLIC_REQUIRE_PHONE_VERIFICATION === "true";
