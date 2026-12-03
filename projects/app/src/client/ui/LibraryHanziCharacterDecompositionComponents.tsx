import type { HanziCharacter } from "@/data/model";
import { Platform } from "react-native";
import { View } from "@/client/ui/View";
import { Text } from "@/client/ui/Text";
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
  const isWeb = Platform.OS === `web`;

  return (
    <View className="gap-2 p-3 px-4">
      <View
        className={
          isWeb
            ? `grid grid-cols-[repeat(auto-fill,minmax(80px,1fr))] gap-x-2 gap-y-3.5`
            : `-mx-1 flex-row flex-wrap gap-y-3.5`
        }
      >
        {sortedDecompositionComponents.map((treeItem, index) => (
          <View
            key={index}
            className={
              isWeb ? `min-w-0 items-center` : `w-1/4 items-center px-1`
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
