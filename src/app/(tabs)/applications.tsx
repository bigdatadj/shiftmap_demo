// My applications (web: src/routes/my-applications.tsx)
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { FileText } from "lucide-react-native";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { Text } from "@/components/Text";
import { SignInCard } from "@/components/common";
import { Badge, Button, EmptyState, Loading, P } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { fetchMyApplications } from "@/lib/jobs-api";
import { seekerStatus } from "@/lib/seeker-status";
import { colors, radius, shadow } from "@/lib/theme";

export default function Applications() {
  const { t, locale } = useT();
  const { user } = useAuth();
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["my-applications", user?.id],
    enabled: !!user,
    queryFn: () => fetchMyApplications(user!.id),
  });

  if (!user) return <SignInCard title={t("signInApplications")} />;
  if (isLoading) return <Loading />;

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={data ?? []}
      keyExtractor={(a) => a.id}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
      ListEmptyComponent={
        <EmptyState icon={FileText} text={t("noApplications")} action={<Button size="sm" title={t("findJobs")} onPress={() => router.push("/jobs")} />} />
      }
      renderItem={({ item: a }) => (
        <Pressable
          onPress={() => router.push(`/job/${a.job_id}`)}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: 14, ...shadow.card }}
        >
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontWeight: "700", fontSize: 15, color: colors.foreground }}>{a.jobs?.title ?? "Job"}</Text>
            <P small muted numberOfLines={1}>
              {a.jobs?.business} · {a.jobs?.suburb}, {a.jobs?.state} · {new Date(a.created_at).toLocaleDateString(locale)}
            </P>
          </View>
          {/* Seekers only see progress states (Product Spec §8.1) — never 불합격 or internal review labels */}
          {seekerStatus(a.status) && (
            <Badge tone={seekerStatus(a.status) === "hired" ? "success" : "brand"} label={t(seekerStatus(a.status) === "hired" ? "statusHired" : "statusApplied")} />
          )}
        </Pressable>
      )}
    />
  );
}
