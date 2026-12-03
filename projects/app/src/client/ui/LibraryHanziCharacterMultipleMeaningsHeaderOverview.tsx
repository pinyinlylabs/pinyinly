import type { HanziCharacter, Skill, SrsStateType } from "@/data/model";
import type { IsExhaustedRest } from "@pinyinly/lib/types";
import { View } from "@/client/ui/View";
import { ComponentLozenge } from "./ComponentLozenge";
import { HskLozengeWithTooltip } from "./HskLozengeWithTooltip";
import { getHskLevelDetails } from "./HskLozengeWithTooltip.utils";
import { useLibraryHanziHskEntries } from "./hooks/useLibraryHanziHskEntries";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./hooks/useDb";
import { LibraryHanziMeaningsPanel } from "./LibraryHanziMeaningsPanel";
import { HanziStrokesAnimatedTile } from "./HanziStrokesAnimatedTile";
import { LibraryHanziHeaderOverview } from "./LibraryHanziHeaderOverview";

export function LibraryHanziCharacterMultipleMeaningsHeaderOverview({
  hanzi,
  skillSrsStates,
  onModalDismiss,
  ...rest
}: {
  hanzi: HanziCharacter;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
  onModalDismiss?: () => void;
}) {
  true satisfies IsExhaustedRest<typeof rest>;

  const db = useDb();

  const { data: characterData } = useLiveQuery({
    query: (q) =>
      q
        .from({ character: db.characterCollection })
        .where(({ character }) => eq(character.hanzi, hanzi))
        .findOne(),
  });
  const hskEntries = useLibraryHanziHskEntries(hanzi);
  const hasHskLozenge = getHskLevelDetails(hskEntries).length > 0;

  return (
    <LibraryHanziHeaderOverview
      hanzi={hanzi}
      onModalDismiss={onModalDismiss}
      topLozenges={
        hasHskLozenge || characterData?.isComponent ? (
          <View className="flex-row items-center gap-1">
            <HskLozengeWithTooltip entries={hskEntries} />
            {characterData?.isComponent ? (
              <ComponentLozenge isStructural={characterData.isStructural} />
            ) : null}
          </View>
        ) : null
      }
      headingAccessory={
        <HanziStrokesAnimatedTile hanzi={hanzi} autoPlay hideFgWhenIdle />
      }
    >
      <LibraryHanziMeaningsPanel
        hanzi={hanzi}
        skillSrsStates={skillSrsStates}
      />
    </LibraryHanziHeaderOverview>
  );
}
