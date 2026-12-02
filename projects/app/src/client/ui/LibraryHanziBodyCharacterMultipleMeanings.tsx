import type { HanziCharacter, HanziWord } from "@/data/model";
import { View } from "@/client/ui/View";
import { PylyMdxComponents } from "./PylyMdxComponents";
import { LibraryAiExplanation } from "./LibraryAiExplanation";
import { LibraryHanziCharacterDecompositionComponents } from "./LibraryHanziCharacterDecompositionComponents";
import { LibraryHanziCharacterMeaning } from "./LibraryHanziCharacterMeaning";
import { LibraryHanziCharacterStrokes } from "./LibraryHanziCharacterStrokes";
import { LibraryHanziCharacterUsedInCharacters } from "./LibraryHanziCharacterUsedInCharacters";
import { LibraryHanziExternalResources } from "./LibraryHanziExternalResources";
import { LibraryHanziCharacterPronunciation } from "./LibraryHanziCharacterPronunciation";
import { LibraryHanziCharacterUsedInWords } from "./LibraryHanziCharacterUsedInWords";
import { LibraryHanziRelatedMeanings } from "./LibraryHanziRelatedMeanings";
import { LibraryHanziSamePronunciation } from "./LibraryHanziSamePronunciation";
import { LibraryHanziCharacterHeaderOverview } from "./LibraryHanziCharacterHeaderOverview";
import { LibraryHanziCharacterChooseAMeaning } from "./LibraryHanziCharacterChooseAMeaning";
import { useState } from "react";
import { useSkillSrsStates } from "./hooks/useSkillSrsStates";
import { LibraryHanziSkillLevelBreakdownBox } from "./LibraryHanziSkillLevelBreakdown";

export function LibraryHanziBodyCharacterMultipleMeanings({
  hanzi,
  onModalDismiss,
}: {
  hanzi: HanziCharacter;
  onModalDismiss?: () => void;
}) {
  const [hanziWord, setHanziWord] = useState<HanziWord | null>(null);
  const skillSrsStates = useSkillSrsStates();

  return (
    <PylyMdxComponents>
      <View className="flex-1 gap-10 bg-bg pb-7">
        <LibraryHanziCharacterHeaderOverview
          hanzi={hanzi}
          hanziWord={hanziWord}
          onModalDismiss={onModalDismiss}
        />

        <LibraryHanziCharacterChooseAMeaning
          hanzi={hanzi}
          hanziWord={hanziWord}
          onHanziWordChanged={setHanziWord}
          skillSrsStates={skillSrsStates}
        />

        <LibraryHanziCharacterMeaning hanzi={hanzi} hanziWord={hanziWord} />

        <LibraryHanziCharacterPronunciation
          hanzi={hanzi}
          hanziWord={hanziWord}
        />

        <LibraryHanziCharacterDecompositionComponents hanzi={hanzi} />

        <LibraryHanziCharacterStrokes hanzi={hanzi} />

        <LibraryHanziCharacterUsedInCharacters hanzi={hanzi} />

        <LibraryHanziCharacterUsedInWords hanzi={hanzi} />

        <LibraryHanziRelatedMeanings hanzi={hanzi} />

        <LibraryHanziSamePronunciation hanzi={hanzi} />

        <LibraryAiExplanation hanzi={hanzi} />

        {hanziWord == null ? null : (
          <LibraryHanziSkillLevelBreakdownBox
            hanziWord={hanziWord}
            skillSrsStates={skillSrsStates}
          />
        )}

        <LibraryHanziExternalResources hanzi={hanzi} />
      </View>
    </PylyMdxComponents>
  );
}
