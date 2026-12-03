import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import type { HanziCharacter, HanziStrokeType } from "@/data/model";
import { getHanziStrokeTypeDetail } from "@/util/strokeType";
import { Platform } from "react-native";
import { HanziGraphic } from "./HanziGraphic";
import { LibraryTitledBox } from "./LibraryTitledBox";
import type { LibraryHanziCharacterStrokesData } from "./hooks/useLibraryHanziCharacterStrokes";
import { useLibraryHanziCharacterStrokes } from "./hooks/useLibraryHanziCharacterStrokes";

export function LibraryHanziCharacterStrokes({
  hanzi,
}: {
  hanzi: HanziCharacter;
}) {
  const data = useLibraryHanziCharacterStrokes(hanzi);

  if (data == null) {
    return null;
  }

  return (
    <LibraryTitledBox title="Strokes">
      <LibraryHanziCharacterStrokesContent hanzi={hanzi} {...data} />
    </LibraryTitledBox>
  );
}

export function LibraryHanziCharacterStrokesContent({
  hanzi,
  strokeTypes,
  strokePaths,
  medianPaths,
}: {
  hanzi: HanziCharacter;
} & LibraryHanziCharacterStrokesData) {
  const isWeb = Platform.OS === `web`;

  return (
    <View className="p-3 px-4">
      <View
        className={
          isWeb
            ? `grid grid-cols-[repeat(auto-fill,minmax(80px,1fr))] gap-x-2 gap-y-3.5`
            : `-mx-1 flex-row flex-wrap gap-y-3.5`
        }
      >
        {strokeTypes.map((strokeType, index) => {
          const strokePath = strokePaths[index];
          if (strokePath == null) {
            return null;
          }

          return (
            <View
              key={`${hanzi}-${index}`}
              className={
                isWeb ? `min-w-0 items-center` : `w-1/4 items-center px-1`
              }
            >
              <LibraryHanziCharacterStrokeTile
                hanzi={hanzi}
                index={index}
                strokeType={strokeType}
                strokePath={strokePath}
                medianPath={medianPaths?.[index]}
                allStrokePaths={strokePaths}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}

function LibraryHanziCharacterStrokeTile({
  hanzi,
  index,
  strokeType,
  strokePath,
  medianPath,
  allStrokePaths,
}: {
  hanzi: HanziCharacter;
  index: number;
  strokeType: HanziStrokeType;
  strokePath: string;
  medianPath: string | undefined;
  allStrokePaths: string[];
}) {
  const detail = getHanziStrokeTypeDetail(strokeType);
  const strokeNumber = index + 1;
  const canAnimate = medianPath != null && medianPath.trim().length > 0;

  return (
    <View className="w-full items-center gap-1">
      <Text className="font-sans text-xs font-medium text-muted-fg tabular-nums">
        {strokeNumber}
      </Text>

      <View className="size-14 items-center justify-center rounded-md bg-fg/5 p-1">
        <HanziGraphic
          className="size-12 text-fg"
          bgSvgPaths={allStrokePaths}
          fgSvgPaths={[strokePath]}
          fgSvgPathsMedians={canAnimate ? [medianPath] : undefined}
          autoPlay={false}
          accessibilityLabel={`Stroke ${strokeNumber} of ${hanzi}: ${detail.chineseName} (${detail.pinyin})`}
          animateAccessibilityLabel={`Animate stroke ${strokeNumber} of ${hanzi}`}
          replayAccessibilityLabel={`Replay stroke ${strokeNumber} of ${hanzi}`}
        />
      </View>

      <View className="items-center">
        <Text className="text-center font-sans text-sm/tight font-medium text-fg">
          {detail.chineseName}
        </Text>
        <Text className="text-center font-sans text-xs/tight text-muted-fg">
          {detail.pinyin}
        </Text>
      </View>
    </View>
  );
}
