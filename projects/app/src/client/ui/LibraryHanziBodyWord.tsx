import type { HanziText, HanziWord } from "@/data/model";
import { View } from "@/client/ui/View";
import { PylyMdxComponents } from "./PylyMdxComponents";
import { LibraryAiExplanation } from "./LibraryAiExplanation";
import { LibraryHanziExternalResources } from "./LibraryHanziExternalResources";
import { LibraryHanziSimilarItems } from "./LibraryHanziSimilarItems";
import { LibraryHanziWordHeaderOverview } from "./LibraryHanziWordHeaderOverview";
import { LibraryHanziWordCharacters } from "./LibraryHanziWordCharacters";
import { useSkillSrsStates } from "./hooks/useSkillSrsStates";

export function LibraryHanziBodyWord({
  hanzi,
  selectedHanziWord,
  onHanziWordSelected,
}: {
  hanzi: HanziText;
  selectedHanziWord: HanziWord | null;
  onHanziWordSelected?: (hanziWord: HanziWord) => void;
}) {
  const skillSrsStates = useSkillSrsStates();

  return (
    <PylyMdxComponents>
      <View className="flex-1 gap-10 bg-bg pb-7">
        <LibraryHanziWordHeaderOverview
          hanzi={hanzi}
          studyHanziWord={selectedHanziWord}
          onHanziWordSelected={onHanziWordSelected}
          skillSrsStates={skillSrsStates}
        />

        <LibraryHanziWordCharacters hanzi={hanzi} />

        <LibraryHanziSimilarItems hanzi={hanzi} />

        <LibraryAiExplanation hanzi={hanzi} />

        <LibraryHanziExternalResources hanzi={hanzi} />
      </View>
    </PylyMdxComponents>
  );
}
