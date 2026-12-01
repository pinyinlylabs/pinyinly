import { hanziSvgPathsQuery, skipQuery } from "@/client/query";
import type { HanziSvgData } from "@/client/query";
import type {
  HanziCharacter as HanziCharacterType,
  HanziStrokeColor,
  StrokeSpecString,
} from "@/data/model";
import { useQuery } from "@tanstack/react-query";
import { strokeSpecFilter, strokeSpecVariantMask } from "@/util/strokeSpec";
import type { LayoutChangeEvent } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { HanziLink } from "./HanziLink";
import { HanziGraphic } from "./HanziGraphic";
import { Icon } from "./Icon";

export function HanziStrokesTile({
  componentHanzi,
  componentStrokeSpec,
  componentVariantStrokeSpec,
  componentColor,
  hanzi,
  label,
  labelNumberOfLines,
  fillWidth = false,
  onVisualLayout,
  bold = true,
}: {
  componentColor?: HanziStrokeColor | null;
  componentHanzi: HanziCharacterType | null;
  componentStrokeSpec: StrokeSpecString | null | undefined;
  componentVariantStrokeSpec?: StrokeSpecString | null;
  hanzi: HanziCharacterType | null;
  label: string | null;
  labelNumberOfLines?: number;
  fillWidth?: boolean;
  onVisualLayout?: (event: LayoutChangeEvent) => void;
  bold?: boolean;
}) {
  const { data: strokesData, isLoading } = useQuery(
    hanzi == null
      ? skipQuery<HanziSvgData | null>()
      : hanziSvgPathsQuery(hanzi),
  );

  const segmentPathsByAtom = strokesData?.segments ?? null;
  const strokePaths = strokesData?.strokes ?? [];

  const fgSvgPaths =
    componentStrokeSpec == null || strokesData == null
      ? []
      : strokeSpecFilter(
          strokePaths,
          segmentPathsByAtom ?? null,
          componentStrokeSpec,
        );
  const fgSvgPathsIsVariant =
    componentStrokeSpec == null
      ? undefined
      : strokeSpecVariantMask(componentStrokeSpec, componentVariantStrokeSpec);

  const normalizedLabel = label?.trim() ?? ``;
  const hasNameLabel = normalizedLabel.length > 0;
  const colorClass = colorTextClass[componentColor ?? `fg`];

  return (
    <View
      className={fillWidth ? `w-full items-center gap-2` : `items-start gap-2`}
    >
      <View
        className="size-12 items-center justify-center"
        onLayout={onVisualLayout}
      >
        {isLoading ? null : fgSvgPaths.length > 0 ? (
          <HanziGraphic
            className={`
              size-12

              ${colorClass}
            `}
            fgSvgPaths={fgSvgPaths}
            fgSvgPathsIsVariant={fgSvgPathsIsVariant}
            bgSvgPaths={strokePaths}
            bold={bold}
          />
        ) : componentHanzi == null ? (
          <View accessibilityLabel="Character graphic unavailable" role="img">
            <Icon icon="circle-warning" tintColorClassName="accent-muted-fg" />
          </View>
        ) : (
          <Text className="pyly-body text-center text-lg">
            {componentHanzi}
          </Text>
        )}
      </View>

      <Text
        className="pyly-body w-full text-center"
        ellipsizeMode={labelNumberOfLines == null ? undefined : `tail`}
        numberOfLines={labelNumberOfLines}
      >
        {componentHanzi == null ? (
          label
        ) : (
          <HanziLink hanzi={componentHanzi}>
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
