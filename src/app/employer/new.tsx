// Post a job (web: src/routes/employer.new.tsx). Address is geocoded on the device so the pin is real.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Location from "expo-location";
import { Stack, router } from "expo-router";
import { AlertTriangle, CheckCircle2 } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { SignInCard } from "@/components/common";
import { Button, Card, Checkbox, Chip, Field, H2, H3, Input, Loading, Notice, P, Row, Screen, Select, ToggleRow } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { AU_STATES, EMPLOYMENT_TYPES, JOB_CATEGORIES, SHIFT_TIMES, SPECIFIED_WORK_TYPES, type EmploymentType, type JobCategory, type ShiftTime, type SpecifiedWorkType } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { createJob, fetchMyJobs, jobErrorCode } from "@/lib/jobs-api";
import { useSubscription } from "@/lib/subscription";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";

// Same rough placement the web app uses for its illustrated map; real lat/lng comes from geocoding.
const STATE_MAP: Record<string, { x: number; y: number; lat: number; lng: number }> = {
  NSW: { x: 78, y: 55, lat: -33.87, lng: 151.21 }, VIC: { x: 56, y: 78, lat: -37.81, lng: 144.96 },
  QLD: { x: 76, y: 30, lat: -27.47, lng: 153.03 }, WA: { x: 14, y: 45, lat: -31.95, lng: 115.86 },
  SA: { x: 46, y: 60, lat: -34.93, lng: 138.6 }, TAS: { x: 60, y: 95, lat: -42.88, lng: 147.33 },
  NT: { x: 40, y: 20, lat: -12.46, lng: 130.84 }, ACT: { x: 72, y: 62, lat: -35.28, lng: 149.13 },
};

