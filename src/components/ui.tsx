// Small UI kit — Toss-style tokens from src/lib/theme.ts, SUIT via components/Text.
import { Check, ChevronDown, X } from "lucide-react-native";
import { useState, type ComponentType, type ReactNode } from "react";
import {
  ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Switch, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from "react-native";
import { Text } from "./Text";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { suit } from "@/lib/fonts";
import { colors, radius, shadow } from "@/lib/theme";

// ---------------------------------------------------------------- layout
export function Screen({ children, scroll = true, padded = true, style, edges }: {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  edges?: ("top" | "bottom" | "left" | "right")[];
}) {
  const inner = <View style={[padded && styles.padded, style]}>{children}</View>;
  return (
    <SafeAreaView style={styles.screen} edges={edges ?? ["left", "right"]}>
      {scroll ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 40 }}>
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Row({ children, gap = 8, style, wrap }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap }, wrap && { flexWrap: "wrap" }, style]}>{children}</View>;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }, style]} />;
}

// ---------------------------------------------------------------- text
export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.h1, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.h2, style]}>{children}</Text>;
}
export function H3({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.h3, style]}>{children}</Text>;
}
export function P({ children, style, muted, small, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; small?: boolean; numberOfLines?: number }) {
  return (
    <Text numberOfLines={numberOfLines} style={[styles.p, muted && { color: colors.mutedForeground }, small && { fontSize: 12.5 }, style]}>
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------- button
type Variant = "primary" | "outline" | "ghost" | "destructive" | "soft";
export function Button({ title, onPress, variant = "primary", size = "md", disabled, loading, icon: Icon, style, full }: {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  loading?: boolean;
  icon?: ComponentType<{ size?: number; color?: string }>;
  style?: StyleProp<ViewStyle>;
  full?: boolean;
}) {
  const fg = variant === "primary" || variant === "destructive" ? "#fff" : variant === "soft" ? colors.brand : colors.foreground;
  const h = size === "sm" ? 34 : size === "lg" ? 52 : 44;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        { height: h, paddingHorizontal: size === "sm" ? 12 : 16 },
        variant === "primary" && { backgroundColor: colors.brand },
        variant === "destructive" && { backgroundColor: colors.destructive },
        variant === "outline" && { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
        variant === "soft" && { backgroundColor: colors.accent },
        variant === "ghost" && { backgroundColor: "transparent" },
        full && { alignSelf: "stretch" },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : Icon ? <Icon size={size === "sm" ? 15 : 18} color={fg} /> : null}
      <Text style={[styles.btnText, { color: fg, fontSize: size === "sm" ? 13 : size === "lg" ? 16 : 15 }]}>{title}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------- badge
type Tone = "default" | "accent" | "outline" | "success" | "warning" | "brand" | "destructive" | "muted";
export function Badge({ label, tone = "outline", icon: Icon }: { label: string; tone?: Tone; icon?: ComponentType<{ size?: number; color?: string }> }) {
  const t = BADGE[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg, borderColor: t.border }]}>
      {Icon && <Icon size={11} color={t.fg} />}
      <Text style={[styles.badgeText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}
const BADGE: Record<Tone, { bg: string; fg: string; border: string }> = {
  default: { bg: colors.foreground, fg: "#fff", border: colors.foreground },
  accent: { bg: colors.accent, fg: colors.accentForeground, border: colors.accent },
  outline: { bg: "transparent", fg: colors.foreground, border: colors.border },
  muted: { bg: colors.muted, fg: colors.mutedForeground, border: colors.muted },
  success: { bg: colors.successSoft, fg: "#0b7a48", border: "#b8e6cf" },
  warning: { bg: colors.warningSoft, fg: colors.warningForeground, border: "#f5d59a" },
  brand: { bg: colors.accent, fg: colors.brandStrong, border: colors.accent },
  destructive: { bg: colors.destructiveSoft, fg: colors.destructive, border: "#f6c2c2" },
};

// ---------------------------------------------------------------- form
export function Field({ label, required, children, hint }: { label: string; required?: boolean; children: ReactNode; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>
        {label} {required ? <Text style={{ color: colors.destructive }}>*</Text> : null}
      </Text>
      {children}
      {hint ? <P small muted>{hint}</P> : null}
    </View>
  );
}

export function Input(props: TextInputProps & { multiline?: boolean }) {
  const [focus, setFocus] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.mutedForeground}
      {...props}
      onFocus={(e) => { setFocus(true); props.onFocus?.(e); }}
      onBlur={(e) => { setFocus(false); props.onBlur?.(e); }}
      style={[
        styles.input,
        suit("400"),
        props.multiline && { height: undefined, minHeight: 96, paddingTop: 10, textAlignVertical: "top" },
        focus && { borderColor: colors.brand },
        props.style,
      ]}
    />
  );
}

export function ToggleRow({ label, desc, value, onChange }: { label: string; desc?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: "600", color: colors.foreground }}>{label}</Text>
        {desc ? <P small muted>{desc}</P> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.input }} />
    </View>
  );
}

