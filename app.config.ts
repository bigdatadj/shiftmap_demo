import type { ExpoConfig } from "expo/config";

// 번들 ID / 패키지명은 App Store Connect·Google Play Console에 등록할 값과 똑같이 맞춰야 해요.
const BUNDLE_ID = process.env.APP_BUNDLE_ID || "com.bigdatadj.shiftmap";

const config: ExpoConfig = {
  name: "ShiftMap",
  slug: "shiftmap-australia",
  owner: "dajeongkwon",
  scheme: "shiftmap",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: false,
    usesAppleSignIn: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSLocationWhenInUseUsageDescription:
        "내 주변 일자리와 거리를 보여주기 위해 위치를 사용해요. / We use your location to show nearby jobs and distances.",
    },
  },
  android: {
    package: BUNDLE_ID,
    adaptiveIcon: {
      backgroundColor: "#1f5de8",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "com.android.vending.BILLING"],
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    "expo-router",
    "expo-status-bar",
    ["expo-splash-screen", { image: "./assets/splash-icon.png", imageWidth: 180, resizeMode: "contain", backgroundColor: "#1f5de8" }],
    "expo-web-browser",
    "expo-localization",
    "expo-apple-authentication",
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "내 주변 일자리와 거리를 보여주기 위해 위치를 사용해요. / We use your location to show nearby jobs and distances.",
      },
    ],
    [
      "react-native-maps",
      {
        // 안드로이드 지도는 Google Maps API 키가 있어야 표시돼요 (iOS는 Apple 지도라 키 불필요).
        androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
      },
    ],
  ],
  experiments: {
    typedRoutes: false,
  },
  extra: {
    eas: {
      // Expo project: https://expo.dev/accounts/dajeongkwon/projects/shiftmap-australia
      projectId: process.env.EAS_PROJECT_ID || "7031ef96-6b88-4e5e-ba29-eb8b5d60be84",
    },
  },
};

export default config;
