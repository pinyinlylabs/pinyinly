import type { HanziCharacter } from "@/data/model";
import { and, eq, like, not, useLiveQuery } from "@tanstack/react-db";
import { View } from "@/client/ui/View";
import { CompactWordRows } from "./CompactWordRows";
import { useDb } from "./hooks/useDb";
import { LibraryTitledBox } from "./LibraryTitledBox";

const maxUsedInWords = 5;

export function LibraryHanziCharacterUsedInWords({
  hanzi,
}: {
  hanzi: HanziCharacter;
}) {
  const db = useDb();
  const { data: dictionaryEntries } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) =>
          and(like(entry.hanzi, `%${hanzi}%`), not(eq(entry.hanzi, hanzi))),
        )
        .orderBy(({ entry }) => entry.hskSortKey, `asc`)
        .orderBy(({ entry }) => entry.hanziCharacterCount, `asc`)
        .orderBy(({ entry }) => entry.hanziWord, `asc`)
        .select(({ entry }) => ({
          hanzi: entry.hanzi,
          hanziWord: entry.hanziWord,
          hsk: entry.hsk,
          hskFirstAppearance: entry.hskFirstAppearance,
          gloss: entry.gloss,
          pinyin: entry.pinyin,
        }))
        .distinct()
        .limit(maxUsedInWords),
  });

  if (dictionaryEntries.length === 0) {
    return null;
  }

  return (
    <LibraryTitledBox title="Used in words">
      <View className="p-3">
        <CompactWordRows dictionaryEntries={dictionaryEntries} />
      </View>
    </LibraryTitledBox>
  );
}
