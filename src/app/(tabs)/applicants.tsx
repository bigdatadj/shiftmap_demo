// Applicants for the employer's jobs (web: src/routes/employer.applicants.tsx) + status updates.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Phone, Users } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Linking, Pressable, RefreshControl, View } from "react-native";
import { Text } from "@/components/Text";
import { SignInCard } from "@/components/common";
import { useToast } from "@/components/toast";
import { Badge, Card, EmptyState, Loading, P, Row, Sheet } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { APPLICATION_STATUSES, type ApplicationStatus } from "@/lib/domain";
import { useT } from "@/lib/i18n";
import { fetchEmployerApplicants, setApplicationStatus, type EmployerApplicant } from "@/lib/jobs-api";
import { useSubscription } from "@/lib/subscription";
import { colors } from "@/lib/theme";

const FREE_VISIBLE = 5; // web pricing: Free plan "View up to 5 applications"

export default function Applicants() {
  const { t, appStatus, workRights, locale } = useT();
  const { user, isEmployer } = useAuth();
  const { plan, openPaywall } = useSubscription();
  const toast = useToast();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<EmployerApplicant | null>(null);
  const { data = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["employer-applicants", user?.id],
    enabled: !!user && isEmployer,
    queryFn: () => fetchEmployerApplicants(user!.id),
  });

  if (!user) return <SignInCard title={t("viewApplicants")} />;
  if (isLoading) return <Loading />;

  const visible = plan.rank === 0 ? data.slice(0, FREE_VISIBLE) : data;
  const hidden = data.length - visible.length;

  const update = async (s: ApplicationStatus) => {
    if (!editing) return;
    try {
      await setApplicationStatus(editing.id, s);
      await qc.invalidateQueries({ queryKey: ["employer-applicants"] });
      setEditing(null);
    } catch {
      toast(t("somethingWrong"), "error");
    }
  };

  return (
    <>
      <FlatList
        style={{ backgroundColor: colors.background }}
        data={visible}
        keyExtractor={(a) => a.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
        ListEmptyComponent={<EmptyState icon={Users} text={t("noApplicants")} />}
        ListFooterComponent={
          hidden > 0 ? (
            <Pressable onPress={() => openPaywall("unlimitedApplicants")} style={{ marginTop: 6 }}>
              <Card style={{ alignItems: "center", gap: 4, borderColor: colors.brand }}>
                <Text style={{ fontWeight: "700", color: colors.brand }}>+{hidden} · {t("ft_unlimitedApplicants")}</Text>
                <P small muted>{t("comparePlans")} ›</P>
              </Card>
            </Pressable>
          ) : undefined
        }
        renderItem={({ item: a }) => (
          <Card style={{ gap: 8 }}>
            <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }} gap={10}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontWeight: "700", fontSize: 15, color: colors.foreground }}>{a.full_name}</Text>
                <P small muted numberOfLines={1}>{a.jobs.title} · {new Date(a.created_at).toLocaleDateString(locale)}</P>
              </View>
              <Pressable onPress={() => setEditing(a)} hitSlop={8}>
                <Badge tone={a.status === "Hired" ? "success" : a.status === "Rejected" ? "destructive" : "accent"} label={`${appStatus(a.status)} ▾`} />
              </Pressable>
            </Row>
            <Row gap={16} wrap>
              <Pressable onPress={() => Linking.openURL(`mailto:${a.email}`)}><Row gap={4}><Mail size={13} color={colors.brand} /><Text style={{ color: colors.brand, fontSize: 13 }}>{a.email}</Text></Row></Pressable>
              {!!a.phone && <Pressable onPress={() => Linking.openURL(`tel:${a.phone}`)}><Row gap={4}><Phone size={13} color={colors.brand} /><Text style={{ color: colors.brand, fontSize: 13 }}>{a.phone}</Text></Row></Pressable>}
            </Row>
            {!!a.work_rights && <P small muted>{t("workRightsShort")}: {workRights(a.work_rights)}</P>}
            {!!a.availability && <P small muted>{t("availability")}: {a.availability}</P>}
            {!!a.message && <P small>{a.message}</P>}
          </Card>
        )}
      />
      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={t("setStatus")}>
        {APPLICATION_STATUSES.map((s) => (
          <Pressable key={s} onPress={() => update(s)} style={{ paddingVertical: 12, flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 15, color: colors.foreground, fontWeight: editing?.status === s ? "700" : "400" }}>{appStatus(s)}</Text>
            {editing?.status === s && <Text style={{ color: colors.brand }}>✓</Text>}
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}
