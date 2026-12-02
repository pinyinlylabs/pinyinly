import type { HanziCharacter } from "@/data/model";
import { View } from "@/client/ui/View";
import { PylyMdxComponents } from "./PylyMdxComponents";
import { LibraryAiExplanation } from "./LibraryAiExplanation";
import { LibraryHanziCharacterDecompositionComponents } from "./LibraryHanziCharacterDecompositionComponents";
import { LibraryHanziCharacterMeaning } from "./LibraryHanziCharacterMeaning";
import { LibraryHanziCharacterLooksSimilarTo } from "./LibraryHanziCharacterLooksSimilarTo";
import { LibraryHanziCharacterStrokes } from "./LibraryHanziCharacterStrokes";
import { LibraryHanziCharacterUsedInCharacters } from "./LibraryHanziCharacterUsedInCharacters";
import { LibraryHanziExternalResources } from "./LibraryHanziExternalResources";
import { LibraryHanziCharacterPronunciation } from "./LibraryHanziCharacterPronunciation";
import { LibraryHanziCharacterUsedInWords } from "./LibraryHanziCharacterUsedInWords";
import { LibraryHanziRelatedMeanings } from "./LibraryHanziRelatedMeanings";
import { LibraryHanziSamePronunciation } from "./LibraryHanziSamePronunciation";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./hooks/useDb";
import { LibraryHanziCharacterMultipleMeaningsHeaderOverview } from "./LibraryHanziCharacterMultipleMeaningsHeaderOverview";
import { useSkillSrsStates } from "./hooks/useSkillSrsStates";
import { LibraryHanziSkillLevelBreakdownBox } from "./LibraryHanziSkillLevelBreakdown";

export function LibraryHanziBodyCharacter({
  hanzi,
  onModalDismiss,
}: {
  hanzi: HanziCharacter;
  onModalDismiss?: () => void;
}) {
  const db = useDb();
  const skillSrsStates = useSkillSrsStates();

  const { data: dictionaryEntry } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => eq(entry.hanzi, hanzi))
        .findOne(),
  });

  const hanziWord = dictionaryEntry?.hanziWord ?? null;

  return (
    <PylyMdxComponents>
      <View className="flex-1 gap-10 bg-bg pb-7">
        <LibraryHanziCharacterMultipleMeaningsHeaderOverview
          hanzi={hanzi}
          skillSrsStates={skillSrsStates}
          onModalDismiss={onModalDismiss}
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

        <LibraryHanziCharacterLooksSimilarTo hanzi={hanzi} />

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
