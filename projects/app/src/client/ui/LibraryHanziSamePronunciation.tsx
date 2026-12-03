import type { HanziText } from "@/data/model";
import { View } from "@/client/ui/View";
import { CompactWordRows } from "./CompactWordRows";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { useLibraryHanziSamePronunciation } from "./hooks/useLibraryHanziSamePronunciation";

export function LibraryHanziSamePronunciation({ hanzi }: { hanzi: HanziText }) {
  const samePronunciationRows = useLibraryHanziSamePronunciation(hanzi);

  if (samePronunciationRows.length === 0) {
    return null;
  }

  return (
    <LibraryTitledBox title="Same pronunciation">
      <View className="p-3">
        <CompactWordRows dictionaryEntries={samePronunciationRows} />
      </View>
    </LibraryTitledBox>
  );
}
