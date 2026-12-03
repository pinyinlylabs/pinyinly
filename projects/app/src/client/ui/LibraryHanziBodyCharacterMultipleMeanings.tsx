import type { HanziCharacter, HanziWord } from "@/data/model";
import { View } from "@/client/ui/View";
import { PylyMdxComponents } from "./PylyMdxComponents";
import { LibraryAiExplanation } from "./LibraryAiExplanation";
import { LibraryHanziCharacterHowToRemember } from "./LibraryHanziCharacterHowToRemember";
import { LibraryHanziCharacterStructure } from "./LibraryHanziCharacterStructure";
import { LibraryHanziCharacterUsedIn } from "./LibraryHanziCharacterUsedIn";
import { LibraryHanziExternalResources } from "./LibraryHanziExternalResources";
import { LibraryHanziSimilarItems } from "./LibraryHanziSimilarItems";
import { LibraryHanziCharacterHeaderOverview } from "./LibraryHanziCharacterHeaderOverview";
import { LibraryHanziCharacterChooseAMeaning } from "./LibraryHanziCharacterChooseAMeaning";
import { useState } from "react";
import { useSkillSrsStates } from "./hooks/useSkillSrsStates";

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

        <LibraryHanziCharacterHowToRemember
          hanzi={hanzi}
          hanziWord={hanziWord}
        />

        <LibraryHanziCharacterStructure hanzi={hanzi} />

        <LibraryHanziCharacterUsedIn hanzi={hanzi} />

        <LibraryHanziSimilarItems hanzi={hanzi} />

        <LibraryAiExplanation hanzi={hanzi} />

        <LibraryHanziExternalResources hanzi={hanzi} />
      </View>
    </PylyMdxComponents>
  );
}
