import { Redirect, useLocalSearchParams } from "expo-router";

export default function LegacySkillsListRouteRedirect() {
  const { listId: rawListId } = useLocalSearchParams<{
    listId?: string | string[];
  }>();
  const listId = Array.isArray(rawListId) ? rawListId[0] : rawListId;

  if (listId == null || listId === ``) {
    return <Redirect href="/lists" />;
  }

  return <Redirect href={`/lists/${encodeURIComponent(listId)}`} />;
}
