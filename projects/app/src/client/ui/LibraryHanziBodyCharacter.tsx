import type { HanziCharacter } from "@/data/model";
import { View } from "@/client/ui/View";
import { PylyMdxComponents } from "./PylyMdxComponents";
import { LibraryAiExplanation } from "./LibraryAiExplanation";
import { LibraryHanziCharacterHowToRemember } from "./LibraryHanziCharacterHowToRemember";
import { LibraryHanziCharacterStructure } from "./LibraryHanziCharacterStructure";
import { LibraryHanziCharacterUsedIn } from "./LibraryHanziCharacterUsedIn";
import { LibraryHanziExternalResources } from "./LibraryHanziExternalResources";
import { LibraryHanziSimilarItems } from "./LibraryHanziSimilarItems";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./hooks/useDb";
import { LibraryHanziCharacterMultipleMeaningsHeaderOverview } from "./LibraryHanziCharacterMultipleMeaningsHeaderOverview";
import { useSkillSrsStates } from "./hooks/useSkillSrsStates";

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
