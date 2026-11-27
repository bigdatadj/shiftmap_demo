// Saved jobs (new: the web app only kept these in memory).
import { useQuery } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { Bookmark } from "lucide-react-native";
import { FlatList } from "react-native";
import { SignInCard } from "@/components/common";
import { JobCard } from "@/components/JobCard";
import { EmptyState, Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { fetchSavedJobs } from "@/lib/jobs-api";
import { colors } from "@/lib/theme";

export default function Saved() {
  const { t } = useT();
  const { user } = useAuth();
  const { data = [], isLoading } = useQuery({ queryKey: ["saved-jobs", user?.id], enabled: !!user, queryFn: () => fetchSavedJobs(user!.id) });
  if (!user) return <SignInCard title={t("savedJobs")} />;
  return (
    <>
      <Stack.Screen options={{ title: t("savedJobs") }} />
      {isLoading ? <Loading /> : (
        <FlatList
          style={{ backgroundColor: colors.background }}
          data={data}
          keyExtractor={(j) => j.id}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          renderItem={({ item }) => <JobCard job={item} />}
          ListEmptyComponent={<EmptyState icon={Bookmark} text={t("noSavedJobs")} />}
        />
      )}
    </>
  );
}
