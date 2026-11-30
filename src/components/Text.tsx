// Drop-in replacement for React Native's <Text> that renders in SUIT.
// Screens keep writing fontWeight: "700"; this turns it into the matching SUIT file.
import { createContext, useContext } from "react";
import { Text as RNText, StyleSheet, type TextProps } from "react-native";
import { fontsReady, suitFamilyFor } from "@/lib/fonts";

// Nested <Text> without its own weight should inherit the parent's face instead of resetting to Regular.
const InsideText = createContext(false);

export function Text({ style, children, ...rest }: TextProps) {
  const nested = useContext(InsideText);
  let resolved = style;
  if (fontsReady()) {
    const flat = StyleSheet.flatten(style) ?? {};
    if (!flat.fontFamily && !(nested && flat.fontWeight == null)) {
      resolved = [style, { fontFamily: suitFamilyFor(flat.fontWeight), fontWeight: undefined }];
    }
  }
  return (
    <RNText style={resolved} {...rest}>
      <InsideText.Provider value>{children}</InsideText.Provider>
    </RNText>
  );
}
