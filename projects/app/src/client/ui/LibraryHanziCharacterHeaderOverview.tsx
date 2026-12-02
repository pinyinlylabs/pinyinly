import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { use } from "react";
import type { HanziCharacter, HanziWord } from "@/data/model";
import type { IsExhaustedRest } from "@pinyinly/lib/types";
import { View } from "@/client/ui/View";
import { ComponentLozenge } from "./ComponentLozenge";
import { HskLozengeWithTooltip } from "./HskLozengeWithTooltip";
import { getHskLevelDetails } from "./HskLozengeWithTooltip.utils";
import { useLibraryHanziHskEntries } from "./hooks/useLibraryHanziHskEntries";
import { Lozenge } from "./Lozenge";
import { Text } from "./Text";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./hooks/useDb";
import { deepDecomposeHanziWithStrokeSpecs } from "@/dictionary";
import { intersperse } from "@/client/react";
import { arrayFilterUnique } from "@pinyinly/lib/collections";
import {
  LibraryHanziBookmarkMenu,
  LibraryHanziMeaningBookmarkButton,
} from "./LibraryHanziBookmarkMenu";
import { HanziStrokesAnimatedTile } from "./HanziStrokesAnimatedTile";
import { LibraryPageEditModeContext } from "./LibraryPageEditModeContext";

export function LibraryHanziCharacterHeaderOverview({
  hanzi,
  hanziWord,
  onModalDismiss,
  ...rest
}: {
  hanzi: HanziCharacter;
  hanziWord: HanziWord | null;
  onModalDismiss?: () => void;
}) {
  true satisfies IsExhaustedRest<typeof rest>;

  const db = useDb();
  const libraryPageEditMode = use(LibraryPageEditModeContext);

  const { data: decompositionEntries } = useLiveQuery({
    query: (q) =>
      q.from({ decomposition: db.characterDecompositionsCollection }),
  });

  const { data: characterData } = useLiveQuery({
    query: (q) =>
      q
        .from({ character: db.characterCollection })
        .where(({ character }) => eq(character.hanzi, hanzi))
        .findOne(),
  });

  const { data: characterComponentFormsData } = useLiveQuery({
    query: (q) =>
      q
        .from({ character: db.characterCollection })
        .where(({ character }) => eq(character.componentFormOf, hanzi)),
  });

  const hskEntries = useLibraryHanziHskEntries(hanzi);
  const hasHskLozenge = getHskLevelDetails(hskEntries).length > 0;

  const decompositionItems = deepDecomposeHanziWithStrokeSpecs(
    hanzi,
    decompositionEntries,
  ).filter(arrayFilterUnique((x) => x.hanzi));

  return (
    <View className="gap-[10px]">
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
            <View className="flex-row items-center">
              {hanziWord == null ? null : (
                <LibraryHanziMeaningBookmarkButton hanziWord={hanziWord} />
              )}
              <LibraryHanziBookmarkMenu
                hanzi={hanzi}
                onModalDismiss={onModalDismiss}
                libraryPageEditMode={libraryPageEditMode}
              />
            </View>
          </HeaderProvider.ActionsPortal>
        </View>
      </View>
      <View className="flex-row items-center gap-3">
        <Text className="text-xs text-muted-fg">
          {characterData == null
            ? ` `
            : characterData.strokes === 1
              ? `${characterData.strokes} stroke`
              : `${characterData.strokes} strokes`}
        </Text>
      </View>
      <View className="flex-row items-center gap-3">
        <Lozenge color="muted-fg">Components</Lozenge>
        <Text className="text-xs text-muted-fg">
          {intersperse(
            decompositionItems.map((x) => x.hanzi),
            <> </>,
          )}
        </Text>
      </View>
      {characterComponentFormsData.length === 0 ? null : (
        <View className="flex-row items-center gap-3">
          <Lozenge color="muted-fg">Component forms</Lozenge>
          <Text className="text-xs text-muted-fg">
            {intersperse(
              characterComponentFormsData.map((x) => x.hanzi),
              <> </>,
            )}
          </Text>
        </View>
      )}
    </View>
  );
}
