import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { use } from "react";
import type { HanziCharacter, Skill, SrsStateType } from "@/data/model";
import type { IsExhaustedRest } from "@pinyinly/lib/types";
import { View } from "@/client/ui/View";
import { ComponentLozenge } from "./ComponentLozenge";
import { HskLozengeWithTooltip } from "./HskLozengeWithTooltip";
import { getHskLevelDetails } from "./HskLozengeWithTooltip.utils";
import { useLibraryHanziHskEntries } from "./hooks/useLibraryHanziHskEntries";
import { Text } from "./Text";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./hooks/useDb";
import { LibraryHanziMeaningsPanel } from "./LibraryHanziMeaningsPanel";
import { LibraryHanziBookmarkMenu } from "./LibraryHanziBookmarkMenu";
import { HanziStrokesAnimatedTile } from "./HanziStrokesAnimatedTile";
import { LibraryPageEditModeContext } from "./LibraryPageEditModeContext";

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
  const libraryPageEditMode = use(LibraryPageEditModeContext);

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
    <View className="gap-3 pl-4">
      {hasHskLozenge || characterData?.isComponent ? (
        <View className="flex-row items-center gap-1">
          <HskLozengeWithTooltip entries={hskEntries} />
          {characterData?.isComponent ? (
            <ComponentLozenge isStructural={characterData.isStructural} />
          ) : null}
        </View>
      ) : null}
      <View>
        <HeaderProvider.ScrollTrigger title={hanzi} />
        <View className="flex-row items-center gap-3">
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            <Text className="font-sans text-[48px] font-semibold text-fg-loud">
              {hanzi}
            </Text>
            <HanziStrokesAnimatedTile hanzi={hanzi} autoPlay hideFgWhenIdle />
          </View>
          <HeaderProvider.ActionsPortal>
            <LibraryHanziBookmarkMenu
              hanzi={hanzi}
              onModalDismiss={onModalDismiss}
              libraryPageEditMode={libraryPageEditMode}
            />
          </HeaderProvider.ActionsPortal>
        </View>
      </View>
      <View className="mb-3">
        <LibraryHanziMeaningsPanel
          hanzi={hanzi}
          skillSrsStates={skillSrsStates}
        />
      </View>
    </View>
  );
}
