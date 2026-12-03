import type { HanziCharacter } from "@/data/model";
import { useState } from "react";
import { View } from "@/client/ui/View";
import { Text } from "@/client/ui/Text";
import { HanziStrokesAnimatedTile } from "./HanziStrokesAnimatedTile";
import { LibraryTitledBox } from "./LibraryTitledBox";
import type { LibraryHanziCharacterDecompositionComponentsData } from "./hooks/useLibraryHanziCharacterDecompositionComponents";
import { useLibraryHanziCharacterDecompositionComponents } from "./hooks/useLibraryHanziCharacterDecompositionComponents";

const decompositionGridMinColumnWidth = 80;
const decompositionGridColumnGap = 8;
const decompositionGridRowGap = 14;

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
  const [decompositionGridWidth, setDecompositionGridWidth] =
    useState<number>(0);

  const hasMeasuredWidth = decompositionGridWidth > 0;
  const gridColumnCount = hasMeasuredWidth
    ? Math.max(
        1,
        Math.floor(
          (decompositionGridWidth + decompositionGridColumnGap) /
            (decompositionGridMinColumnWidth + decompositionGridColumnGap),
        ),
      )
    : 1;
  const gridCellWidth = hasMeasuredWidth
    ? (decompositionGridWidth -
        decompositionGridColumnGap * (gridColumnCount - 1)) /
      gridColumnCount
    : undefined;

  return (
    <View className="gap-2 p-3 px-4">
      <View
        className="flex-row flex-wrap"
        onLayout={(event) => {
          const nextWidth = Math.floor(event.nativeEvent.layout.width);
          setDecompositionGridWidth((prev) =>
            prev === nextWidth ? prev : nextWidth,
          );
        }}
        style={{
          columnGap: decompositionGridColumnGap,
          rowGap: decompositionGridRowGap,
        }}
      >
        {sortedDecompositionComponents.map((treeItem, index) => (
          <View
            key={index}
            className="items-center"
            style={
              gridCellWidth == null
                ? { minWidth: decompositionGridMinColumnWidth }
                : { width: gridCellWidth }
            }
          >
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
          </View>
        ))}
      </View>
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
