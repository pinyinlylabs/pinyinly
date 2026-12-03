import { libraryPayloadQuery } from "@/client/query";
import type { CompactWordRowsEntry } from "@/client/ui/CompactWordRows";
import type { HanziCharacter, HanziText } from "@/data/model";
import { inArray, useLiveQuery } from "@tanstack/react-db";
import { useQuery } from "@tanstack/react-query";
import { useDb } from "./useDb";

export function useLibraryHanziCharacterLooksSimilarTo(
  hanzi: HanziCharacter | null,
): readonly CompactWordRowsEntry[] {
  const db = useDb();
  const { data: libraryPayload } = useQuery({
    ...libraryPayloadQuery(hanzi ?? (`` as HanziText)),
    enabled: hanzi != null,
  });
  const visuallySimilar = libraryPayload?.visuallySimilar ?? [];

  const { data: dictionaryEntries } = useLiveQuery({
    query: (q) =>
      visuallySimilar.length === 0
        ? null
        : q
            .from({ entry: db.dictionaryCollection })
            .where(({ entry }) => inArray(entry.hanzi, visuallySimilar))
            .orderBy(({ entry }) => entry.hskSortKey, `asc`)
            .orderBy(({ entry }) => entry.hanziWord, `asc`),
  });

  if (visuallySimilar.length === 0) {
    return [];
  }

  return visuallySimilar.map((character) => {
    const entry = dictionaryEntries?.find((item) => item.hanzi === character);
    return {
      hanzi: character,
      hanziWord: entry?.hanziWord,
      hsk: entry?.hsk,
      hskFirstAppearance: entry?.hskFirstAppearance,
      gloss: entry?.gloss,
      pinyin: entry?.pinyin,
    };
  });
}
