import type { DictionaryCollectionEntry } from "@/client/db";
import { HanziPinyinText } from "@/client/ui/HanziPinyinText";
import { HskLozengeWithTooltip } from "@/client/ui/HskLozengeWithTooltip";
import { Icon } from "@/client/ui/Icon";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { useDb } from "@/client/ui/hooks/useDb";
import { useUserSettingHistory } from "@/client/ui/hooks/useUserSettingHistory";
import type { HanziText } from "@/data/model";
import { libraryPageViewSetting } from "@/data/userSettings";
import { inArray, useLiveQuery } from "@tanstack/react-db";
import { Link } from "expo-router";
import { Pressable } from "react-native";

export function LibraryRecentPages({ limit = 20 }: { limit?: number }) {
  const db = useDb();
  const { entries, isLoading } = useUserSettingHistory(libraryPageViewSetting);

  const recentHanzis: HanziText[] = [];
  const seen = new Set<HanziText>();
  for (const entry of entries) {
    const hanzi = entry.value?.hanzi;
    if (hanzi == null || seen.has(hanzi)) {
      continue;
    }
    seen.add(hanzi);
    recentHanzis.push(hanzi);
    if (recentHanzis.length >= limit) {
      break;
    }
  }

  const { data: dictionaryEntries } = useLiveQuery({
    query: (q) =>
      recentHanzis.length === 0
        ? null
        : q
            .from({ entry: db.dictionaryCollection })
            .where(({ entry }) => inArray(entry.hanzi, recentHanzis)),
  });

  const entriesByHanzi = new Map<HanziText, DictionaryCollectionEntry[]>();
  for (const entry of dictionaryEntries ?? []) {
    const list = entriesByHanzi.get(entry.hanzi);
    if (list == null) {
      entriesByHanzi.set(entry.hanzi, [entry]);
    } else {
      list.push(entry);
    }
  }
  for (const list of entriesByHanzi.values()) {
    list.sort(
      (first, second) =>
        (second.freq ?? 0) - (first.freq ?? 0) ||
        first.hskSortKey - second.hskSortKey ||
        first.hanziWord.localeCompare(second.hanziWord),
    );
  }

  return (
    <View className="gap-3">
      <Text className="pyly-body-heading">Recently viewed</Text>

      {isLoading ? (
        <Text className="pyly-body-caption text-muted-fg">Loading...</Text>
      ) : recentHanzis.length === 0 ? (
        <View className="rounded-lg bg-fg/5 p-6">
          <Text className="pyly-body text-center text-muted-fg">
            Characters and words you view in the Library will appear here.
          </Text>
        </View>
      ) : (
        <View className="-my-1.5 gap-1">
          {recentHanzis.map((hanzi) => {
            const matchingEntries = entriesByHanzi.get(hanzi) ?? [];
            const primaryEntry = matchingEntries[0];
            return (
              <Link
                key={hanzi}
                href={`/library/${encodeURIComponent(hanzi)}`}
                asChild
              >
                <Pressable className="flex min-w-0 flex-row items-center gap-2 py-1.5">
                  <HanziPinyinText
                    className="
                      shrink-0

                      sm:flex-1
                    "
                    hanzi={hanzi}
                    pinyin={primaryEntry?.pinyin?.[0] ?? null}
                    lozenges={
                      matchingEntries.length > 0 ? (
                        <HskLozengeWithTooltip
                          entries={matchingEntries}
                          size="sm"
                        />
                      ) : null
                    }
                  />
                  <View className="ml-4 flex-1 items-end">
                    <Text
                      className="w-full text-right font-sans text-base"
                      numberOfLines={2}
                    >
                      {primaryEntry?.gloss[0] ?? ``}
                    </Text>
                  </View>
                  <Icon
                    icon="chevron-right"
                    size={12}
                    className="ml-2"
                    tintColorClassName="accent-muted-fg"
                  />
                </Pressable>
              </Link>
            );
          })}
        </View>
      )}
    </View>
  );
}