export function Checkbox({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={[styles.toggleRow, { alignItems: "flex-start" }]} accessibilityRole="checkbox" accessibilityState={{ checked: value }}>
      <View style={[styles.checkbox, value && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
        {value && <Check size={14} color="#fff" />}
      </View>
      <Text style={{ flex: 1, fontSize: 14, color: colors.foreground }}>{label}</Text>
    </Pressable>
  );
}

/** Pill chip used for quick filters and multi-select. */
export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[styles.chip, active && { backgroundColor: colors.brand, borderColor: colors.brand }]}
    >
      {icon ? <Text style={{ fontSize: 13 }}>{icon}</Text> : null}
      <Text style={[styles.chipText, active && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => (
        <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: value === o.value }} onPress={() => onChange(o.value)} style={[styles.segment, value === o.value && styles.segmentActive]}>
          <Text style={[styles.segmentText, value === o.value && { color: colors.foreground }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Dropdown replacement: tap to open a bottom sheet list. */
export function Select<T extends string>({ value, options, onChange, placeholder, label, compact }: {
  value: T | "";
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  placeholder?: string;
  label?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const current = options.find((o) => o.value === value);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[styles.input, styles.select, compact && { height: 36, paddingHorizontal: 10 }]}>
        {label ? <Text style={{ fontSize: 12, color: colors.mutedForeground, fontWeight: "600" }}>{label}</Text> : null}
        <Text numberOfLines={1} style={{ flex: 1, fontSize: compact ? 13 : 15, color: current ? colors.foreground : colors.mutedForeground }}>
          {current?.label ?? placeholder ?? "—"}
        </Text>
        <ChevronDown size={16} color={colors.mutedForeground} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.h3}>{label ?? placeholder ?? ""}</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={10}><X size={20} color={colors.foreground} /></Pressable>
          </View>
          <FlatList
            data={options}
            keyExtractor={(o) => o.value}
            style={{ maxHeight: 420 }}
            renderItem={({ item }) => (
              <Pressable onPress={() => { onChange(item.value); setOpen(false); }} style={styles.option}>
                <Text style={{ flex: 1, fontSize: 15, color: colors.foreground }}>{item.label}</Text>
                {item.value === value && <Check size={18} color={colors.brand} />}
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </>
  );
}

/** Generic bottom sheet. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.sheetHeader}>
          <Text style={[styles.h3, { flex: 1 }]}>{title ?? ""}</Text>
          <Pressable onPress={onClose} hitSlop={10}><X size={20} color={colors.foreground} /></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 560 }} contentContainerStyle={{ padding: 16, gap: 12 }}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ---------------------------------------------------------------- feedback
export function Notice({ tone = "info", icon: Icon, children }: { tone?: "info" | "warning" | "brand" | "success" | "error"; icon?: ComponentType<{ size?: number; color?: string }>; children: ReactNode }) {
  const t = {
    info: { bg: colors.muted, border: colors.border, fg: colors.foreground },
    warning: { bg: colors.warningSoft, border: "#f5d59a", fg: colors.warningForeground },
    brand: { bg: colors.accent, border: colors.accent, fg: colors.foreground },
    success: { bg: colors.successSoft, border: "#b8e6cf", fg: "#0b5c37" },
    error: { bg: colors.destructiveSoft, border: "#f6c2c2", fg: "#9b1c1c" },
  }[tone];
  return (
    <View style={[styles.notice, { backgroundColor: t.bg, borderColor: t.border }]}>
      {Icon && <Icon size={18} color={tone === "brand" ? colors.brand : t.fg} />}
      <View style={{ flex: 1 }}>{typeof children === "string" ? <Text style={{ color: t.fg, fontSize: 13.5, lineHeight: 19 }}>{children}</Text> : children}</View>
    </View>
  );
}

export function EmptyState({ icon: Icon, text, action }: { icon?: ComponentType<{ size?: number; color?: string }>; text: string; action?: ReactNode }) {
  return (
    <Card style={{ alignItems: "center", paddingVertical: 32, gap: 10 }}>
      {Icon && <Icon size={30} color={colors.mutedForeground} />}
      <P muted style={{ textAlign: "center" }}>{text}</P>
      {action}
    </Card>
  );
}

export function Loading({ text }: { text?: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 40, gap: 10 }}>
      <ActivityIndicator color={colors.brand} />
      {text ? <P muted>{text}</P> : null}
    </View>
  );
}

export function Stat({ icon: Icon, label, value }: { icon: ComponentType<{ size?: number; color?: string }>; label: string; value: number | string }) {
  return (
    <Card style={{ flex: 1, padding: 14, gap: 8 }}>
      <View style={styles.iconBox}><Icon size={18} color={colors.accentForeground} /></View>
      <Text style={{ fontSize: 11, color: colors.mutedForeground, fontWeight: "600", textTransform: "uppercase" }} numberOfLines={1}>{label}</Text>
      <Text style={{ fontSize: 22, fontWeight: "800", color: colors.foreground }}>{value}</Text>
    </Card>
  );
}

export function IconBox({ icon: Icon, tone = "accent" }: { icon: ComponentType<{ size?: number; color?: string }>; tone?: "accent" | "brand" }) {
  return (
    <View style={[styles.iconBox, tone === "brand" && { backgroundColor: colors.accent }]}>
      <Icon size={18} color={tone === "brand" ? colors.brand : colors.accentForeground} />
    </View>
  );
}

export function ListItem({ title, subtitle, onPress, icon: Icon, right, destructive }: {
  title: string; subtitle?: string; onPress?: () => void; icon?: ComponentType<{ size?: number; color?: string }>; right?: ReactNode; destructive?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.listItem, pressed && { backgroundColor: colors.muted }]}>
      {Icon && <Icon size={19} color={destructive ? colors.destructive : colors.foreground} />}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: "500", color: destructive ? colors.destructive : colors.foreground }}>{title}</Text>
        {subtitle ? <P small muted>{subtitle}</P> : null}
      </View>
      {right}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  padded: { padding: 16, gap: 14 },
  card: { backgroundColor: colors.card, borderRadius: radius.xxl, padding: 16, ...shadow.card },
  h1: { fontSize: 26, fontWeight: "800", color: colors.foreground, letterSpacing: -0.6 },
  h2: { fontSize: 19, fontWeight: "700", color: colors.foreground, letterSpacing: -0.3 },
  h3: { fontSize: 16, fontWeight: "700", color: colors.foreground },
  p: { fontSize: 14.5, lineHeight: 21, color: colors.foreground },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: radius.lg },
  btnText: { fontWeight: "700" },
  badge: { flexDirection: "row", alignItems: "center", gap: 3, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2.5 },
  badgeText: { fontSize: 11.5, fontWeight: "600" },
  label: { fontSize: 13.5, fontWeight: "600", color: colors.foreground },
  input: { height: 46, borderWidth: 1, borderColor: colors.input, borderRadius: radius.md, paddingHorizontal: 12, fontSize: 15, color: colors.foreground, backgroundColor: colors.card },
  select: { flexDirection: "row", alignItems: "center", gap: 8 },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: 14, backgroundColor: colors.card },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.input, alignItems: "center", justifyContent: "center" },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 12, height: 34 },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.foreground },
  segmented: { flexDirection: "row", backgroundColor: colors.muted, borderRadius: radius.lg, padding: 3 },
  segment: { flex: 1, paddingVertical: 7, borderRadius: radius.md, alignItems: "center" },
  segmentActive: { backgroundColor: colors.card, ...shadow.card },
  segmentText: { fontSize: 14, fontWeight: "600", color: colors.mutedForeground },
  backdrop: { flex: 1, backgroundColor: "rgba(25,31,40,0.4)" },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  option: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingVertical: 15, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  notice: { flexDirection: "row", gap: 10, borderWidth: 1, borderRadius: radius.xl, padding: 14, alignItems: "flex-start" },
  iconBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  listItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
});
