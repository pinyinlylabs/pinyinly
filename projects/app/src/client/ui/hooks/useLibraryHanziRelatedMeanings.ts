import type { CompactWordRowsEntry } from "@/client/ui/CompactWordRows";
import { buildRelatedMeaningMatches } from "@/client/ui/LibraryHanziRelatedMeanings.utils";
import type { HanziText } from "@/data/model";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./useDb";

export function useLibraryHanziRelatedMeanings(
  hanzi: HanziText,
): readonly CompactWordRowsEntry[] {
  const db = useDb();

  const { data: currentEntries } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => eq(entry.hanzi, hanzi)),
  });

  const { data: allEntries } = useLiveQuery({
    query: (q) => q.from({ entry: db.dictionaryCollection }),
  });

  const relatedMatches = buildRelatedMeaningMatches({
    currentEntries,
    allEntries,
    hanzi,
  });

  return relatedMatches.map(({ entry }) => ({
    ...entry,
    hsk: entry.hsk ?? null,
    hskFirstAppearance: entry.hskFirstAppearance ?? null,
    pinyin: entry.pinyin ?? null,
  }));
}
