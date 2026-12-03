import { isHanziCharacter } from "@/data/hanzi";
import type { HanziText } from "@/data/model";
import { View } from "@/client/ui/View";
import { CompactWordRows } from "./CompactWordRows";
import type { LibraryTitledBoxTab } from "./LibraryTitledBox";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { useLibraryHanziCharacterLooksSimilarTo } from "./hooks/useLibraryHanziCharacterLooksSimilarTo";
import { useLibraryHanziRelatedMeanings } from "./hooks/useLibraryHanziRelatedMeanings";
import { useLibraryHanziSamePronunciation } from "./hooks/useLibraryHanziSamePronunciation";

export type LibraryHanziSimilarItemsTabId =
  | `meaning`
  | `visually`
  | `pronunciation`;

export function LibraryHanziSimilarItems({ hanzi }: { hanzi: HanziText }) {
  const relatedMeanings = useLibraryHanziRelatedMeanings(hanzi);
  const looksSimilarTo = useLibraryHanziCharacterLooksSimilarTo(
    isHanziCharacter(hanzi) ? hanzi : null,
  );
  const samePronunciation = useLibraryHanziSamePronunciation(hanzi);

  const tabs: LibraryTitledBoxTab<LibraryHanziSimilarItemsTabId>[] = [];

  if (relatedMeanings.length > 0) {
    tabs.push({
      id: `meaning`,
      label: `Meaning`,
      standaloneTitle: `Similar meaning`,
      content: (
        <View className="p-3">
          <CompactWordRows dictionaryEntries={relatedMeanings} />
        </View>
      ),
    });
  }

  if (looksSimilarTo.length > 0) {
    tabs.push({
      id: `visually`,
      label: `Visually`,
      standaloneTitle: `Looks similar to`,
      content: (
        <View className="p-3">
          <CompactWordRows dictionaryEntries={looksSimilarTo} />
        </View>
      ),
    });
  }

  if (samePronunciation.length > 0) {
    tabs.push({
      id: `pronunciation`,
      label: `Pronunciation`,
      standaloneTitle: `Same pronunciation`,
      content: (
        <View className="p-3">
          <CompactWordRows dictionaryEntries={samePronunciation} />
        </View>
      ),
    });
  }

  return <LibraryTitledBox title="Similar items" tabs={tabs} />;
}
