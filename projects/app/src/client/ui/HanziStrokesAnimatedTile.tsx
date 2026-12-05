import { hanziSvgPathsQuery, skipQuery } from "@/client/query";
import type { HanziSvgData } from "@/client/query";
import type {
  HanziCharacter,
  HanziStrokeColor,
  StrokeSpecString,
} from "@/data/model";
import { useQuery } from "@tanstack/react-query";
import type { LayoutChangeEvent } from "react-native";
import {
  strokeSpecFilter,
  strokeSpecVariantMask,
  parseStrokeSpec,
} from "@/util/strokeSpec";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { cn } from "tailwind-variants";
import { CharacterBreakdownTileFrame } from "./CharacterBreakdownTileGrid";
import { HanziLink } from "./HanziLink";
import { HanziGraphic } from "./HanziGraphic";
import { Icon } from "./Icon";

function strokeIndicesFromSpec(strokeSpec: StrokeSpecString): number[] {
  return parseStrokeSpec(strokeSpec).flatMap((item) =>
    item.flatMap((atom) =>
      atom.kind === `range`
        ? Array.from(
            { length: atom.end - atom.start + 1 },
            (_, index) => atom.start + index,
          )
        : [atom.stroke],
    ),
  );
}

export function HanziStrokesAnimatedTile({
  hanzi,
  componentHanzi = null,
  componentStrokeSpec,
  componentVariantStrokeSpec,
  componentColor,
  label = null,
  labelNumberOfLines,
  fillWidth = false,
  variant = `default`,
  onVisualLayout,
  bold = true,
  autoPlay = false,
  hideFgWhenIdle = false,
}: {
  hanzi: HanziCharacter | null;
  componentHanzi?: HanziCharacter | null;
  componentStrokeSpec?: StrokeSpecString | null;
  componentVariantStrokeSpec?: StrokeSpecString | null;
  componentColor?: HanziStrokeColor | null;
  label?: string | null;
  labelNumberOfLines?: number;
  fillWidth?: boolean;
  variant?: `default` | `compact`;
  onVisualLayout?: (event: LayoutChangeEvent) => void;
  bold?: boolean;
  autoPlay?: boolean;
  hideFgWhenIdle?: boolean;
}) {
  const { data: strokesData, isLoading } = useQuery(
    hanzi == null
      ? skipQuery<HanziSvgData | null>()
      : hanziSvgPathsQuery(hanzi),
  );

  const strokePaths = strokesData?.strokes ?? [];
  const fgSvgPaths =
    componentStrokeSpec === undefined
      ? strokePaths
      : componentStrokeSpec == null || strokesData == null
        ? []
        : strokeSpecFilter(
            strokePaths,
            strokesData.segments ?? null,
            componentStrokeSpec,
          );
  const fgSvgPathsIsVariant =
    componentStrokeSpec == null
      ? undefined
      : strokeSpecVariantMask(componentStrokeSpec, componentVariantStrokeSpec);
  const selectedStrokeIndices =
    componentStrokeSpec === undefined
      ? strokePaths.map((_, index) => index)
      : componentStrokeSpec == null
        ? []
        : strokeIndicesFromSpec(componentStrokeSpec);
  const selectedMedianPaths = selectedStrokeIndices.map(
    (index) => strokesData?.medians?.[index],
  );
  const validMedianPaths = selectedMedianPaths.filter(
    (median): median is string => median != null && median.trim().length > 0,
  );
  const hasValidMedianData =
    strokesData?.medians != null &&
    strokesData.medians.length === strokePaths.length &&
    strokesData.medians.every((median) => median.trim().length > 0);
  const canAnimate =
    fgSvgPaths.length > 0 &&
    hasValidMedianData &&
    validMedianPaths.length === fgSvgPaths.length &&
    validMedianPaths.length === selectedMedianPaths.length;

  const isCompact = variant === `compact`;
  const normalizedLabel = label?.trim() ?? ``;
  const hasNameLabel = normalizedLabel.length > 0;
  const colorClass = colorTextClass[componentColor ?? `fg`];
  const isComponentTile = componentStrokeSpec !== undefined;
  const strokeOrderHanzi = hanzi ?? `character`;

  const graphicSizeClass = isCompact
    ? `size-full`
    : isComponentTile
      ? `size-12`
      : `size-14`;

  const graphic = (
    <HanziGraphic
      className={`
        shrink-0

        ${graphicSizeClass}
        ${colorClass}
      `}
      fgSvgPaths={fgSvgPaths}
      fgSvgPathsIsVariant={fgSvgPathsIsVariant}
      hideFgWhenIdle={hideFgWhenIdle}
      bgSvgPaths={strokePaths}
      fgSvgPathsMedians={canAnimate ? validMedianPaths : undefined}
      autoPlay={autoPlay}
      bold={bold}
      accessibilityLabel={
        canAnimate ? `${strokeOrderHanzi} stroke order` : undefined
      }
      animateAccessibilityLabel={`Animate stroke order for ${strokeOrderHanzi}`}
      replayAccessibilityLabel={`Replay stroke order for ${strokeOrderHanzi}`}
    />
  );

  if (!isComponentTile) {
    return canAnimate ? graphic : null;
  }

  const tileVisual = isLoading ? null : fgSvgPaths.length > 0 ? (
    graphic
  ) : componentHanzi == null ? (
    <View accessibilityLabel="Character graphic unavailable" role="img">
      <Icon icon="circle-warning" tintColorClassName="accent-muted-fg" />
    </View>
  ) : (
    <Text className="pyly-body text-center text-lg">{componentHanzi}</Text>
  );

  return (
    <View
      className={cn(
        fillWidth ? `w-full items-center` : `items-start`,
        isCompact ? `gap-1.5` : `gap-2`,
      )}
    >
      {isCompact ? (
        <CharacterBreakdownTileFrame onLayout={onVisualLayout}>
          {tileVisual}
        </CharacterBreakdownTileFrame>
      ) : (
        <View
          className="size-12 items-center justify-center"
          onLayout={onVisualLayout}
        >
          {tileVisual}
        </View>
      )}

      <Text
        className={
          isCompact
            ? `w-full text-center font-sans text-xs/tight text-muted-fg`
            : `pyly-body w-full text-center`
        }
        ellipsizeMode={labelNumberOfLines == null ? undefined : `tail`}
        numberOfLines={labelNumberOfLines}
      >
        {componentHanzi == null ? (
          label
        ) : (
          <HanziLink
            hanzi={componentHanzi}
            className={isCompact ? `pyly-ref-subtle` : undefined}
          >
            {hasNameLabel ? normalizedLabel : componentHanzi}
          </HanziLink>
        )}
      </Text>
    </View>
  );
}

const colorTextClass = {
  fg: `text-fg`,
  blue: `text-blue`,
  yellow: `text-yellow`,
  amber: `text-amber`,
  cyanold: `text-cyanold`,
} as const;
