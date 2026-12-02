import { useId, useState } from "react";
import type { ComponentProps, ComponentType, CSSProperties } from "react";
import { Platform, Pressable } from "react-native";
import { cn } from "tailwind-variants";
// oxlint-disable-next-line no-restricted-imports
import { Defs, G, Mask, Path, Svg } from "react-native-svg";
import { hanziStrokeAnimationTiming } from "./HanziStrokeAnimation";
import { SvgPath } from "./SvgPath";

const animatedBrushWidth = 180;

type AnimatedPathStyle = CSSProperties & {
  "--hanzi-stroke-duration": string;
  "--hanzi-stroke-delay": string;
  "--hanzi-brush-growth-duration": string;
  "--hanzi-brush-growth-width": string;
};

type AnimatedPathProps = ComponentProps<typeof Path> & {
  className?: string;
  pathLength?: number;
  style?: AnimatedPathStyle;
};

// react-native-svg supports these SVG/DOM props on web, but omits them from its shared Path type.
const AnimatedPath = Path as ComponentType<AnimatedPathProps>;

type AnimatedGroupStyle = CSSProperties & {
  "--hanzi-graphic-dim-delay": string;
};

type AnimatedGroupProps = ComponentProps<typeof G> & {
  className?: string;
  style?: AnimatedGroupStyle;
};

// react-native-svg's shared G props omit the custom CSS property used by the web animation.
const AnimatedGroup = G as ComponentType<AnimatedGroupProps>;

