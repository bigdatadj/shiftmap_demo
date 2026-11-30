// SUIT typeface (SIL Open Font License 1.1, assets/fonts/SUIT-OFL.txt).
// Loaded at runtime with expo-font so it works in Expo Go and in dev/production builds.
// Each weight is its own family name: Android cannot pick a weight inside a custom family,
// so components ask for "SUIT-Bold" instead of fontWeight "700".
import type { TextStyle } from "react-native";

export const SUIT_FONTS = {
  "SUIT-Regular": require("../../assets/fonts/SUIT-Regular.ttf"),
  "SUIT-Medium": require("../../assets/fonts/SUIT-Medium.ttf"),
  "SUIT-SemiBold": require("../../assets/fonts/SUIT-SemiBold.ttf"),
  "SUIT-Bold": require("../../assets/fonts/SUIT-Bold.ttf"),
  "SUIT-ExtraBold": require("../../assets/fonts/SUIT-ExtraBold.ttf"),
} as const;

export type SuitFamily = keyof typeof SUIT_FONTS;

let ready = false;
/** Set once by the root layout. Until then (or if loading failed) text keeps the system font. */
export function setFontsReady(value: boolean) {
  ready = value;
}
export function fontsReady() {
  return ready;
}

/** Maps a React Native fontWeight to the matching SUIT file. */
export function suitFamilyFor(weight: TextStyle["fontWeight"]): SuitFamily {
  const n = typeof weight === "number" ? weight : weight === "bold" ? 700 : weight === "normal" || weight == null ? 400 : Number(weight) || 400;
  if (n >= 800) return "SUIT-ExtraBold";
  if (n >= 700) return "SUIT-Bold";
  if (n >= 600) return "SUIT-SemiBold";
  if (n >= 500) return "SUIT-Medium";
  return "SUIT-Regular";
}

/** Style fragment for places that take a style object instead of <Text> (tab labels, headers, inputs). */
export function suit(weight: TextStyle["fontWeight"] = "400"): TextStyle {
  return ready ? { fontFamily: suitFamilyFor(weight), fontWeight: undefined } : { fontWeight: weight };
}
