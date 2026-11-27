import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LoginPromptModal } from "@/components/common";
import { ToastProvider } from "@/components/toast";
import { AuthProvider } from "@/lib/auth";
import { LanguageProvider } from "@/lib/i18n";
import { LocationProvider } from "@/lib/location";
import { SubscriptionProvider } from "@/lib/subscription";
import { colors } from "@/lib/theme";
import { WorkforceProvider } from "@/lib/workforce/store";

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <AuthProvider>
            <LocationProvider>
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
                        headerTitleStyle: { fontWeight: "700" },
                        headerBackButtonDisplayMode: "minimal",
                        contentStyle: { backgroundColor: colors.background },
                      }}
                    >
                      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                      <Stack.Screen name="auth" options={{ presentation: "modal", headerShown: false }} />
                      <Stack.Screen name="paywall" options={{ presentation: "modal" }} />
                      <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
                    </Stack>
                    <LoginPromptModal />
                  </ToastProvider>
                </WorkforceProvider>
              </SubscriptionProvider>
            </LocationProvider>
          </AuthProvider>
        </LanguageProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
