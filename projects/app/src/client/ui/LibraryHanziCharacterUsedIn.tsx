import type { HanziCharacter } from "@/data/model";
import { View } from "@/client/ui/View";
import { CompactWordRows } from "./CompactWordRows";
import type { LibraryTitledBoxTab } from "./LibraryTitledBox";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { useLibraryHanziCharacterUsedInCharacters } from "./hooks/useLibraryHanziCharacterUsedInCharacters";
import { useLibraryHanziCharacterUsedInWords } from "./hooks/useLibraryHanziCharacterUsedInWords";

export type LibraryHanziCharacterUsedInTabId = `characters` | `words`;

export function LibraryHanziCharacterUsedIn({
  hanzi,
}: {
  hanzi: HanziCharacter;
}) {
  const usedInCharacters = useLibraryHanziCharacterUsedInCharacters(hanzi);
  const usedInWords = useLibraryHanziCharacterUsedInWords(hanzi);

  const tabs: LibraryTitledBoxTab<LibraryHanziCharacterUsedInTabId>[] = [];

  if (usedInCharacters.length > 0) {
    tabs.push({
      id: `characters`,
      label: `Characters`,
      standaloneTitle: `Used in characters`,
      content: (
        <View className="p-3">
          <CompactWordRows dictionaryEntries={usedInCharacters} />
        </View>
      ),
    });
  }

  if (usedInWords.length > 0) {
    tabs.push({
      id: `words`,
      label: `Words`,
      standaloneTitle: `Used in words`,
      content: (
        <View className="p-3">
          <CompactWordRows dictionaryEntries={usedInWords} />
        </View>
      ),
    });
  }

  return <LibraryTitledBox title="Used in" tabs={tabs} />;
}
