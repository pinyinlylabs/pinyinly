import type { HanziCharacter } from "@/data/model";
import { View } from "@/client/ui/View";
import { CompactWordRows } from "./CompactWordRows";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { useLibraryHanziCharacterUsedInWords } from "./hooks/useLibraryHanziCharacterUsedInWords";

export function LibraryHanziCharacterUsedInWords({
  hanzi,
}: {
  hanzi: HanziCharacter;
}) {
  const dictionaryEntries = useLibraryHanziCharacterUsedInWords(hanzi);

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
