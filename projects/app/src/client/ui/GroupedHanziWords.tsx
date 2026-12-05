import type { HanziWord } from "@/data/model";
import { arrayFilterUnique } from "@pinyinly/lib/collections";
import { useLiveQuery, inArray } from "@tanstack/react-db";
import { Link } from "expo-router";
import { Pressable } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { cn } from "tailwind-variants";
import { useDb } from "./hooks/useDb";
import { libraryHanziWordHref } from "./libraryRoutes";
import { surfaceClass } from "./surfaceStyles";
import type { Mutable } from "@pinyinly/lib/types";

export function GroupedHanziWords({
  hanziWords,
}: {
  hanziWords: readonly HanziWord[];
}) {
  const db = useDb();
  const { data: rows } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) =>
          inArray(entry.hanziWord, hanziWords as Mutable<typeof hanziWords>),
        )
        // Then by character count
        .orderBy(({ entry }) => entry.hanziCharacterCount, `asc`)
        // Sort lexically first (lowest priority)
        .orderBy(({ entry }) => entry.hanzi, `asc`),
  });

  const filteredRows = rows.filter(
    arrayFilterUnique((entry) => entry.hanziWord),
  );

  return (
    <View className="gap-2">
      {filteredRows.map((entry) => (
        <Link
          href={libraryHanziWordHref(entry.hanziWord, { modal: false })}
          asChild
          key={entry.hanziWord}
        >
          <Pressable
            className={cn(
              surfaceClass({ interactive: true }),
              `flex-row items-center gap-3 px-4 py-3`,
            )}
          >
            <Text className="font-sans text-2xl font-semibold text-fg-loud">
              {entry.hanzi}
            </Text>
            <View className="flex-1">
              {entry.gloss[0] == null ? null : (
                <Text className="font-sans text-sm">{entry.gloss[0]}</Text>
              )}
              {entry.pinyin?.[0] == null ? null : (
                <Text className="font-sans text-xs text-muted-fg">
                  {entry.pinyin[0]}
                </Text>
              )}
            </View>
          </Pressable>
        </Link>
      ))}
    </View>
  );
}
