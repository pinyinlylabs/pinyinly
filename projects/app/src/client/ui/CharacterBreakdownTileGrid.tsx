import type { ReactNode } from "react";
import type { LayoutChangeEvent } from "react-native";
import { Platform } from "react-native";
// oxlint-disable-next-line no-restricted-imports
import { Svg } from "react-native-svg";
import { View } from "@/client/ui/View";
import { SvgPath } from "./SvgPath";

/**
 * Responsive tile grid shared by the character breakdown Components and Strokes
 * tabs. Uses explicit `w-full` plus container-driven fixed tracks on web so
 * WebKit never collapses `auto-fill` grids to a single column inside flex
 * columns.
 */
export function CharacterBreakdownTileGrid({
  children,
}: {
  children: ReactNode;
}) {
  if (Platform.OS === `web`) {
    return (
      <View className="@container w-full">
        <View
          className="
            grid w-full grid-cols-4 gap-x-2.5 gap-y-3.5

            @[400px]:grid-cols-5

            @[520px]:grid-cols-6
          "
        >
          {children}
        </View>
      </View>
    );
  }

  return (
    <View className="-mx-1.25 flex-row flex-wrap gap-y-3.5">{children}</View>
  );
}

/**
 * Grid cell wrapper paired with {@link CharacterBreakdownTileGrid}.
 */
export function CharacterBreakdownTileCell({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <View
      className={
        Platform.OS === `web`
          ? `min-w-0 items-center`
          : `w-1/4 items-center px-1.25`
      }
    >
      {children}
    </View>
  );
}

/**
 * Transparent square tile container with a subtle border and faint 米字格
 * alignment guides behind its character or stroke graphic.
 */
export function CharacterBreakdownTileFrame({
  children,
  onLayout,
}: {
  children: ReactNode;
  onLayout?: (event: LayoutChangeEvent) => void;
}) {
  return (
    <View
      className="
        relative aspect-square w-full items-center justify-center overflow-hidden rounded-lg border
        border-fg/12 p-1.5
      "
      onLayout={onLayout}
    >
      <Svg
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden
      >
        <SvgPath
          d="M 50 0 V 100 M 0 50 H 100"
          fill="none"
          strokeClassName="
            accent-fg/8

            dark:accent-fg/10
          "
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <SvgPath
          d="M 0 0 L 100 100 M 100 0 L 0 100"
          fill="none"
          strokeClassName="
            accent-fg/6

            dark:accent-fg/8
          "
          strokeWidth="1"
          strokeDasharray="3 3"
        />
      </Svg>
      <View className="relative z-10 size-full items-center justify-center">
        {children}
      </View>
    </View>
  );
}
