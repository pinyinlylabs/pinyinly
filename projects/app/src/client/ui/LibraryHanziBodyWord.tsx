import type { HanziText, HanziWord } from "@/data/model";
import { View } from "@/client/ui/View";
import { useState } from "react";
import { PylyMdxComponents } from "./PylyMdxComponents";
import { LibraryAiExplanation } from "./LibraryAiExplanation";
import { LibraryHanziExternalResources } from "./LibraryHanziExternalResources";
import { LibraryHanziRelatedMeanings } from "./LibraryHanziRelatedMeanings";
import { LibraryHanziSamePronunciation } from "./LibraryHanziSamePronunciation";
import { LibraryHanziWordHeaderOverview } from "./LibraryHanziWordHeaderOverview";
import { LibraryHanziWordCharacters } from "./LibraryHanziWordCharacters";
import { useSkillSrsStates } from "./hooks/useSkillSrsStates";
import { LibraryHanziSkillLevelBreakdownBox } from "./LibraryHanziSkillLevelBreakdown";

export function LibraryHanziBodyWord({
  hanzi,
  onModalDismiss,
}: {
  hanzi: HanziText;
  onModalDismiss?: () => void;
}) {
  const [studyHanziWord, setStudyHanziWord] = useState<HanziWord | null>(null);
  const skillSrsStates = useSkillSrsStates();

  return (
    <PylyMdxComponents>
      <View className="flex-1 gap-10 bg-bg pb-7">
        <LibraryHanziWordHeaderOverview
          hanzi={hanzi}
          studyHanziWord={studyHanziWord}
          onHanziWordSelected={setStudyHanziWord}
          skillSrsStates={skillSrsStates}
          onModalDismiss={onModalDismiss}
        />

        <LibraryHanziWordCharacters hanzi={hanzi} />

        <LibraryHanziRelatedMeanings hanzi={hanzi} />

        <LibraryHanziSamePronunciation hanzi={hanzi} />

        <LibraryAiExplanation hanzi={hanzi} />

        {studyHanziWord == null ? null : (
          <LibraryHanziSkillLevelBreakdownBox
            hanziWord={studyHanziWord}
            skillSrsStates={skillSrsStates}
          />
        )}

        <LibraryHanziExternalResources hanzi={hanzi} />
      </View>
    </PylyMdxComponents>
  );
}
