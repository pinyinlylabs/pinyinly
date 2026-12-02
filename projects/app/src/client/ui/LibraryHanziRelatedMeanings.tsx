import type { HanziText } from "@/data/model";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { View } from "@/client/ui/View";
import { CompactWordRows } from "./CompactWordRows";
import type { CompactWordRowsEntry } from "./CompactWordRows";
import { useDb } from "./hooks/useDb";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { buildRelatedMeaningMatches } from "./LibraryHanziRelatedMeanings.utils";

export function LibraryHanziRelatedMeanings({ hanzi }: { hanzi: HanziText }) {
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
  const relatedWordRows: CompactWordRowsEntry[] = relatedMatches.map(
    ({ entry }) => ({
      ...entry,
      hsk: entry.hsk ?? null,
      hskFirstAppearance: entry.hskFirstAppearance ?? null,
      pinyin: entry.pinyin ?? null,
    }),
  );

  if (relatedWordRows.length === 0) {
    return null;
  }

  return (
    <LibraryTitledBox title="Similar meaning">
      <View className="gap-4 p-3">
        <CompactWordRows dictionaryEntries={relatedWordRows} />
      </View>
    </LibraryTitledBox>
  );
}
