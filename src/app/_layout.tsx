import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LoginPromptModal } from "@/components/common";
import { ToastProvider } from "@/components/toast";
import { AuthProvider } from "@/lib/auth";
import { SUIT_FONTS, setFontsReady, suit } from "@/lib/fonts";
import { LanguageProvider } from "@/lib/i18n";
import { LocationProvider } from "@/lib/location";
import { RecentJobsProvider } from "@/lib/recent-jobs";
import { SubscriptionProvider } from "@/lib/subscription";
import { colors } from "@/lib/theme";
import { WorkforceProvider } from "@/lib/workforce/store";

// Keep the splash screen up until SUIT is loaded so text never flashes in the system font.
void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
  const [fontsLoaded, fontError] = useFonts(SUIT_FONTS);
  const fontsSettled = fontsLoaded || !!fontError;
  // If loading fails the app still opens, in the system font.
  setFontsReady(fontsLoaded && !fontError);
  useEffect(() => {
    if (fontsSettled) SplashScreen.hide();
  }, [fontsSettled]);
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
                      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                      <Stack.Screen name="auth" options={{ presentation: "modal", headerShown: false }} />
                      <Stack.Screen name="paywall" options={{ presentation: "modal" }} />
                      <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
                      <Stack.Screen name="notifications" options={{ presentation: "modal" }} />
                    </Stack>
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