export default function NewJob() {
  const { t, cat, emp, shiftL, spec } = useT();
  const { user, isEmployer, loading } = useAuth();
  const { plan, openPaywall } = useSubscription();
  const qc = useQueryClient();
  const { data: myJobs = [] } = useQuery({ queryKey: ["jobs", "mine", user?.id], queryFn: () => fetchMyJobs(user!.id), enabled: !!user && isEmployer });
  const openJobs = myJobs.filter((j) => j.status === "Active" || j.status === "Pending").length;

  const [f, setF] = useState({
    business: "", abn: "", contactName: "", contactEmail: "", contactPhone: "",
    title: "", payMin: "", payMax: "", address: "", suburb: "", postcode: "", schedule: "",
    description: "", requirements: "", benefits: "", postcodeClaim: "", commitment: "",
  });
  const [category, setCategory] = useState<JobCategory>("Cafes");
  const [empType, setEmpType] = useState<EmploymentType>("Casual");
  const [state, setState] = useState<(typeof AU_STATES)[number]>("NSW");
  const [shifts, setShifts] = useState<ShiftTime[]>([]);
  const [tog, setTog] = useState({ visa: true, noExp: false, hiringToday: false, weekend: false, accom: false, transport: false });
  const [visaExt, setVisaExt] = useState(false);
  const [specType, setSpecType] = useState<SpecifiedWorkType>("Plant and animal cultivation");
  const [regional, setRegional] = useState<"Yes" | "No" | "Unsure">("Yes");
  const [ext, setExt] = useState({ days88: false, months6: false, payslips: true, records: true });
  const [declared, setDeclared] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Prefill business details from the business profile.
  useEffect(() => {
    if (!user) return;
    setF((x) => ({ ...x, contactEmail: x.contactEmail || user.email || "" }));
    void supabase.from("businesses").select("name, abn, suburb, state, phone").eq("owner_id", user.id).maybeSingle().then(({ data }) => {
      if (!data) return;
      setF((x) => ({ ...x, business: x.business || data.name, abn: x.abn || data.abn, suburb: x.suburb || data.suburb, contactPhone: x.contactPhone || data.phone }));
      if ((AU_STATES as readonly string[]).includes(data.state)) setState(data.state as (typeof AU_STATES)[number]);
    });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Loading />;
  if (!user) return <SignInCard title={t("signInToContinue", { action: t("actionPost") })} />;
  if (!isEmployer) return <Screen><Notice tone="warning">{t("onlyEmployers")}</Notice></Screen>;

  if (submitted) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t("postAJob") }} />
        <Card style={{ alignItems: "center", gap: 10, padding: 24 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.successSoft, alignItems: "center", justifyContent: "center" }}>
            <CheckCircle2 size={28} color={colors.success} />
          </View>
          <H2>{t("jobSubmitted")}</H2>
          <P muted style={{ textAlign: "center" }}>{t("jobSubmittedBody")}</P>
          <Button full title={t("backToDashboard")} onPress={() => router.replace("/dashboard")} />
          <Button full variant="outline" title={t("postAnother")} onPress={() => setSubmitted(false)} />
        </Card>
      </Screen>
    );
  }

  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  const valid = f.business && f.contactName && f.contactEmail && f.title && f.payMin && f.address && f.suburb && f.postcode && f.schedule && f.description && shifts.length > 0;

  const submit = async () => {
    if (!valid) { setError(t("required")); return; }
    if (openJobs >= (plan.activeJobLimit || 1)) { openPaywall("extraJobs"); return; }
    setSaving(true); setError(null);
    const fallback = STATE_MAP[state];
    let lat = fallback.lat;
    let lng = fallback.lng;
    try {
      const geo = await Location.geocodeAsync(`${f.address}, ${f.suburb} ${state} ${f.postcode}, Australia`);
      if (geo[0]) { lat = geo[0].latitude; lng = geo[0].longitude; }
    } catch {
      /* keep the state centre */
    }
    try {
      await createJob({
        employer_id: user.id,
        title: f.title.trim(),
        business: f.business.trim(),
        category,
        employment_type: empType,
        shift_times: shifts,
        pay_min: Number(f.payMin) || 26,
        pay_max: Number(f.payMax) || Number(f.payMin) || 30,
        suburb: f.suburb.trim(),
        state,
        postcode: f.postcode.trim(),
        address: f.address.trim(),
        latitude: lat,
        longitude: lng,
        schedule: f.schedule.trim() || "Flexible shifts",
        description: f.description.trim(),
        requirements: lines(f.requirements).length ? lines(f.requirements) : ["Australian work rights"],
        benefits: lines(f.benefits),
        visa_friendly: tog.visa,
        no_experience: tog.noExp,
        hiring_today: tog.hiringToday,
        weekend_available: tog.weekend,
        visa_extension_possible: visaExt,
        specified_work_type: visaExt ? specType : null,
        regional_area: visaExt ? regional === "Yes" : false,
        accommodation_available: tog.accom,
        transport_available: tog.transport,
        days_possible_88: visaExt && ext.days88,
        months_possible_6: visaExt && ext.months6,
        abn_provided: !!f.abn.trim(),
        map_x: fallback.x,
        map_y: fallback.y,
      });
      await qc.invalidateQueries({ queryKey: ["jobs"] });
      setSubmitted(true);
    } catch (e) {
      if (jobErrorCode(e) === "limit") { openPaywall("extraJobs"); setError(t("jobLimitReached")); }
      else setError(e instanceof Error ? e.message : t("somethingWrong"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <Screen>
        <Stack.Screen options={{ title: t("postAJob") }} />
        <P muted>{t("postAJobSub")}</P>
        <P small muted>{t("jobLimit", { used: openJobs, limit: plan.activeJobLimit || 1, plan: plan.name })}</P>

        <Section title={t("secBusiness")}>
          <Field label={t("businessName")} required><Input value={f.business} onChangeText={set("business")} placeholder="Harbour Lane Cafe" /></Field>
          <Field label={t("abn")}><Input value={f.abn} onChangeText={set("abn")} placeholder="11 222 333 444" keyboardType="number-pad" /></Field>
          <Field label={t("contactPerson")} required><Input value={f.contactName} onChangeText={set("contactName")} placeholder={t("fullName")} /></Field>
          <Field label={t("contactEmail")} required><Input value={f.contactEmail} onChangeText={set("contactEmail")} keyboardType="email-address" autoCapitalize="none" /></Field>
          <Field label={t("contactPhone")}><Input value={f.contactPhone} onChangeText={set("contactPhone")} keyboardType="phone-pad" placeholder="04xx xxx xxx" /></Field>
        </Section>

        <Section title={t("secJobDetails")}>
          <Field label={t("jobTitle")} required><Input value={f.title} onChangeText={set("title")} placeholder="Barista" /></Field>
          <Field label={t("category")} required>
            <Select value={category} onChange={setCategory} label={t("category")} options={JOB_CATEGORIES.map((c) => ({ value: c, label: cat(c) }))} />
          </Field>
          <Field label={t("employmentType")} required>
            <Select value={empType} onChange={setEmpType} label={t("employmentType")} options={EMPLOYMENT_TYPES.map((e) => ({ value: e, label: emp(e) }))} />
          </Field>
          <Field label={t("payAud")} required>
            <Row gap={8}>
              <Input style={{ flex: 1 }} value={f.payMin} onChangeText={set("payMin")} keyboardType="decimal-pad" placeholder={t("payMinPh")} />
              <Input style={{ flex: 1 }} value={f.payMax} onChangeText={set("payMax")} keyboardType="decimal-pad" placeholder={t("payMaxPh")} />
            </Row>
          </Field>
          <Field label={t("address")} required><Input value={f.address} onChangeText={set("address")} placeholder="123 Crown St" /></Field>
          <Field label={t("suburb")} required><Input value={f.suburb} onChangeText={set("suburb")} placeholder="Surry Hills" /></Field>
          <Row gap={8}>
            <View style={{ flex: 1 }}>
              <Field label={t("state")} required>
                <Select value={state} onChange={setState} label={t("state")} options={AU_STATES.map((s) => ({ value: s, label: s }))} />
              </Field>
            </View>
            <View style={{ flex: 1 }}>
              <Field label={t("postcode")} required><Input value={f.postcode} onChangeText={set("postcode")} keyboardType="number-pad" placeholder="2010" /></Field>
            </View>
          </Row>
          <Field label={t("shiftSchedule")} required><Input value={f.schedule} onChangeText={set("schedule")} placeholder={t("shiftSchedulePh")} /></Field>
          <Field label={t("typicalShifts")} required>
            <Row wrap gap={6}>
              {SHIFT_TIMES.map((s) => (
                <Chip key={s} label={shiftL(s)} active={shifts.includes(s)} onPress={() => setShifts((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))} />
              ))}
            </Row>
          </Field>
        </Section>

        <Section title={t("secDescription")}>
          <Field label={t("jobDescription")} required><Input multiline value={f.description} onChangeText={set("description")} placeholder={t("jobDescriptionPh")} /></Field>
          <Field label={t("requirements")}><Input multiline value={f.requirements} onChangeText={set("requirements")} placeholder={t("requirementsPh")} /></Field>
          <Field label={t("benefits")}><Input multiline value={f.benefits} onChangeText={set("benefits")} placeholder={t("benefitsPh")} /></Field>
        </Section>

        <Section title={t("secVisibility")}>
          <ToggleRow label={t("tVisa")} desc={t("tVisaDesc")} value={tog.visa} onChange={(v) => setTog({ ...tog, visa: v })} />
          <ToggleRow label={t("tNoExp")} desc={t("tNoExpDesc")} value={tog.noExp} onChange={(v) => setTog({ ...tog, noExp: v })} />
          <ToggleRow label={t("tHiringToday")} desc={t("tHiringTodayDesc")} value={tog.hiringToday} onChange={(v) => setTog({ ...tog, hiringToday: v })} />
          <ToggleRow label={t("tWeekend")} desc={t("tWeekendDesc")} value={tog.weekend} onChange={(v) => setTog({ ...tog, weekend: v })} />
          <ToggleRow label={t("tAccom")} desc={t("tAccomDesc")} value={tog.accom} onChange={(v) => setTog({ ...tog, accom: v })} />
          <ToggleRow label={t("tTransport")} desc={t("tTransportDesc")} value={tog.transport} onChange={(v) => setTog({ ...tog, transport: v })} />
        </Section>

        <Section title={t("secVisaClaim")}>
          <ToggleRow label={t("tVisaExt")} desc={t("tVisaExtDesc")} value={visaExt} onChange={setVisaExt} />
          {visaExt && (
            <>
              <Field label={t("specifiedWorkType")}>
                <Select value={specType} onChange={setSpecType} label={t("specifiedWorkType")} options={SPECIFIED_WORK_TYPES.map((s) => ({ value: s, label: spec(s) }))} />
              </Field>
              <Field label={t("regionalArea")}>
                <Select value={regional} onChange={setRegional} label={t("regionalArea")} options={[{ value: "Yes", label: t("yes") }, { value: "No", label: t("no") }, { value: "Unsure", label: t("unsure") }]} />
              </Field>
              <ToggleRow label={t("t88")} desc={t("t88Desc")} value={ext.days88} onChange={(v) => setExt({ ...ext, days88: v })} />
              <ToggleRow label={t("t6m")} desc={t("t6mDesc")} value={ext.months6} onChange={(v) => setExt({ ...ext, months6: v })} />
              <ToggleRow label={t("tPayslips")} desc={t("tPayslipsDesc")} value={ext.payslips} onChange={(v) => setExt({ ...ext, payslips: v })} />
              <ToggleRow label={t("tRecords")} desc={t("tRecordsDesc")} value={ext.records} onChange={(v) => setExt({ ...ext, records: v })} />
              <Notice tone="warning" icon={AlertTriangle}>{t("visaWarning")}</Notice>
              <Checkbox label={t("visaDeclare")} value={declared} onChange={setDeclared} />
            </>
          )}
        </Section>

        {error && <Notice tone="error">{error}</Notice>}
        <Button size="lg" loading={saving} disabled={visaExt && !declared} title={saving ? t("submitting") : t("submitForReview")} onPress={submit} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={{ gap: 12 }}>
      <H3>{title}</H3>
      {children}
    </Card>
  );
}
