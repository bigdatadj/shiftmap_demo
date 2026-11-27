// Colors converted from the Lovable web theme (src/styles.css, OKLCH → hex).
export const colors = {
  background: "#fafcfe",
  foreground: "#081431",
  card: "#ffffff",
  brand: "#1f5de8",
  brandForeground: "#ffffff",
  secondary: "#eef4fc",
  muted: "#f1f4fa",
  mutedForeground: "#5a6475",
  accent: "#e6f1ff",
  accentForeground: "#063cb7",
  destructive: "#e62c2c",
  destructiveSoft: "#fdecec",
  success: "#10ae65",
  successSoft: "#e5f7ee",
  warning: "#efa831",
  warningSoft: "#fdf3e1",
  warningForeground: "#341a09",
  border: "#dde4ec",
  input: "#d7dfe9",
  mapBg: "#edf4fe",
} as const;

export const radius = { sm: 8, md: 10, lg: 12, xl: 16, xxl: 20, pill: 999 } as const;
export const space = (n: number) => n * 4;

export const shadow = {
  card: {
    shadowColor: "#0b1a45",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
} as const;
