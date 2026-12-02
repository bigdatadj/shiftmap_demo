// White top bar used by the seeker tabs: title (or the Shift Map wordmark) + search / notifications / menu.
import { router, type Href } from "expo-router";
import {
  Bell, Bookmark, Briefcase, ChevronRight, FileText, FileUser, Globe, Map as MapIcon, Menu, MessageSquareText, Search, SlidersHorizontal, UserRound, type LucideIcon,
} from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useT, type TKey } from "@/lib/i18n";
import { colors, radius } from "@/lib/theme";
import { Text } from "./Text";
import { Divider, ListItem, Sheet } from "./ui";

export function AppHeader({ title, brand, search, tone = "white" }: { title?: string; brand?: boolean; search?: boolean; tone?: "white" | "clear" }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <View style={[styles.bar, { paddingTop: insets.top }, tone === "white" && { backgroundColor: colors.card }]}>
      <View style={styles.row}>
        <Text style={brand ? styles.brand : styles.title} accessibilityRole="header" numberOfLines={1}>{brand ? t("brandName") : title}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {search && <IconButton icon={Search} label={t("openSearch")} onPress={() => router.push("/jobs")} />}
          <IconButton icon={Bell} label={t("notifications")} onPress={() => router.push("/notifications")} />
          <IconButton icon={Menu} label={t("allMenu")} onPress={() => setMenuOpen(true)} />
        </View>
      </View>
      <AppMenu visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </View>
  );
}

function IconButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}>
      <Icon size={20} color="#506174" strokeWidth={1.9} />
    </Pressable>
  );
}

/** Full menu: only screens that exist today. */
export function AppMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useT();
  const go = (href: Href) => { onClose(); router.push(href); };
  const items: { icon: LucideIcon; label: TKey; href: Href }[] = [
    { icon: Briefcase, label: "quickJobs", href: "/jobs" },
    { icon: MapIcon, label: "quickMap", href: { pathname: "/jobs", params: { view: "map" } } },
    { icon: Globe, label: "quickVisa", href: "/visa-extension" },
    { icon: FileText, label: "quickApplications", href: "/applications" },
    { icon: Bookmark, label: "savedJobs", href: "/saved" },
    { icon: FileUser, label: "myResume", href: "/resume" },
    { icon: SlidersHorizontal, label: "prefsTitle", href: "/preferences" },
    { icon: UserRound, label: "myProfile", href: "/profile" },
    { icon: MessageSquareText, label: "tabMessages", href: "/messages" },
  ];
  return (
    <Sheet visible={visible} onClose={onClose} title={t("allMenu")}>
      <View style={{ marginHorizontal: -16 }}>
        {items.map((it, i) => (
          <View key={it.label}>
            {i === 4 && <Divider />}
            <ListItem icon={it.icon} title={t(it.label)} onPress={() => go(it.href)} right={<ChevronRight size={18} color={colors.subtle} />} />
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 20 },
  row: { height: 59, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  brand: { fontSize: 21, fontWeight: "800", color: colors.foreground, letterSpacing: -0.8 },
  title: { flex: 1, fontSize: 21, fontWeight: "800", color: colors.foreground, letterSpacing: -0.8 },
  iconBtn: { width: 36, height: 36, borderRadius: radius.lg, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
});
