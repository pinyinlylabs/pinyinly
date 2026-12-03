import type { CSSProperties, PointerEvent, ReactNode } from "react";
import { Fragment, useId, useRef, useState } from "react";
import { cn } from "tailwind-variants";
import {
  extractReferenceStrokeSegment,
  extractWritingStrokeSegment,
  maxWritingPointCount,
  maxWritingStrokeCount,
} from "@/util/shapeContextGrader";
import type {
  WritingIssue,
  WritingStrokePoint,
} from "@/util/shapeContextGrader";
import { ButtonGroup } from "@/client/ui/ButtonGroup";
import { hanziStrokeAnimationTiming } from "@/client/ui/HanziStrokeAnimation";
import { usePreventPressFocusRef } from "@/client/ui/hooks/usePreventPressFocusRef";
import { View } from "@/client/ui/View";
import ms from "ms";

type AnimatedGuidedPathStyle = CSSProperties & {
  "--hanzi-stroke-delay": string;
  "--hanzi-stroke-cycle-duration": string;
  "--hanzi-stroke-start": string;
  "--hanzi-stroke-end": string;
  "--hanzi-reference-fade-end": string;
  "--hanzi-reference-fade-start": string;
};

const referenceAnimationResetDuration = ms(`1s`);

function pathFromPoints(points: readonly WritingStrokePoint[]): string {
  return points
    .map((point, index) =>
      index === 0 ? `M ${point.x} ${point.y}` : `L ${point.x} ${point.y}`,
    )
    .join(` `);
}

