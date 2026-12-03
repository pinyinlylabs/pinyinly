import { Redirect, useLocalSearchParams } from "expo-router";

export default function LegacySkillsHskLevelRouteRedirect() {
  const { level: rawLevel } = useLocalSearchParams<{
    level?: string | string[];
  }>();
  const level = Array.isArray(rawLevel) ? rawLevel[0] : rawLevel;

  if (level === `1` || level === `2` || level === `3` || level === `4`) {
    return <Redirect href={`/lists/hsk/${level}`} />;
  }

  return <Redirect href="/lists" />;
}
