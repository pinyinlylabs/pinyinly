import type { CompactWordRowsEntry } from "@/client/ui/CompactWordRows";
import type { HanziCharacter } from "@/data/model";
import { and, eq, like, not, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./useDb";

const maxUsedInWords = 5;

export function useLibraryHanziCharacterUsedInWords(
  hanzi: HanziCharacter,
): readonly CompactWordRowsEntry[] {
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

  return dictionaryEntries;
}