function getPathStartPoint(path: string): WritingStrokePoint | null {
  const match =
    /^[Mm]\s*([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s*[, ]\s*([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)/u.exec(
      path,
    );
  if (match == null) {
    return null;
  }

  const x = Number(match[1]);
  const y = Number(match[2]);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function GuidedWritingPaths({
  guidedPaths,
  animateReferencePaths,
  guidedPathIndex,
  getAnimatedGuidedPathStyle,
}: {
  guidedPaths: readonly string[];
  animateReferencePaths: boolean;
  guidedPathIndex: number | undefined;
  getAnimatedGuidedPathStyle: (
    index: number,
    strokeCount: number,
  ) => AnimatedGuidedPathStyle;
}) {
  return (
    <>
      <g pointerEvents="none">
        {guidedPaths.map((path, index) => (
          <Fragment key={index}>
            <path
              d={path}
              fill="none"
              stroke="currentColor"
              strokeWidth="48"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-bg"
            />
            <path
              d={path}
              fill="none"
              stroke="currentColor"
              strokeWidth="48"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="
                text-fg/5

                dark:text-fg/10
              "
            />
          </Fragment>
        ))}
      </g>
      {animateReferencePaths &&
      guidedPathIndex == null &&
      guidedPaths.length > 0 ? (
        <g
          className="
            hanzi-animated-reference-cycle opacity-6

            dark:opacity-20
          "
          pointerEvents="none"
          style={getAnimatedGuidedPathStyle(0, guidedPaths.length)}
        >
          {guidedPaths.map((path, index) => (
            <path
              key={`guided-animated:${index}`}
              d={path}
              fill="none"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1}
              stroke="currentColor"
              strokeWidth="48"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="hanzi-animated-reference-stroke"
              style={getAnimatedGuidedPathStyle(index, guidedPaths.length)}
            />
          ))}
        </g>
      ) : null}
    </>
  );
}

function GuidedWritingProgress({
  guidedPaths,
  guidedPathIndex,
  arrowMarkerId,
}: {
  guidedPaths: readonly string[] | undefined;
  guidedPathIndex: number | undefined;
  arrowMarkerId: string;
}) {
  if (guidedPaths == null || guidedPathIndex == null) {
    return null;
  }

  const currentGuidedPath =
    guidedPathIndex >= guidedPaths.length ? null : guidedPaths[guidedPathIndex];
  const currentGuidedPathStart =
    currentGuidedPath == null ? null : getPathStartPoint(currentGuidedPath);

  return (
    <>
      <defs>
        <marker
          id={arrowMarkerId}
          markerWidth="18"
          markerHeight="18"
          refX="9"
          refY="9"
          orient="auto"
          markerUnits="userSpaceOnUse"
          viewBox="0 0 18 18"
        >
          <path d="M 2 2 L 16 9 L 2 16 Z" fill="#19aaf5" />
        </marker>
      </defs>
      {guidedPaths.slice(0, guidedPathIndex).map((path, index) => (
        <path
          key={`complete:${index}`}
          d={path}
          fill="none"
          stroke="#19aaf5"
          strokeWidth="32"
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      ))}
      {currentGuidedPath == null ? null : (
        <>
          <path
            d={currentGuidedPath}
            fill="none"
            stroke="#19aaf5"
            strokeWidth="16"
            strokeDasharray="24 20"
            strokeLinecap="round"
            markerEnd={`url(#${arrowMarkerId})`}
            pointerEvents="none"
          />
          {currentGuidedPathStart == null ? null : (
            <g pointerEvents="none">
              <circle
                cx={currentGuidedPathStart.x}
                cy={currentGuidedPathStart.y}
                r="48"
                fill="#19aaf5"
              />
              <path
                d={`M ${currentGuidedPathStart.x - 18} ${currentGuidedPathStart.y} H ${currentGuidedPathStart.x + 17} M ${currentGuidedPathStart.x + 1} ${currentGuidedPathStart.y - 17} L ${currentGuidedPathStart.x + 19} ${currentGuidedPathStart.y} L ${currentGuidedPathStart.x + 1} ${currentGuidedPathStart.y + 17}`}
                fill="none"
                stroke="white"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )}
        </>
      )}
    </>
  );
}

function renderStrokeSegmentHighlight({
  key,
  highlightAttribute,
  points,
  stroke,
  strokeDasharray,
  opacity,
}: {
  key: string;
  highlightAttribute?: string;
  points: readonly WritingStrokePoint[];
  stroke: string;
  strokeDasharray?: string;
  opacity?: number;
}): ReactNode {
  if (points.length === 1) {
    return (
      <circle
        key={key}
        data-writing-issue-highlight={highlightAttribute}
        cx={points[0]?.x}
        cy={points[0]?.y}
        r="24"
        fill={stroke}
        stroke="white"
        strokeWidth="8"
        opacity={opacity}
        pointerEvents="none"
      />
    );
  }
  if (points.length > 1) {
    return (
      <path
        key={key}
        data-writing-issue-highlight={highlightAttribute}
        d={pathFromPoints(points)}
        fill="none"
        stroke={stroke}
        strokeWidth="32"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={strokeDasharray}
        opacity={opacity}
        pointerEvents="none"
      />
    );
  }
  return null;
}

function WritingResult({
  drawnStrokes,
  guidedPaths,
  issues,
  showWritingIssues,
  ratingResult,
}: {
  drawnStrokes: readonly (readonly WritingStrokePoint[])[];
  guidedPaths: readonly string[] | undefined;
  issues: readonly WritingIssue[];
  showWritingIssues: boolean;
  ratingResult: `correct` | `incorrect` | null | undefined;
}) {
  return (
    <>
      {drawnStrokes.map((stroke, index) => (
        <path
          key={`stroke:${index}`}
          d={pathFromPoints(stroke)}
          fill="none"
          stroke={
            ratingResult === `incorrect`
              ? showWritingIssues
                ? `#334155`
                : `#ef4444`
              : `#19aaf5`
          }
          strokeWidth="32"
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      ))}
      {issues.flatMap((issue, issueIndex) => {
        const handwritingSegment =
          issue.handwriting == null
            ? null
            : extractWritingStrokeSegment(
                drawnStrokes[issue.handwriting.strokeIndex] ?? [],
                issue.handwriting.start,
                issue.handwriting.end,
              );
        const referencePath =
          issue.reference == null
            ? undefined
            : guidedPaths?.[issue.reference.strokeIndex];
        const referenceSegment =
          issue.reference == null || referencePath == null
            ? null
            : extractReferenceStrokeSegment(
                referencePath,
                issue.reference.start,
                issue.reference.end,
              );

        const output: ReactNode[] = [];
        switch (issue.kind) {
          case `extra-stroke`:
            if (handwritingSegment != null) {
              const node = renderStrokeSegmentHighlight({
                key: `issue-extra:${issueIndex}`,
                highlightAttribute: `extra-stroke`,
                points: handwritingSegment,
                stroke: `#ef4444`,
              });
              if (node != null) {
                output.push(node);
              }
            }
            break;
          case `missing-stroke`:
            if (referenceSegment != null) {
              const node = renderStrokeSegmentHighlight({
                key: `issue-missing:${issueIndex}`,
                highlightAttribute: `missing-stroke`,
                points: referenceSegment,
                stroke: `#ef4444`,
              });
              if (node != null) {
                output.push(node);
              }
            }
            break;
          case `missing-hook`:
            if (handwritingSegment != null) {
              const node = renderStrokeSegmentHighlight({
                key: `issue-missing-hook-handwriting:${issueIndex}`,
                points: handwritingSegment,
                stroke: `#f59e0b`,
              });
              if (node != null) {
                output.push(node);
              }
            }
            if (referenceSegment != null) {
              const node = renderStrokeSegmentHighlight({
                key: `issue-missing-hook:${issueIndex}`,
                highlightAttribute: `missing-hook`,
                points: referenceSegment,
                stroke: `#ef4444`,
                strokeDasharray: `16 14`,
              });
              if (node != null) {
                output.push(node);
              }
            }
            break;
          case `wrong-hook-direction`:
            if (referenceSegment != null) {
              const node = renderStrokeSegmentHighlight({
                key: `issue-wrong-hook-reference:${issueIndex}`,
                points: referenceSegment,
                stroke: `#22c55e`,
                strokeDasharray: `16 14`,
              });
              if (node != null) {
                output.push(node);
              }
            }
            if (handwritingSegment != null) {
              const node = renderStrokeSegmentHighlight({
                key: `issue-wrong-hook:${issueIndex}`,
                highlightAttribute: `wrong-hook-direction`,
                points: handwritingSegment,
                stroke: `#ef4444`,
              });
              if (node != null) {
                output.push(node);
              }
            }
            break;
          case `misplaced-stroke`:
            if (referenceSegment != null) {
              const node = renderStrokeSegmentHighlight({
                key: `issue-misplaced-reference:${issueIndex}`,
                points: referenceSegment,
                stroke: `#ef4444`,
                strokeDasharray: `16 14`,
                opacity: 0.55,
              });
              if (node != null) {
                output.push(node);
              }
            }
            if (handwritingSegment != null) {
              const node = renderStrokeSegmentHighlight({
                key: `issue-misplaced:${issueIndex}`,
                highlightAttribute: `misplaced-stroke`,
                points: handwritingSegment,
                stroke: `#ef4444`,
              });
              if (node != null) {
                output.push(node);
              }
            }
            break;
          case `reversed-stroke`:
          case `wrong-stroke-order`:
            break;
        }
        return output;
      })}
    </>
  );
}

function FreeformWritingStroke({ activePath }: { activePath: string }) {
  if (activePath.length === 0) {
    return null;
  }
  return (
    <path
      d={activePath}
      fill="none"
      stroke="#19aaf5"
      strokeWidth="32"
      strokeLinecap="round"
      strokeLinejoin="round"
      pointerEvents="none"
    />
  );
}

export function HanziWritingCanvas({
  className = `aspect-square w-full`,
  disabled = false,
  hideGrid = false,
  guidedPaths,
  animateReferencePaths = false,
  guidedPathIndex,
  drawnStrokes = [],
  issues = [],
  showWritingIssues = false,
  ratingResult,
  onStrokeStart,
  onStrokesChange,
  onStrokeEnd,
}: {
  className?: string;
  disabled?: boolean;
  hideGrid?: boolean;
  guidedPaths?: readonly string[];
  animateReferencePaths?: boolean;
  guidedPathIndex?: number;
  drawnStrokes?: readonly (readonly WritingStrokePoint[])[];
  issues?: readonly WritingIssue[];
  showWritingIssues?: boolean;
  ratingResult?: `correct` | `incorrect` | null;
  onStrokeStart?: () => void;
  onStrokesChange: (strokes: WritingStrokePoint[][]) => void;
  onStrokeEnd?: () => void;
}) {
  const [activePath, setActivePath] = useState(``);
  const pointsRef = useRef<WritingStrokePoint[]>([]);
  const isDrawingRef = useRef(false);
  const preventTouchDefaultRef = usePreventPressFocusRef<SVGSVGElement>();
  const arrowMarkerId = `${useId()}-arrow`;
  const drawnPointCount = drawnStrokes.reduce(
    (total, stroke) => total + stroke.length,
    0,
  );
  const canUndo =
    !disabled &&
    guidedPathIndex == null &&
    (drawnStrokes.length > 0 || activePath.length > 0);

  function getPoint(event: PointerEvent<SVGSVGElement>): WritingStrokePoint {
    const rect = event.currentTarget.getBoundingClientRect();
    // Match the SVG's default centered, uniformly scaled viewBox.
    const size = Math.min(rect.width, rect.height);
    return {
      x: ((event.clientX - rect.left - (rect.width - size) / 2) / size) * 1024,
      y: ((event.clientY - rect.top - (rect.height - size) / 2) / size) * 1024,
    };
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    if (
      disabled ||
      drawnStrokes.length >= maxWritingStrokeCount ||
      drawnPointCount >= maxWritingPointCount
    ) {
      return;
    }

    isDrawingRef.current = true;
    onStrokeStart?.();
    pointsRef.current = [getPoint(event)];
    setActivePath(pathFromPoints(pointsRef.current));
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    if (
      !isDrawingRef.current ||
      drawnPointCount + pointsRef.current.length >= maxWritingPointCount
    ) {
      return;
    }

    const point = getPoint(event);
    const previousPoint = pointsRef.current.at(-1);
    if (
      previousPoint != null &&
      Math.hypot(point.x - previousPoint.x, point.y - previousPoint.y) < 2
    ) {
      return;
    }

    pointsRef.current.push(point);
    setActivePath((path) => `${path} L ${point.x} ${point.y}`);
  }

  function onPointerUp() {
    if (!isDrawingRef.current) {
      return;
    }

    isDrawingRef.current = false;
    if (pointsRef.current.length > 1) {
      onStrokesChange([
        ...drawnStrokes.map((stroke) => [...stroke]),
        [...pointsRef.current],
      ]);
    }
    onStrokeEnd?.();
    pointsRef.current = [];
    setActivePath(``);
  }

  function onPointerCancel() {
    isDrawingRef.current = false;
    onStrokeEnd?.();
    pointsRef.current = [];
    setActivePath(``);
  }

  function getAnimatedGuidedPathStyle(
    index: number,
    strokeCount: number,
  ): AnimatedGuidedPathStyle {
    const cycleDuration =
      strokeCount * hanziStrokeAnimationTiming.strokeAnimationDuration +
      (strokeCount - 1) * hanziStrokeAnimationTiming.delayBetweenStrokes +
      referenceAnimationResetDuration;
    const strokeStart =
      index *
      (hanziStrokeAnimationTiming.strokeAnimationDuration +
        hanziStrokeAnimationTiming.delayBetweenStrokes);
    return {
      "--hanzi-stroke-delay": `${hanziStrokeAnimationTiming.delayBeforeStart}ms`,
      "--hanzi-stroke-cycle-duration": `${cycleDuration}ms`,
      "--hanzi-stroke-start": `${(strokeStart / cycleDuration) * 100}%`,
      "--hanzi-stroke-end": `${((strokeStart + hanziStrokeAnimationTiming.strokeAnimationDuration) / cycleDuration) * 100}%`,
      "--hanzi-reference-fade-end": `${((strokeStart + 100) / cycleDuration) * 100}%`,
      "--hanzi-reference-fade-start": `${((cycleDuration - referenceAnimationResetDuration) / cycleDuration) * 100}%`,
    };
  }

  function undoLastStroke() {
    if (canUndo) {
      if (activePath.length > 0) {
        isDrawingRef.current = false;
        pointsRef.current = [];
        setActivePath(``);
        onStrokeEnd?.();
        return;
      }

      const remainingStrokes = drawnStrokes.slice(0, -1);
      onStrokesChange(remainingStrokes.map((stroke) => [...stroke]));
    }
  }

  return (
    <View
      className={cn(`relative overflow-hidden rounded-xl bg-bg`, className)}
    >
      <svg
        ref={preventTouchDefaultRef}
        viewBox="0 0 1024 1024"
        className="size-full touch-none text-fg select-none [-webkit-touch-callout:none]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        {hideGrid ? null : (
          <path
            d="M 512 512 V 24 M 512 512 V 1000 M 512 512 H 24 M 512 512 H 1000"
            stroke="currentColor"
            strokeWidth="4"
            strokeDasharray="12 12"
            fill="none"
            className="opacity-30"
            pointerEvents="none"
          />
        )}
        {guidedPaths == null ? null : (
          <GuidedWritingPaths
            guidedPaths={guidedPaths}
            animateReferencePaths={animateReferencePaths}
            guidedPathIndex={guidedPathIndex}
            getAnimatedGuidedPathStyle={getAnimatedGuidedPathStyle}
          />
        )}
        <GuidedWritingProgress
          guidedPaths={guidedPaths}
          guidedPathIndex={guidedPathIndex}
          arrowMarkerId={arrowMarkerId}
        />
        <WritingResult
          drawnStrokes={drawnStrokes}
          guidedPaths={guidedPaths}
          issues={issues}
          showWritingIssues={showWritingIssues}
          ratingResult={ratingResult}
        />
        <FreeformWritingStroke activePath={activePath} />
        <rect
          x="0"
          y="0"
          width="1024"
          height="1024"
          fill="transparent"
          pointerEvents={disabled ? `none` : `all`}
        />
      </svg>
      {canUndo ? (
        <View
          data-testid="undo-button-container"
          className={`
            absolute top-3 right-3 opacity-100 transition-opacity delay-300 duration-200

            motion-reduce:transition-none motion-reduce:delay-0

            starting:pointer-events-none starting:opacity-0
          `}
        >
          <ButtonGroup>
            <ButtonGroup.Button
              variant="bareDim"
              iconStart="undo"
              onPress={undoLastStroke}
            >
              Undo
            </ButtonGroup.Button>
          </ButtonGroup>
        </View>
      ) : null}
    </View>
  );
}
