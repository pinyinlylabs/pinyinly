import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import type { HanziCharacter, HanziStrokeType } from "@/data/model";
import { getHanziStrokeTypeDetail } from "@/util/strokeType";
import { useState } from "react";
import { HanziGraphic } from "./HanziGraphic";
import { LibraryTitledBox } from "./LibraryTitledBox";
import type { LibraryHanziCharacterStrokesData } from "./hooks/useLibraryHanziCharacterStrokes";
import { useLibraryHanziCharacterStrokes } from "./hooks/useLibraryHanziCharacterStrokes";

const strokeGridMinColumnWidth = 80;
const strokeGridColumnGap = 8;
const strokeGridRowGap = 14;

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
  const [gridWidth, setGridWidth] = useState<number>(0);

  const hasMeasuredWidth = gridWidth > 0;
  const gridColumnCount = hasMeasuredWidth
    ? Math.max(
        1,
        Math.floor(
          (gridWidth + strokeGridColumnGap) /
            (strokeGridMinColumnWidth + strokeGridColumnGap),
        ),
      )
    : 1;
  const gridCellWidth = hasMeasuredWidth
    ? (gridWidth - strokeGridColumnGap * (gridColumnCount - 1)) /
      gridColumnCount
    : undefined;

  return (
    <View className="p-3 px-4">
      <View
        className="flex-row flex-wrap"
        onLayout={(event) => {
          const nextWidth = Math.floor(event.nativeEvent.layout.width);
          setGridWidth((prev) => (prev === nextWidth ? prev : nextWidth));
        }}
        style={{
          columnGap: strokeGridColumnGap,
          rowGap: strokeGridRowGap,
        }}
      >
        {strokeTypes.map((strokeType, index) => {
          const strokePath = strokePaths[index];
          if (strokePath == null) {
            return null;
          }

          return (
            <View
              key={`${hanzi}-${index}`}
              className="items-center"
              style={
                gridCellWidth == null
                  ? { minWidth: strokeGridMinColumnWidth }
                  : { width: gridCellWidth }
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

      <View className="size-14 items-center justify-center rounded-md bg-bg p-1">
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
        <Text className="text-center font-sans text-sm/tight font-medium text-fg-loud">
          {detail.chineseName}
        </Text>
        <Text className="text-center font-sans text-xs/tight text-muted-fg">
          {detail.pinyin}
        </Text>
      </View>
    </View>
  );
}
