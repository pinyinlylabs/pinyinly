import { hanziSvgPathsQuery, libraryPayloadQuery } from "@/client/query";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import type { HanziCharacter, HanziStrokeType } from "@/data/model";
import {
  getHanziStrokeTypeDetail,
  parseHanziStrokeTypes,
} from "@/util/strokeType";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable } from "react-native";
import { HanziGraphic } from "./HanziGraphic";
import { LibraryTitledBox } from "./LibraryTitledBox";

const strokeGridMinColumnWidth = 80;
const strokeGridColumnGap = 8;
const strokeGridRowGap = 14;

export function LibraryHanziCharacterStrokes({
  hanzi,
}: {
  hanzi: HanziCharacter;
}) {
  const [gridWidth, setGridWidth] = useState<number>(0);

  const { data: libraryPayload } = useQuery(libraryPayloadQuery(hanzi));
  const { data: strokesData } = useQuery(hanziSvgPathsQuery(hanzi));

  const strokeTypesSpec = libraryPayload?.strokeTypes;
  const strokePaths = strokesData?.strokes;

  if (
    strokeTypesSpec == null ||
    strokePaths == null ||
    strokePaths.length === 0
  ) {
    return null;
  }

  const strokeTypes = parseHanziStrokeTypes(strokeTypesSpec);
  if (strokeTypes.length !== strokePaths.length) {
    return null;
  }

  const medianPaths = strokesData?.medians;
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
    <LibraryTitledBox title="Strokes">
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
    </LibraryTitledBox>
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
  const [animationStarted, setAnimationStarted] = useState(false);
  const [animationKey, setAnimationKey] = useState(0);

  const detail = getHanziStrokeTypeDetail(strokeType);
  const strokeNumber = index + 1;
  const canAnimate = medianPath != null && medianPath.trim().length > 0;

  function handlePress() {
    setAnimationStarted(true);
    setAnimationKey((prev) => prev + 1);
  }

  const content = (
    <>
      <Text className="font-sans text-xs font-medium text-muted-fg tabular-nums">
        {strokeNumber}
      </Text>

      <View
        className="
          size-14 items-center justify-center rounded-md bg-bg p-1 outline -outline-offset-1
          outline-fg/10
        "
      >
        <HanziGraphic
          key={animationKey}
          className="size-12 text-fg"
          bgSvgPaths={allStrokePaths}
          fgSvgPaths={[strokePath]}
          fgSvgPathsMedians={
            canAnimate && animationStarted ? [medianPath] : undefined
          }
          accessibilityLabel={`Stroke ${strokeNumber} of ${hanzi}: ${detail.chineseName} (${detail.pinyin})`}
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
    </>
  );

  if (!canAnimate) {
    return <View className="w-full items-center gap-1">{content}</View>;
  }

  return (
    <Pressable
      accessibilityLabel={`${animationStarted ? `Replay` : `Animate`} stroke ${strokeNumber} of ${hanzi}`}
      accessibilityRole="button"
      className="w-full items-center gap-1"
      onPress={handlePress}
    >
      {content}
    </Pressable>
  );
}
