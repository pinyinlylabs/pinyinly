import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import type { HanziCharacter, HanziStrokeType } from "@/data/model";
import { getHanziStrokeTypeDetail } from "@/util/strokeType";
import {
  CharacterBreakdownTileCell,
  CharacterBreakdownTileFrame,
  CharacterBreakdownTileGrid,
} from "./CharacterBreakdownTileGrid";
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
  return (
    <View className="p-3">
      <CharacterBreakdownTileGrid>
        {strokeTypes.map((strokeType, index) => {
          const strokePath = strokePaths[index];
          if (strokePath == null) {
            return null;
          }

          return (
            <CharacterBreakdownTileCell key={`${hanzi}-${index}`}>
              <LibraryHanziCharacterStrokeTile
                hanzi={hanzi}
                index={index}
                strokeType={strokeType}
                strokePath={strokePath}
                medianPath={medianPaths?.[index]}
                allStrokePaths={strokePaths}
              />
            </CharacterBreakdownTileCell>
          );
        })}
      </CharacterBreakdownTileGrid>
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
    <View className="w-full items-center gap-1.5">
      <CharacterBreakdownTileFrame>
        <HanziGraphic
          className="size-full text-fg"
          bgSvgPaths={allStrokePaths}
          fgSvgPaths={[strokePath]}
          fgSvgPathsMedians={canAnimate ? [medianPath] : undefined}
          autoPlay={false}
          accessibilityLabel={`Stroke ${strokeNumber} of ${hanzi}: ${detail.chineseName} (${detail.pinyin})`}
          animateAccessibilityLabel={`Animate stroke ${strokeNumber} of ${hanzi}`}
          replayAccessibilityLabel={`Replay stroke ${strokeNumber} of ${hanzi}`}
        />
      </CharacterBreakdownTileFrame>

      <Text
        className="w-full text-center font-sans text-sm/tight text-muted-fg"
        accessibilityLabel={`${detail.chineseName} (${detail.pinyin})`}
      >
        {detail.unicode}
      </Text>
    </View>
  );
}
