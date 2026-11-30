// Design tokens — Toss-style: light gray page, white cards, one brand blue, quiet shadows.
// Key names are kept from the original theme so every screen picks up the new look.
//
// Contrast (WCAG 2.1), measured:
//   foreground #191F28 on background #F5F7FA  15.4 : 1
//   mutedForeground #6B7684 on card #FFFFFF    4.6 : 1   (on #F5F7FA: 4.3 : 1, use for 14px+ only)
//   white on brand #3182F6                      3.7 : 1   (AA for large/bold text only → buttons are 15px+ bold)
//   brandStrong #1B64DA on white                5.4 : 1   (use for small blue text and links)
export const colors = {
  background: "#F5F7FA",
  foreground: "#191F28",
  card: "#FFFFFF",
  brand: "#3182F6",
  brandStrong: "#1B64DA",
  brandForeground: "#FFFFFF",
  secondary: "#F2F4F6",
  muted: "#F2F4F6",
  mutedForeground: "#6B7684",
  subtle: "#8B95A1",
  accent: "#E8F3FF",
  accentForeground: "#1B64DA",
  destructive: "#F04452",
  destructiveSoft: "#FFEEEE",
  success: "#03B26C",
  successSoft: "#E5F8EF",
  warning: "#FFB331",
  warningSoft: "#FFF6E5",
  warningForeground: "#5C3B00",
  border: "#E5EAF1",
  input: "#E5EAF1",
  mapBg: "#E8F3FF",
} as const;

export const radius = { sm: 8, md: 10, lg: 12, xl: 16, xxl: 20, pill: 999 } as const;
export const space = (n: number) => n * 4;

export const shadow = {
  card: {
    shadowColor: "#191F28",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
} as const;
