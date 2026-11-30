import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack, router, type Href } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LoginPromptModal } from "@/components/common";
import { ToastProvider } from "@/components/toast";
import { AuthProvider, useAuth } from "@/lib/auth";
import { REQUIRE_PHONE_VERIFICATION } from "@/lib/features";
import { SUIT_FONTS, setFontsReady, suit } from "@/lib/fonts";
import { LanguageProvider } from "@/lib/i18n";
import { LocationProvider } from "@/lib/location";
import { takePostSetupRoute } from "@/lib/onboarding";
import { APP_ROUTES } from "@/lib/protected-routes";
import { RecentJobsProvider } from "@/lib/recent-jobs";
import { SubscriptionProvider } from "@/lib/subscription";
import { colors } from "@/lib/theme";
import { WorkforceProvider } from "@/lib/workforce/store";

// Keep the splash screen up until SUIT is loaded and the saved login is read, so the first screen
// is already the right one (login or home) and text never flashes in the system font.
void SplashScreen.preventAutoHideAsync().catch(() => {});

// Per-screen options for gated routes; anything not listed uses the stack defaults.
const SCREEN_OPTIONS: Partial<Record<(typeof APP_ROUTES)[number], object>> = {
  "(tabs)": { headerShown: false },
  paywall: { presentation: "modal" },
  notifications: { presentation: "modal" },
};

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
  const [fontsLoaded, fontError] = useFonts(SUIT_FONTS);
  const fontsSettled = fontsLoaded || !!fontError;
  // If loading fails the app still opens, in the system font.
  setFontsReady(fontsLoaded && !fontError);
  if (!fontsSettled) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <AuthProvider>
            <LocationProvider>
              <RecentJobsProvider>
              <SubscriptionProvider>
                <WorkforceProvider>
                  <ToastProvider>
                    <StatusBar style="dark" />
                    <RootStack />
                    <LoginPromptModal />
                  </ToastProvider>
                </WorkforceProvider>
              </SubscriptionProvider>
              </RecentJobsProvider>
            </LocationProvider>
          </AuthProvider>
        </LanguageProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/**
 * Login-only app. Steps: sign in → verify mobile number → pick account type (구직자/고용주) → app.
 * Each step is the only screen that exists until it is done; finishing a step, signing out or
 * deleting the account flips the guards and expo-router moves to the right screen by itself.
 */
function RootStack() {
  const { user, roles, initialized } = useAuth();
  // While the phone check is switched off (no SMS provider yet), every signed-in user counts as verified.
  const phoneVerified = !REQUIRE_PHONE_VERIFICATION || !!user?.phone_confirmed_at;
  const ready = !!user && phoneVerified && roles.length > 0;

  useEffect(() => {
    if (initialized) SplashScreen.hide();
  }, [initialized]);

  // A brand-new account goes on to fill in its profile / business once the gate opens.
  useEffect(() => {
    if (!ready) return;
    const next = takePostSetupRoute();
    if (next) setTimeout(() => router.push(next as Href), 0);
  }, [ready]);

  if (!initialized) return null;

  return (
    <Stack
      screenOptions={{
        headerTransparent: false,
        headerShadowVisible: false,
        headerTintColor: colors.foreground,
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: suit("700"),
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={ready}>
        {APP_ROUTES.map((name) => (
          <Stack.Screen key={name} name={name} options={SCREEN_OPTIONS[name]} />
        ))}
      </Stack.Protected>
      <Stack.Protected guard={!!user && !phoneVerified}>
        <Stack.Screen name="phone-verify" options={{ headerShown: false, animation: "fade" }} />
      </Stack.Protected>
      {/* Sign in, and later the account-type step (auth.tsx shows it once the phone is verified). */}
      <Stack.Protected guard={!user || (phoneVerified && roles.length === 0)}>
        <Stack.Screen name="auth" options={{ headerShown: false, animation: "fade" }} />
      </Stack.Protected>
      {/* Deep-link landing pages (OAuth, email links) work in both states. */}
      <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" />
    </Stack>
  );
}
