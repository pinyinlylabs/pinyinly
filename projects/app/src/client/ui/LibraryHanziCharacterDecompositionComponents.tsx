import type { HanziCharacter } from "@/data/model";
import { View } from "@/client/ui/View";
import { Text } from "@/client/ui/Text";
import {
  CharacterBreakdownTileCell,
  CharacterBreakdownTileGrid,
} from "./CharacterBreakdownTileGrid";
import { HanziStrokesAnimatedTile } from "./HanziStrokesAnimatedTile";
import { LibraryTitledBox } from "./LibraryTitledBox";
import type { LibraryHanziCharacterDecompositionComponentsData } from "./hooks/useLibraryHanziCharacterDecompositionComponents";
import { useLibraryHanziCharacterDecompositionComponents } from "./hooks/useLibraryHanziCharacterDecompositionComponents";

export function LibraryHanziCharacterDecompositionComponents({
  hanzi,
}: {
  hanzi: HanziCharacter;
}) {
  const data = useLibraryHanziCharacterDecompositionComponents(hanzi);

  if (data == null) {
    return null;
  }

  return (
    <LibraryTitledBox title="Character components">
      <LibraryHanziCharacterDecompositionComponentsContent
        hanzi={hanzi}
        {...data}
      />
    </LibraryTitledBox>
  );
}

export function LibraryHanziCharacterDecompositionComponentsContent({
  hanzi,
  sortedDecompositionComponents,
  primaryGlossByHanzi,
  showStrokeConformance,
  hasVariantComponents,
}: {
  hanzi: HanziCharacter;
} & LibraryHanziCharacterDecompositionComponentsData) {
  return (
    <View className="gap-2 p-3">
      <CharacterBreakdownTileGrid>
        {sortedDecompositionComponents.map((treeItem, index) => (
          <CharacterBreakdownTileCell key={index}>
            <HanziStrokesAnimatedTile
              componentHanzi={treeItem.hanzi}
              fillWidth
              variant="compact"
              hanzi={hanzi}
              componentStrokeSpec={treeItem.strokeSpec}
              componentVariantStrokeSpec={
                showStrokeConformance
                  ? (treeItem.variantStrokeSpec ?? null)
                  : null
              }
              label={primaryGlossByHanzi.get(treeItem.hanzi) ?? null}
              labelNumberOfLines={2}
            />
          </CharacterBreakdownTileCell>
        ))}
      </CharacterBreakdownTileGrid>
      {hasVariantComponents ? (
        <View className="flex-row items-center gap-1.5 pt-2">
          <View className="size-2 rounded-full bg-amber" />
          <Text className="pyly-body-caption text-muted-fg">
            Highlighted strokes differ from the standalone component.
          </Text>
        </View>
      ) : null}
    </View>
  );
}
