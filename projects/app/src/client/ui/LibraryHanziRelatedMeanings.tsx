import type { HanziText } from "@/data/model";
import { View } from "@/client/ui/View";
import { CompactWordRows } from "./CompactWordRows";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { useLibraryHanziRelatedMeanings } from "./hooks/useLibraryHanziRelatedMeanings";

export function LibraryHanziRelatedMeanings({ hanzi }: { hanzi: HanziText }) {
  const relatedWordRows = useLibraryHanziRelatedMeanings(hanzi);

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