export function HanziGraphic(props: {
  /** SVG paths for the character's background strokes. */
  bgSvgPaths?: string[];
  /** SVG paths for the foreground strokes. */
  fgSvgPaths?: string[];
  /** Centerline paths corresponding by index to `fgSvgPaths`, used to animate them. */
  fgSvgPathsMedians?: string[];
  /** Boolean mask aligned with `fgSvgPaths` marking strokes that differ from a standalone component. */
  fgSvgPathsIsVariant?: readonly boolean[];
  /** When true, render foreground paths statically instead of animating them. */
  disableAnimation?: boolean;
  /** Whether to play the stroke animation on mount when `fgSvgPathsMedians` is provided. Defaults to true. */
  autoPlay?: boolean;
  /** When true, disable wrapping animated graphics in a tap-to-replay button. Defaults to false. */
  disableTapToReplay?: boolean;
  /** When true, keep the foreground hidden until its animation starts. */
  hideFgWhenIdle?: boolean;
  /** Whether to render strokes with the bold outline width. Defaults to true. */
  bold?: boolean;
  /** Accessible name for the SVG image. */
  accessibilityLabel?: string;
  /** Accessible label for the tap-to-replay button before animation starts. */
  animateAccessibilityLabel?: string;
  /** Accessible label for the tap-to-replay button after animation has started. */
  replayAccessibilityLabel?: string;
  /** Additional classes applied to the SVG element. */
  className?: string;
}) {
  const id = useId().replaceAll(`:`, ``);
  const autoPlay = props.autoPlay ?? true;
  const [animationStarted, setAnimationStarted] = useState(autoPlay);
  const [animationKey, setAnimationKey] = useState(0);

  const fgSvgPaths = props.fgSvgPaths ?? [];
  const fgSvgPathsMedians = props.fgSvgPathsMedians;
  const disableAnimation = props.disableAnimation ?? false;
  const disableTapToReplay = props.disableTapToReplay ?? false;
  const activeMedians =
    animationStarted &&
    !disableAnimation &&
    fgSvgPathsMedians != null &&
    fgSvgPathsMedians.length > 0
      ? fgSvgPathsMedians
      : null;
  const canAnimate =
    fgSvgPathsMedians != null &&
    fgSvgPathsMedians.length > 0 &&
    !disableAnimation;
  const isTapToReplayEnabled = canAnimate && !disableTapToReplay;
  const rootClassName = props.className ?? `size-8 shrink-0`;
  const maskIds = fgSvgPaths.map(
    (_, index) => `${id}-${animationKey}-stroke-${index}`,
  );
  const strokeWidth = (props.bold ?? true) ? 20 : undefined;
  const animatedGraphicDimDelay =
    activeMedians == null
      ? null
      : hanziStrokeAnimationTiming.delayBeforeStart +
        (activeMedians.length - 1) *
          (hanziStrokeAnimationTiming.strokeAnimationDuration +
            hanziStrokeAnimationTiming.delayBetweenStrokes) +
        hanziStrokeAnimationTiming.strokeAnimationDuration;

  function handlePress() {
    setAnimationStarted(true);
    setAnimationKey((previous) => previous + 1);
  }

  const pressAccessibilityLabel = animationStarted
    ? (props.replayAccessibilityLabel ??
      (props.accessibilityLabel == null
        ? `Replay stroke animation`
        : `Replay ${props.accessibilityLabel}`))
    : (props.animateAccessibilityLabel ??
      (props.accessibilityLabel == null
        ? `Animate stroke animation`
        : `Animate ${props.accessibilityLabel}`));

  const svg = (
    <Svg
      key={animationKey}
      viewBox="0 0 1024 1024"
      width="256"
      height="256"
      className={isTapToReplayEnabled ? `size-full` : rootClassName}
      aria-hidden={props.accessibilityLabel == null ? true : undefined}
      accessible={
        Platform.OS === `web` ? undefined : props.accessibilityLabel != null
      }
      accessibilityRole={props.accessibilityLabel == null ? undefined : `image`}
      accessibilityLabel={props.accessibilityLabel}
    >
      <Defs>
        {activeMedians == null
          ? null
          : activeMedians.map((_, index) => {
              const stroke = fgSvgPaths[index];
              return stroke == null ? null : (
                <Mask
                  key={maskIds[index]}
                  id={maskIds[index]}
                  maskUnits="userSpaceOnUse"
                  maskContentUnits="userSpaceOnUse"
                  x="-1024"
                  y="-1024"
                  width="3072"
                  height="3072"
                >
                  <SvgPath
                    d={stroke}
                    fill="white"
                    stroke="white"
                    strokeWidth={strokeWidth}
                  />
                </Mask>
              );
            })}
      </Defs>
      <G transform="scale(1, -1) translate(0, -900)">
        {props.bgSvgPaths?.map((d, i) => (
          <SvgPath
            key={i}
            d={d}
            fillClassName="
              accent-fg-bg20

              dark:accent-fg-bg40
            "
            strokeClassName="
              accent-fg-bg20

              dark:accent-fg-bg40
            "
            strokeWidth={strokeWidth}
          />
        ))}
        {activeMedians == null ? null : (
          <AnimatedGroup
            className={
              props.hideFgWhenIdle ? `hanzi-animated-foreground` : undefined
            }
            style={
              animatedGraphicDimDelay == null
                ? undefined
                : {
                    "--hanzi-graphic-dim-delay": `${animatedGraphicDimDelay}ms`,
                  }
            }
          >
            {activeMedians.map((d, index) => {
              const maskId = maskIds[index];
              return maskId == null || fgSvgPaths[index] == null ? null : (
                <AnimatedPath
                  key={maskId}
                  d={d}
                  mask={`url(#${maskId})`}
                  fill="none"
                  pathLength={1}
                  strokeDasharray="1"
                  strokeDashoffset={1}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={animatedBrushWidth}
                  stroke={
                    props.fgSvgPathsIsVariant?.[index] === true
                      ? `var(--color-amber)`
                      : `var(--color-fg-loud)`
                  }
                  className="hanzi-animated-stroke"
                  style={{
                    "--hanzi-stroke-delay": `${hanziStrokeAnimationTiming.delayBeforeStart + index * (hanziStrokeAnimationTiming.strokeAnimationDuration + hanziStrokeAnimationTiming.delayBetweenStrokes)}ms`,
                    "--hanzi-stroke-duration": `${hanziStrokeAnimationTiming.strokeAnimationDuration}ms`,
                    "--hanzi-brush-growth-duration": `${hanziStrokeAnimationTiming.brushGrowthDuration}ms`,
                    "--hanzi-brush-growth-width": `${animatedBrushWidth}px`,
                  }}
                />
              );
            })}
          </AnimatedGroup>
        )}
        {props.hideFgWhenIdle || activeMedians != null
          ? null
          : props.fgSvgPaths?.map((d, i) => {
              const isVariant = props.fgSvgPathsIsVariant?.[i] === true;
              const strokeAccentClass = isVariant
                ? `accent-amber`
                : `accent-fg-loud`;
              return (
                <SvgPath
                  key={i}
                  d={d}
                  fillClassName={strokeAccentClass}
                  strokeClassName={strokeAccentClass}
                  strokeWidth={strokeWidth}
                />
              );
            })}
      </G>
    </Svg>
  );

  if (!isTapToReplayEnabled) {
    return svg;
  }

  return (
    <Pressable
      accessibilityLabel={pressAccessibilityLabel}
      accessibilityRole="button"
      className={cn(`shrink`, rootClassName)}
      onPress={handlePress}
    >
      {svg}
    </Pressable>
  );
}
