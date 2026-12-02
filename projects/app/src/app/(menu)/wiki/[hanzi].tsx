import { Redirect, useLocalSearchParams } from "expo-router";

export default function LegacyWikiHanziRouteRedirect() {
  const { hanzi: rawHanzi } = useLocalSearchParams<{
    hanzi?: string | string[];
  }>();
  const hanzi = Array.isArray(rawHanzi) ? rawHanzi[0] : rawHanzi;

  if (hanzi == null || hanzi === ``) {
    return <Redirect href="/library" />;
  }

  return <Redirect href={`/library/${encodeURIComponent(hanzi)}`} />;
}
