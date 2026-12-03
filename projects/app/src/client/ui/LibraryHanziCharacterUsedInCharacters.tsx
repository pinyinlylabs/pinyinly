import type { HanziCharacter } from "@/data/model";
import { View } from "@/client/ui/View";
import { CompactWordRows } from "./CompactWordRows";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { useLibraryHanziCharacterUsedInCharacters } from "./hooks/useLibraryHanziCharacterUsedInCharacters";

export function LibraryHanziCharacterUsedInCharacters({
  hanzi,
}: {
  hanzi: HanziCharacter;
}) {
  const entries = useLibraryHanziCharacterUsedInCharacters(hanzi);

  if (entries.length === 0) {
    return null;
  }

  return (
    <LibraryTitledBox title="Used in characters">
      <View className="p-3">
        <CompactWordRows dictionaryEntries={entries} />
      </View>
    </LibraryTitledBox>
  );
}
