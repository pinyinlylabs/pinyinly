import type { HanziCharacter } from "@/data/model";
import { View } from "@/client/ui/View";
import { CompactWordRows } from "./CompactWordRows";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { useLibraryHanziCharacterLooksSimilarTo } from "./hooks/useLibraryHanziCharacterLooksSimilarTo";

export function LibraryHanziCharacterLooksSimilarTo({
  hanzi,
}: {
  hanzi: HanziCharacter;
}) {
  const entries = useLibraryHanziCharacterLooksSimilarTo(hanzi);

  if (entries.length === 0) {
    return null;
  }

  return (
    <LibraryTitledBox title="Looks similar to">
      <View className="p-3">
        <CompactWordRows dictionaryEntries={entries} />
      </View>
    </LibraryTitledBox>
  );
}
