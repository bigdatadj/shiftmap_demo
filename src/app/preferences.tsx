// 희망 구직 조건 (S-05): job types, up to 3 areas with their own radius, minimum pay,
// employment types and work hours. Areas save immediately; the rest saves with the button.
// Areas are looked up on the device (expo-location geocoding), so the saved point is real.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Location from "expo-location";
import { Stack, router } from "expo-router";
import { MapPin, Plus, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { useToast } from "@/components/toast";
import { Button, Chip, Input, Loading, Notice, Select } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { EMPLOYMENT_TYPES, SHIFT_TIMES, type ChipKey, type EmploymentType, type ShiftTime } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { CATEGORY_CHIP_KEYS, type CategoryChip } from "@/lib/job-browse";
import type { JobPreferences } from "@/lib/job-match";
import { MAX_REGIONS, REGION_RADII, addRegion, deleteRegion, fetchPreferences, savePreferences, updateRegionRadius } from "@/lib/preferences-api";
import { colors, radius } from "@/lib/theme";

const MIN_PAYS = [25, 28, 30, 35, 40];
type Cat = Exclude<CategoryChip, "All">;

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default function Preferences() {
  const { t, emp, shiftL, chip } = useT();
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["preferences", user?.id], enabled: !!user, queryFn: () => fetchPreferences(user!.id) });

  const [draft, setDraft] = useState<JobPreferences | null>(null);
  const prefs = draft ?? q.data?.prefs ?? null;
  const regions = q.data?.regions ?? [];
  const [place, setPlace] = useState("");
  const [busy, setBusy] = useState<"region" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const catLabel = (c: Cat) => (c === "Hospitality" ? t("chipHospitality") : c === "Care" ? t("chipCare") : chip(c as ChipKey));
  const edit = (patch: Partial<JobPreferences>) => prefs && setDraft({ ...prefs, ...patch });
  const refresh = () => qc.invalidateQueries({ queryKey: ["preferences", user?.id] });

  const add = async () => {
    if (!user || !place.trim()) return;
    if (regions.length >= MAX_REGIONS) { setError(t("prefsRegionLimit")); return; }
    setBusy("region"); setError(null);
    try {
      const found = await Location.geocodeAsync(`${place.trim()}, Australia`);
      const hit = found[0];
      if (!hit) { setError(t("prefsRegionNotFound")); return; }
      await addRegion(user.id, regions, { label: place.trim(), latitude: hit.latitude, longitude: hit.longitude, radiusKm: 10 });
      setPlace("");
      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(msg.includes("REGION_LIMIT") ? t("prefsRegionLimit") : msg.toLowerCase().includes("geocod") ? t("prefsRegionNotFound") : t("somethingWrong"));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!user || !prefs) return;
    setBusy("save"); setError(null);
    try {
      await savePreferences(user.id, prefs);
      setDraft(null);
      await refresh();
      toast(t("prefsSaved"), "success");
      if (router.canGoBack()) router.back();
    } catch {
      setError(t("somethingWrong"));
    } finally {
      setBusy(null);
    }
  };

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    try { await fn(); await refresh(); } catch { setError(t("somethingWrong")); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: t("prefsTitle") }} />
      {q.isLoading || !prefs ? (
        q.isError ? <View style={{ padding: 20 }}><Notice tone="error">{t("somethingWrong")}</Notice></View> : <Loading />
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 120 }}>
            {error && <Notice tone="error">{error}</Notice>}

            <Section title={t("prefsRegions")} hint={t("prefsRegionsHint")}>
              {regions.map((r) => (
                <View key={r.id} style={styles.region}>
                  <MapPin size={18} color={colors.brand} />
                  <Text style={styles.regionLabel} numberOfLines={1}>{r.label}</Text>
                  <View style={{ width: 96 }}>
                    <Select<string>
                      compact
                      value={String(r.radiusKm)}
                      placeholder={t("prefsRadius")}
                      options={REGION_RADII.map((km) => ({ value: String(km), label: `${km}km` }))}
                      onChange={(v) => void run(() => updateRegionRadius(r.id, Number(v)))}
                    />
                  </View>
                  <Pressable onPress={() => void run(() => deleteRegion(r.id))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${t("remove")} ${r.label}`}>
                    <Trash2 size={18} color={colors.mutedForeground} />
                  </Pressable>
                </View>
              ))}
              {regions.length < MAX_REGIONS && (
                <View style={styles.addRow}>
                  <View style={{ flex: 1 }}>
                    <Input
                      value={place}
                      onChangeText={(v) => { setPlace(v); setError(null); }}
                      placeholder={t("prefsRegionPlaceholder")}
                      accessibilityLabel={t("prefsRegionPlaceholder")}
                      returnKeyType="done"
                      onSubmitEditing={() => void add()}
                    />
                  </View>
                  <Button icon={Plus} title={t("prefsAddRegion")} loading={busy === "region"} disabled={!place.trim()} onPress={() => void add()} style={{ flexShrink: 0 }} />
                </View>
              )}
            </Section>

            <Section title={t("prefsCategories")}>
              <View style={styles.chips}>
                {(CATEGORY_CHIP_KEYS.filter((c) => c !== "All") as Cat[]).map((c) => (
                  <Chip key={c} label={catLabel(c)} active={prefs.categories.includes(c)} onPress={() => edit({ categories: toggle(prefs.categories, c) })} />
                ))}
              </View>
            </Section>

            <Section title={t("prefsMinPay")}>
              <Select<string>
                value={prefs.minPay ? String(prefs.minPay) : "none"}
                placeholder={t("prefsMinPay")}
                options={[{ value: "none", label: t("prefsNoPreference") }, ...MIN_PAYS.map((p) => ({ value: String(p), label: `$${p}+` }))]}
                onChange={(v) => edit({ minPay: v === "none" ? null : Number(v) })}
              />
            </Section>

            <Section title={t("employmentTypeLabel")}>
              <View style={styles.chips}>
                {EMPLOYMENT_TYPES.map((e: EmploymentType) => (
                  <Chip key={e} label={emp(e)} active={prefs.employmentTypes.includes(e)} onPress={() => edit({ employmentTypes: toggle(prefs.employmentTypes, e) })} />
                ))}
              </View>
            </Section>

            <Section title={t("workHours")}>
              <View style={styles.chips}>
                {SHIFT_TIMES.map((s: ShiftTime) => (
                  <Chip key={s} label={shiftL(s)} active={prefs.workHours.includes(s)} onPress={() => edit({ workHours: toggle(prefs.workHours, s) })} />
                ))}
              </View>
            </Section>
          </ScrollView>
          <View style={styles.footer}>
            <Button size="lg" title={t("save")} loading={busy === "save"} onPress={() => void save()} />
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={{ gap: 4 }}>
        <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { backgroundColor: colors.card, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 14 },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: colors.foreground, letterSpacing: -0.4 },
  hint: { fontSize: 13, color: colors.mutedForeground },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  region: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  regionLabel: { flex: 1, fontSize: 15, fontWeight: "700", color: colors.foreground },
  addRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 28, backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.border },
});
