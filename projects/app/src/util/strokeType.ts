import type { HanziStrokeType, HanziStrokeTypesSpec } from "@/data/model";
import { hanziStrokeTypeSchema } from "@/data/model";
import type { WritingStrokePoint } from "@/util/shapeContextGrader";
import { invariant, nonNullable } from "@pinyinly/lib/invariant";
import SVGPathCommander from "svg-path-commander";
import { z } from "zod";

/**
 * Basic stroke segment primitives that combine to form standard CJK strokes.
 */
export const strokeSegmentKindSchema = z.enum([
  `heng`,
  `shu`,
  `pie`,
  `na`,
  `dian`,
  `ti`,
  `zhe`,
  `wan`,
  `gou`,
  `xie`,
  `bian`,
  `quan`,
]);

export type StrokeSegmentKind = z.infer<typeof strokeSegmentKindSchema>;

/**
 * Metadata and segment breakdown for a standard CJK stroke type.
 */
export interface HanziStrokeTypeDetail {
  code: HanziStrokeType;
  unicode: string;
  unicodeName: string;
  chineseName: string;
  pinyin: string;
  segments: readonly StrokeSegmentKind[];
}

/**
 * Complete registry of all 38 Unicode CJK Strokes (U+31C0–U+31E5) mapped to
 * lowercase abbreviated segment codes and their segment breakdowns.
 */
export const hanziStrokeTypeDetails: Record<
  HanziStrokeType,
  HanziStrokeTypeDetail
> = {
  t: {
    code: `t`,
    unicode: `㇀`,
    unicodeName: `CJK STROKE T`,
    chineseName: `提`,
    pinyin: `tí`,
    segments: [`ti`],
  },
  wg: {
    code: `wg`,
    unicode: `㇁`,
    unicodeName: `CJK STROKE WG`,
    chineseName: `弯钩`,
    pinyin: `wān gōu`,
    segments: [`wan`, `gou`],
  },
  xg: {
    code: `xg`,
    unicode: `㇂`,
    unicodeName: `CJK STROKE XG`,
    chineseName: `斜钩`,
    pinyin: `xié gōu`,
    segments: [`xie`, `gou`],
  },
  bxg: {
    code: `bxg`,
    unicode: `㇃`,
    unicodeName: `CJK STROKE BXG`,
    chineseName: `卧钩`,
    pinyin: `wò gōu`,
    segments: [`bian`, `xie`, `gou`],
  },
  sw: {
    code: `sw`,
    unicode: `㇄`,
    unicodeName: `CJK STROKE SW`,
    chineseName: `竖弯`,
    pinyin: `shù wān`,
    segments: [`shu`, `wan`],
  },
  hzz: {
    code: `hzz`,
    unicode: `㇅`,
    unicodeName: `CJK STROKE HZZ`,
    chineseName: `横折折`,
    pinyin: `héng zhé zhé`,
    segments: [`heng`, `zhe`, `zhe`],
  },
  hzg: {
    code: `hzg`,
    unicode: `㇆`,
    unicodeName: `CJK STROKE HZG`,
    chineseName: `横折钩`,
    pinyin: `héng zhé gōu`,
    segments: [`heng`, `zhe`, `gou`],
  },
  hp: {
    code: `hp`,
    unicode: `㇇`,
    unicodeName: `CJK STROKE HP`,
    chineseName: `横撇`,
    pinyin: `héng piě`,
    segments: [`heng`, `pie`],
  },
  hzwg: {
    code: `hzwg`,
    unicode: `㇈`,
    unicodeName: `CJK STROKE HZWG`,
    chineseName: `横折弯钩`,
    pinyin: `héng zhé wān gōu`,
    segments: [`heng`, `zhe`, `wan`, `gou`],
  },
  szzg: {
    code: `szzg`,
    unicode: `㇉`,
    unicodeName: `CJK STROKE SZWG`,
    chineseName: `竖折折钩`,
    pinyin: `shù zhé zhé gōu`,
    segments: [`shu`, `zhe`, `zhe`, `gou`],
  },
  hzt: {
    code: `hzt`,
    unicode: `㇊`,
    unicodeName: `CJK STROKE HZT`,
    chineseName: `横折提`,
    pinyin: `héng zhé tí`,
    segments: [`heng`, `zhe`, `ti`],
  },
  hzzp: {
    code: `hzzp`,
    unicode: `㇋`,
    unicodeName: `CJK STROKE HZZP`,
    chineseName: `横折折撇`,
    pinyin: `héng zhé zhé piě`,
    segments: [`heng`, `zhe`, `zhe`, `pie`],
  },
  hpwg: {
    code: `hpwg`,
    unicode: `㇌`,
    unicodeName: `CJK STROKE HPWG`,
    chineseName: `横撇弯钩`,
    pinyin: `héng piě wān gōu`,
    segments: [`heng`, `pie`, `wan`, `gou`],
  },
  hzw: {
    code: `hzw`,
    unicode: `㇍`,
    unicodeName: `CJK STROKE HZW`,
    chineseName: `横折弯`,
    pinyin: `héng zhé wān`,
    segments: [`heng`, `zhe`, `wan`],
  },
  hzzz: {
    code: `hzzz`,
    unicode: `㇎`,
    unicodeName: `CJK STROKE HZZZ`,
    chineseName: `横折折折`,
    pinyin: `héng zhé zhé zhé`,
    segments: [`heng`, `zhe`, `zhe`, `zhe`],
  },
  n: {
    code: `n`,
    unicode: `㇏`,
    unicodeName: `CJK STROKE N`,
    chineseName: `捺`,
    pinyin: `nà`,
    segments: [`na`],
  },
  h: {
    code: `h`,
    unicode: `㇐`,
    unicodeName: `CJK STROKE H`,
    chineseName: `横`,
    pinyin: `héng`,
    segments: [`heng`],
  },
  s: {
    code: `s`,
    unicode: `㇑`,
    unicodeName: `CJK STROKE S`,
    chineseName: `竖`,
    pinyin: `shù`,
    segments: [`shu`],
  },
  p: {
    code: `p`,
    unicode: `㇒`,
    unicodeName: `CJK STROKE P`,
    chineseName: `撇`,
    pinyin: `piě`,
    segments: [`pie`],
  },
  sp: {
    code: `sp`,
    unicode: `㇓`,
    unicodeName: `CJK STROKE SP`,
    chineseName: `竖撇`,
    pinyin: `shù piě`,
    segments: [`shu`, `pie`],
  },
  d: {
    code: `d`,
    unicode: `㇔`,
    unicodeName: `CJK STROKE D`,
    chineseName: `点`,
    pinyin: `diǎn`,
    segments: [`dian`],
  },
  hz: {
    code: `hz`,
    unicode: `㇕`,
    unicodeName: `CJK STROKE HZ`,
    chineseName: `横折`,
    pinyin: `héng zhé`,
    segments: [`heng`, `zhe`],
  },
  hg: {
    code: `hg`,
    unicode: `㇖`,
    unicodeName: `CJK STROKE HG`,
    chineseName: `横钩`,
    pinyin: `héng gōu`,
    segments: [`heng`, `gou`],
  },
  sz: {
    code: `sz`,
    unicode: `㇗`,
    unicodeName: `CJK STROKE SZ`,
    chineseName: `竖折`,
    pinyin: `shù zhé`,
    segments: [`shu`, `zhe`],
  },
  swz: {
    code: `swz`,
    unicode: `㇘`,
    unicodeName: `CJK STROKE SWZ`,
    chineseName: `竖弯折`,
    pinyin: `shù wān zhé`,
    segments: [`shu`, `wan`, `zhe`],
  },
  st: {
    code: `st`,
    unicode: `㇙`,
    unicodeName: `CJK STROKE ST`,
    chineseName: `竖提`,
    pinyin: `shù tí`,
    segments: [`shu`, `ti`],
  },
  sg: {
    code: `sg`,
    unicode: `㇚`,
    unicodeName: `CJK STROKE SG`,
    chineseName: `竖钩`,
    pinyin: `shù gōu`,
    segments: [`shu`, `gou`],
  },
  pd: {
    code: `pd`,
    unicode: `㇛`,
    unicodeName: `CJK STROKE PD`,
    chineseName: `撇点`,
    pinyin: `piě diǎn`,
    segments: [`pie`, `dian`],
  },
  pz: {
    code: `pz`,
    unicode: `㇜`,
    unicodeName: `CJK STROKE PZ`,
    chineseName: `撇折`,
    pinyin: `piě zhé`,
    segments: [`pie`, `zhe`],
  },
  tn: {
    code: `tn`,
    unicode: `㇝`,
    unicodeName: `CJK STROKE TN`,
    chineseName: `提捺`,
    pinyin: `tí nà`,
    segments: [`ti`, `na`],
  },
  szz: {
    code: `szz`,
    unicode: `㇞`,
    unicodeName: `CJK STROKE SZZ`,
    chineseName: `竖折折`,
    pinyin: `shù zhé zhé`,
    segments: [`shu`, `zhe`, `zhe`],
  },
  swg: {
    code: `swg`,
    unicode: `㇟`,
    unicodeName: `CJK STROKE SWG`,
    chineseName: `竖弯钩`,
    pinyin: `shù wān gōu`,
    segments: [`shu`, `wan`, `gou`],
  },
  hxwg: {
    code: `hxwg`,
    unicode: `㇠`,
    unicodeName: `CJK STROKE HXWG`,
    chineseName: `横斜弯钩`,
    pinyin: `héng xié wān gōu`,
    segments: [`heng`, `xie`, `wan`, `gou`],
  },
  hzzzg: {
    code: `hzzzg`,
    unicode: `㇡`,
    unicodeName: `CJK STROKE HZZZG`,
    chineseName: `横折折折钩`,
    pinyin: `héng zhé zhé zhé gōu`,
    segments: [`heng`, `zhe`, `zhe`, `zhe`, `gou`],
  },
  pg: {
    code: `pg`,
    unicode: `㇢`,
    unicodeName: `CJK STROKE PG`,
    chineseName: `撇钩`,
    pinyin: `piě gōu`,
    segments: [`pie`, `gou`],
  },
  q: {
    code: `q`,
    unicode: `㇣`,
    unicodeName: `CJK STROKE Q`,
    chineseName: `圈`,
    pinyin: `quān`,
    segments: [`quan`],
  },
  hxg: {
    code: `hxg`,
    unicode: `㇤`,
    unicodeName: `CJK STROKE HXG`,
    chineseName: `横斜钩`,
    pinyin: `héng xié gōu`,
    segments: [`heng`, `xie`, `gou`],
  },
  szp: {
    code: `szp`,
    unicode: `㇥`,
    unicodeName: `CJK STROKE SZP`,
    chineseName: `竖折撇`,
    pinyin: `shù zhé piě`,
    segments: [`shu`, `zhe`, `pie`],
  },
};

/**
 * Look up the full stroke detail record for a {@link HanziStrokeType}.
 */
export function getHanziStrokeTypeDetail(
  code: HanziStrokeType,
): HanziStrokeTypeDetail {
  return hanziStrokeTypeDetails[code];
}

/**
 * Look up the ordered segment sequence for a {@link HanziStrokeType}.
 */
export function getHanziStrokeSegments(
  code: HanziStrokeType,
): readonly StrokeSegmentKind[] {
  return hanziStrokeTypeDetails[code].segments;
}

const simplePolylineRegex = /^[ML0-9.\-\s,]+$/iu;
const coordPairRegex = /(-?\d+(?:\.\d+)?)\s*,?\s*(-?\d+(?:\.\d+)?)/gu;

/**
 * Parse a median SVG path string into an ordered polyline of Arphic-space
 * points (`x` right, `y` up). Uses fast direct parsing for `M`/`L` polylines
 * and falls back to `SVGPathCommander` sampling when curves are present.
 */
export function parseMedianPolyline(medianPath: string): WritingStrokePoint[] {
  const trimmed = medianPath.trim();
  if (trimmed.length === 0) {
    return [];
  }

  if (simplePolylineRegex.test(trimmed)) {
    const points: WritingStrokePoint[] = [];
    for (const match of trimmed.matchAll(coordPairRegex)) {
      const x = Number(match[1]);
      const y = Number(match[2]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        continue;
      }
      const prev = points.at(-1);
      if (prev != null && prev.x === x && prev.y === y) {
        continue;
      }
      points.push({ x, y });
    }
    return points;
  }

  const parsedPath = new SVGPathCommander(trimmed);
  const totalLength = parsedPath.length;
  if (!(totalLength > 0) || !Number.isFinite(totalLength)) {
    return [];
  }
  const sampleCount = Math.max(8, Math.min(64, Math.ceil(totalLength / 20)));
  const points: WritingStrokePoint[] = [];
  for (let i = 0; i <= sampleCount; i += 1) {
    const pt = parsedPath.getPointAtLength((totalLength * i) / sampleCount);
    const prev = points.at(-1);
    if (prev != null && prev.x === pt.x && prev.y === pt.y) {
      continue;
    }
    points.push({ x: pt.x, y: pt.y });
  }
  return points;
}

interface PolylineMetrics {
  start: WritingStrokePoint;
  end: WritingStrokePoint;
  dx: number;
  dy: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
  maxXIndex: number;
  totalLength: number;
}

function segmentLength(a: WritingStrokePoint, b: WritingStrokePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function polylineLength(
  points: readonly WritingStrokePoint[],
  fromIndex = 0,
  toIndex = points.length - 1,
): number {
  let length = 0;
  for (let i = fromIndex; i < toIndex; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (a != null && b != null) {
      length += segmentLength(a, b);
    }
  }
  return length;
}

function computePolylineMetrics(
  points: readonly WritingStrokePoint[],
): PolylineMetrics | null {
  const start = points[0];
  const end = points.at(-1);
  if (start == null || end == null || points.length < 2) {
    return null;
  }

  let minX = start.x;
  let maxX = start.x;
  let minY = start.y;
  let maxY = start.y;
  let maxXIndex = 0;
  let totalLength = 0;

  for (let i = 0; i < points.length; i += 1) {
    const pt = nonNullable(points[i]);
    if (pt.x < minX) {
      minX = pt.x;
    }
    if (pt.x > maxX) {
      maxX = pt.x;
      maxXIndex = i;
    }
    if (pt.y < minY) {
      minY = pt.y;
    }
    if (pt.y > maxY) {
      maxY = pt.y;
    }
    if (i > 0) {
      totalLength += segmentLength(nonNullable(points[i - 1]), pt);
    }
  }

  if (!(totalLength > 0)) {
    return null;
  }

  return {
    start,
    end,
    dx: end.x - start.x,
    dy: end.y - start.y,
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    maxXIndex,
    totalLength,
  };
}

/**
 * Find the first turning peak moving rightward (maximum `x` reached before
 * turning downward by a noticeable vertical drop). Falls back to global `maxXIndex`.
 */
function findFirstRightwardPeakIndex(
  points: readonly WritingStrokePoint[],
): number {
  const firstPoint = points[0];
  if (firstPoint == null) {
    return 0;
  }
  let peakIndex = 0;
  for (let i = 1; i < points.length; i += 1) {
    const pt = points[i];
    const peak = points[peakIndex];
    if (pt == null || peak == null) {
      continue;
    }
    // Stop at first significant downward drop or leftward turn once we've moved rightward.
    if (
      peak.x - firstPoint.x > 20 &&
      (peak.y - pt.y > 40 || peak.x - pt.x > 40)
    ) {
      break;
    }
    if (pt.x > peak.x) {
      peakIndex = i;
    }
  }
  return peakIndex;
}

/**
 * Find the first turning trough moving downward (minimum `y` reached before
 * turning significantly rightward or upward).
 */
function findFirstDownwardTroughIndex(
  points: readonly WritingStrokePoint[],
): number {
  const firstPoint = points[0];
  if (firstPoint == null) {
    return 0;
  }
  let troughIndex = 0;
  for (let i = 1; i < points.length; i += 1) {
    const pt = points[i];
    const trough = points[troughIndex];
    if (pt == null || trough == null) {
      continue;
    }
    if (
      firstPoint.y - trough.y > 20 &&
      (pt.x - trough.x > 40 || pt.y - trough.y > 40)
    ) {
      break;
    }
    if (pt.y < trough.y) {
      troughIndex = i;
    }
  }
  return troughIndex;
}

/**
 * Measure the sharpest corner angle (in degrees) near the bottom-left turn
 * from downward motion to rightward motion. Higher angle means sharper corner.
 */
function maxTurnAngleNearIndex(
  points: readonly WritingStrokePoint[],
  centerIndex: number,
  windowRadius = 2,
): number {
  let maxAngle = 0;
  const from = Math.max(1, centerIndex - windowRadius);
  const to = Math.min(points.length - 2, centerIndex + windowRadius);
  for (let i = from; i <= to; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    if (prev == null || curr == null || next == null) {
      continue;
    }
    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    if (len1 < 5 || len2 < 5) {
      continue;
    }
    const cos = Math.max(
      -1,
      Math.min(1, (v1x * v2x + v1y * v2y) / (len1 * len2)),
    );
    const deg = (Math.acos(cos) * 180) / Math.PI;
    if (deg > maxAngle) {
      maxAngle = deg;
    }
  }
  return maxAngle;
}

function findBottomLeftTurnIndex(
  points: readonly WritingStrokePoint[],
  startFrom = 0,
): number {
  let bestIndex = Math.min(startFrom + 1, points.length - 2);
  let bestScore = Infinity;
  for (let i = Math.max(1, startFrom); i < points.length - 1; i += 1) {
    const pt = points[i];
    if (pt == null) {
      continue;
    }
    // Prefer points near the bottom-left of the vertical-to-horizontal bend.
    const score = pt.x + pt.y;
    if (score < bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }
  return bestIndex;
}

const directCncharMap: Readonly<Record<string, HanziStrokeType>> = {
  j: `h`,
  f: `s`,
  s: `p`,
  l: `n`,
  k: `d`,
  d: `d`,
  i: `t`,
  g: `sg`,
  h: `st`,
  t: `wg`,
  c: `hz`,
  r: `hzg`,
  p: `hzt`,
  a: `hzzp`,
  q: `hzzz`,
  n: `pz`,
  m: `pd`,
  u: `swg`,
  z: `szzg`,
};

/**
 * Resolve a single `cnchar` stroke letter code to a canonical {@link HanziStrokeType},
 * using the stroke's Arphic-space median points to disambiguate merged cnchar classes.
 */
export function resolveCncharStrokeType(
  letter: string,
  medianPoints: readonly WritingStrokePoint[],
): HanziStrokeType | null {
  const direct = directCncharMap[letter];
  if (direct != null) {
    return direct;
  }

  const metrics = computePolylineMetrics(medianPoints);
  if (metrics == null) {
    return null;
  }

  switch (letter) {
    case `e`: {
      // 横撇 (hp) vs 横钩 (hg)
      const peakIndex = metrics.maxXIndex;
      const peak = nonNullable(medianPoints[peakIndex]);
      const headLength = polylineLength(medianPoints, 0, peakIndex);
      const tailLength = polylineLength(
        medianPoints,
        peakIndex,
        medianPoints.length - 1,
      );
      const tailDx = Math.abs(metrics.end.x - peak.x);
      const headDx = Math.max(1, peak.x - metrics.start.x);
      if (
        headLength > 0 &&
        tailDx / headDx >= 0.55 &&
        tailLength / headLength >= 0.55
      ) {
        return `hp`;
      }
      return `hg`;
    }

    case `y`: {
      // 卧钩 (bxg) vs 斜钩 (xg)
      return metrics.width > metrics.height * 1.1 ? `bxg` : `xg`;
    }

    case `w`: {
      // 横折折折钩 (hzzzg, e.g. 乃/孕/奶) vs 横撇弯钩 (hpwg, e.g. 阝 in 阳/那).
      // Across the corpus, all 阝 hpwg strokes have width <= 240 while all hzzzg
      // strokes (乃/𠃓) have width >= 337; narrow-height 阝 radicals (e.g. 癃, 萨, 帮)
      // can have a high width/height ratio despite being narrow hpwg strokes.
      return metrics.width >= 280 ? `hzzzg` : `hpwg`;
    }

    case `b`: {
      // 竖弯 (sw, e.g. 四/西) vs 竖折 (sz, e.g. 山/区/医/亡/母)
      const turnIndex = findBottomLeftTurnIndex(medianPoints, 1);
      const sharpAngle = maxTurnAngleNearIndex(medianPoints, turnIndex, 1);
      if (metrics.width < metrics.height * 0.88 && sharpAngle < 70) {
        return `sw`;
      }
      // Also catch wide rounded 竖弯 if corner is clearly curved rather than sharp 90°
      if (metrics.width < metrics.height * 0.72) {
        return `sw`;
      }
      return `sz`;
    }

    case `v`: {
      // 横折折 (hzz, e.g. 凹) vs 横折弯 (hzw, e.g. 没/沿/朵/臀)
      // Measure the gap between the last near-vertical segment (`|dy| > 4 * |dx|`)
      // and the first near-horizontal segment (`|dy| < 0.25 * dx`) after the top turn.
      const peakIndex = findFirstRightwardPeakIndex(medianPoints);
      let lastSteepEndIndex = -1;
      for (let i = peakIndex + 1; i < medianPoints.length; i += 1) {
        const prev = medianPoints[i - 1];
        const curr = medianPoints[i];
        if (prev == null || curr == null) {
          continue;
        }
        const sdx = curr.x - prev.x;
        const sdy = curr.y - prev.y;
        if (sdy < -15 && Math.abs(sdy) > Math.abs(sdx) * 4) {
          lastSteepEndIndex = i;
        }
      }
      let firstFlatStartIndex = -1;
      if (lastSteepEndIndex !== -1) {
        for (let i = lastSteepEndIndex + 1; i < medianPoints.length; i += 1) {
          const prev = medianPoints[i - 1];
          const curr = medianPoints[i];
          if (prev == null || curr == null) {
            continue;
          }
          const sdx = curr.x - prev.x;
          const sdy = curr.y - prev.y;
          if (sdx > 15 && Math.abs(sdy) < sdx * 0.25) {
            firstFlatStartIndex = i - 1;
            break;
          }
        }
      }
      if (lastSteepEndIndex !== -1 && firstFlatStartIndex !== -1) {
        const transitionLength = polylineLength(
          medianPoints,
          lastSteepEndIndex,
          firstFlatStartIndex,
        );
        return transitionLength < 15 ? `hzz` : `hzw`;
      }
      return `hzw`;
    }

    case `x`: {
      // 竖折撇 (szp, e.g. 专) vs 竖折折 (szz, e.g. 鼎)
      const peakIndex = metrics.maxXIndex;
      const peak = nonNullable(medianPoints[peakIndex]);
      const tailDx = metrics.end.x - peak.x;
      const tailDy = metrics.end.y - peak.y;
      return tailDx < -0.25 * Math.abs(tailDy) ? `szp` : `szz`;
    }

    case `o`: {
      // 横斜弯钩 (hxwg, e.g. 乙) vs 横折弯钩 (hzwg, e.g. 九/几/凡) vs 横斜钩 (hxg, e.g. 飞/风/气)
      const peakIndex = findFirstRightwardPeakIndex(medianPoints);
      const peak = nonNullable(medianPoints[peakIndex]);
      let minXAfterPeak = peak.x;
      let minXAfterPeakIndex = peakIndex;
      let minYAfterPeak = peak.y;
      for (let i = peakIndex + 1; i < medianPoints.length; i += 1) {
        const pt = medianPoints[i];
        if (pt == null) {
          continue;
        }
        if (pt.x < minXAfterPeak) {
          minXAfterPeak = pt.x;
          minXAfterPeakIndex = i;
        }
        if (pt.y < minYAfterPeak) {
          minYAfterPeak = pt.y;
        }
      }
      const leftwardDrop = peak.x - minXAfterPeak;
      const totalWidth = Math.max(1, metrics.width);
      // 乙/亿/艺/乞 slant sharply back left (`peak.x - minX` > 40% of width)
      if (
        leftwardDrop > 0.4 * totalWidth &&
        minXAfterPeakIndex < medianPoints.length - 2
      ) {
        return `hxwg`;
      }

      // Measure horizontal span within the flat bottom band (`y <= minY + max(35, 12% of drop)`).
      // `hzwg` (九/几/凡) has a wide horizontal bottom shelf (`flatDx / postPeakHeight >= 0.40`),
      // whereas `hxg` (飞/风/气) sweeps continuously downward-right to a narrow bottom.
      const postPeakHeight = Math.max(1, peak.y - minYAfterPeak);
      const bottomBandTopY =
        minYAfterPeak + Math.max(35, 0.12 * postPeakHeight);
      let flatMinX = Infinity;
      let flatMaxX = -Infinity;
      for (let i = peakIndex + 1; i < medianPoints.length; i += 1) {
        const pt = medianPoints[i];
        if (pt != null && pt.y <= bottomBandTopY) {
          if (pt.x < flatMinX) {
            flatMinX = pt.x;
          }
          if (pt.x > flatMaxX) {
            flatMaxX = pt.x;
          }
        }
      }
      const flatBottomDx = flatMaxX >= flatMinX ? flatMaxX - flatMinX : 0;
      if (flatBottomDx / postPeakHeight >= 0.4) {
        return `hzwg`;
      }
      return `hxg`;
    }

    default:
      return null;
  }
}

/**
 * Sample directional vector near the start of the polyline (skipping tiny
 * calligraphic entry hooks <= ~15% of total length when enough points exist).
 */
function initialDirection(
  points: readonly WritingStrokePoint[],
  totalLength: number,
): WritingStrokePoint {
  const start = nonNullable(points[0]);
  const targetDistance = Math.min(
    totalLength * 0.45,
    Math.max(40, totalLength * 0.25),
  );
  let traversed = 0;
  let chosen = points[1] ?? start;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    if (prev == null || curr == null) {
      continue;
    }
    traversed += segmentLength(prev, curr);
    chosen = curr;
    if (traversed >= targetDistance) {
      break;
    }
  }
  return { x: chosen.x - start.x, y: chosen.y - start.y };
}

function fail(reason: string): { ok: false; reason: string } {
  return { ok: false, reason };
}

/**
 * Verify that a resolved {@link HanziStrokeType} is geometrically compatible
 * with its stroke median polyline in Arphic Y-up coordinates (`x` right, `y` up).
 */
export function verifyStrokeTypeAgainstMedian(
  strokeType: HanziStrokeType,
  medianPoints: readonly WritingStrokePoint[],
): { ok: true } | { ok: false; reason: string } {
  const metrics = computePolylineMetrics(medianPoints);
  if (metrics == null) {
    return fail(`median has fewer than 2 distinct points`);
  }

  const { dx, dy, width, height, totalLength } = metrics;
  const init = initialDirection(medianPoints, totalLength);

  switch (strokeType) {
    case `h`: {
      if (dx <= 0) {
        return fail(
          `h requires net rightward dx > 0 (got dx=${dx.toFixed(1)})`,
        );
      }
      // Allow upward-tilted horizontals (up to ~42°, e.g. radical bottom strokes)
      // and slightly downward-slanted horizontals (up to ~25°).
      if (dy > dx * 0.95 || dy < -dx * 0.5) {
        return fail(
          `h slope out of bounds (dx=${dx.toFixed(1)}, dy=${dy.toFixed(1)})`,
        );
      }
      return { ok: true };
    }

    case `s`: {
      if (dy >= 0) {
        return fail(`s requires net downward dy < 0 (got dy=${dy.toFixed(1)})`);
      }
      const maxDxRatio = Math.abs(dy) < 140 ? 0.8 : 0.6;
      if (Math.abs(dx) > Math.abs(dy) * maxDxRatio) {
        return fail(
          `s too diagonal/horizontal (dx=${dx.toFixed(1)}, dy=${dy.toFixed(1)})`,
        );
      }
      return { ok: true };
    }

    case `sg`: {
      if (dy >= 0) {
        return fail(
          `sg requires net downward dy < 0 (got dy=${dy.toFixed(1)})`,
        );
      }
      if (height <= 30) {
        return fail(
          `sg requires vertical span > 30 (height=${height.toFixed(1)})`,
        );
      }
      if (Math.abs(dx) > Math.abs(dy) * 0.9) {
        return fail(
          `sg too horizontal (dx=${dx.toFixed(1)}, dy=${dy.toFixed(1)})`,
        );
      }
      return { ok: true };
    }

    case `p`:
    case `sp`: {
      if (dx >= 0 || dy >= 0) {
        return fail(
          `${strokeType} requires net down-left motion (dx=${dx.toFixed(1)}, dy=${dy.toFixed(1)})`,
        );
      }
      return { ok: true };
    }

    case `n`:
    case `tn`: {
      if (dx <= 0 || dy >= 0) {
        return fail(
          `${strokeType} requires net down-right motion (dx=${dx.toFixed(1)}, dy=${dy.toFixed(1)})`,
        );
      }
      return { ok: true };
    }

    case `t`: {
      if (dx <= 0 || dy <= 0) {
        return fail(
          `t requires net up-right motion (dx=${dx.toFixed(1)}, dy=${dy.toFixed(1)})`,
        );
      }
      return { ok: true };
    }

    case `d`: {
      // Dots normally move downward (either down-right 丶 or down-left left-dot).
      // Reject strongly upward or strongly horizontal lines.
      if (dy > 30) {
        return fail(`d cannot move strongly upward (dy=${dy.toFixed(1)})`);
      }
      if (dy >= 0 && dx > 40) {
        return fail(
          `d looks horizontal/rising (dx=${dx.toFixed(1)}, dy=${dy.toFixed(1)})`,
        );
      }
      if (totalLength > 450 && Math.abs(dy) < totalLength * 0.35) {
        return fail(`d too long and flat (len=${totalLength.toFixed(1)})`);
      }
      return { ok: true };
    }

    case `hz`:
    case `hzg`:
    case `hzt`:
    case `hzw`:
    case `hzwg`:
    case `hxg`:
    case `hxwg`:
    case `hzz`:
    case `hzzp`:
    case `hpwg`:
    case `hzzz`:
    case `hzzzg`:
    case `hp`:
    case `hg`: {
      // All `h*` strokes begin with a rightward segment before turning downward/left.
      const peak = nonNullable(
        medianPoints[findFirstRightwardPeakIndex(medianPoints)],
      );
      const segDx = peak.x - metrics.start.x;
      const segDy = peak.y - metrics.start.y;
      if (segDx <= 20 || segDx <= Math.abs(segDy) * 0.55) {
        return fail(
          `${strokeType} must start rightward (seg=${segDx.toFixed(1)},${segDy.toFixed(1)})`,
        );
      }
      // Must descend significantly below start or turn away from pure horizontal
      const dropFromStart = metrics.start.y - metrics.minY;
      const dropFromPeak = metrics.maxY - metrics.minY;
      if (Math.max(dropFromStart, dropFromPeak) < 25 && height < 35) {
        return fail(
          `${strokeType} lacks downward turn (height=${height.toFixed(1)})`,
        );
      }
      return { ok: true };
    }

    case `sz`:
    case `sw`:
    case `swg`:
    case `swz`:
    case `szz`:
    case `szp`:
    case `szzg`:
    case `st`: {
      // All `s*` strokes begin by moving downward before turning rightward.
      const trough = nonNullable(
        medianPoints[findFirstDownwardTroughIndex(medianPoints)],
      );
      const segDx = trough.x - metrics.start.x;
      const segDrop = metrics.start.y - trough.y;
      if (segDrop <= 20 || segDrop <= Math.abs(segDx) * 0.5) {
        return fail(
          `${strokeType} must start downward (seg=${segDx.toFixed(1)},-${segDrop.toFixed(1)})`,
        );
      }
      if (width < 25 && dx < 20) {
        return fail(
          `${strokeType} lacks rightward turn (width=${width.toFixed(1)}, dx=${dx.toFixed(1)})`,
        );
      }
      return { ok: true };
    }

    case `wg`: {
      if (dy >= 0) {
        return fail(`wg requires downward progression (dy=${dy.toFixed(1)})`);
      }
      return { ok: true };
    }

    case `xg`:
    case `bxg`: {
      if (dx <= 0) {
        return fail(
          `${strokeType} requires net rightward progression (dx=${dx.toFixed(1)})`,
        );
      }
      return { ok: true };
    }

    case `pd`:
    case `pz`:
    case `pg`: {
      if (init.y >= 0) {
        return fail(
          `${strokeType} must start downward-left (init=${init.x.toFixed(1)},${init.y.toFixed(1)})`,
        );
      }
      if (dx > 0 && strokeType === `pz`) {
        // 撇折 turns rightward after pie; valid whether net dx >= 0 or slightly negative.
        return { ok: true };
      }
      if (strokeType === `pd` && metrics.maxX - metrics.minX < 25) {
        return fail(`pd lacks rightward dot turn (width=${width.toFixed(1)})`);
      }
      return { ok: true };
    }

    case `q`: {
      return { ok: true };
    }
  }
}

/**
 * Resolve and verify all strokes of a character from its `cnchar` order string
 * and its `svg.medians` SVG path strings. Fails the entire character if stroke
 * counts differ or any stroke fails resolution or geometric verification.
 */
export function resolveAndVerifyCharacterStrokeTypes(
  cncharOrder: string,
  medians: readonly string[],
):
  | { ok: true; strokeTypes: HanziStrokeType[] }
  | { ok: false; reason: string } {
  if (cncharOrder.length === 0) {
    return fail(`empty cnchar stroke order`);
  }
  if (cncharOrder.length !== medians.length) {
    return fail(
      `stroke count mismatch: cnchar=${cncharOrder.length} vs medians=${medians.length}`,
    );
  }

  const strokeTypes: HanziStrokeType[] = [];
  for (let i = 0; i < cncharOrder.length; i += 1) {
    const letter = nonNullable(cncharOrder[i]);
    const medianPath = nonNullable(medians[i]);
    const points = parseMedianPolyline(medianPath);
    const strokeType = resolveCncharStrokeType(letter, points);
    if (strokeType == null) {
      return fail(
        `stroke ${i}: unable to resolve cnchar letter ${JSON.stringify(letter)}`,
      );
    }
    const check = verifyStrokeTypeAgainstMedian(strokeType, points);
    if (!check.ok) {
      return fail(`stroke ${i} (${letter}->${strokeType}): ${check.reason}`);
    }
    strokeTypes.push(strokeType);
  }

  return { ok: true, strokeTypes };
}

/**
 * Parse a comma-separated stroke type string (e.g. `hz,szzg,h`) into an
 * ordered list of validated {@link HanziStrokeType} codes.
 */
export function parseHanziStrokeTypes(csv: string): HanziStrokeType[] {
  invariant(csv.length > 0, `strokeTypes CSV must not be empty`);
  return csv.split(`,`).map((code) => hanziStrokeTypeSchema.parse(code));
}

/**
 * Format an ordered list of {@link HanziStrokeType} codes as a compact
 * comma-separated string (e.g. `hz,szzg,h`).
 */
export function formatHanziStrokeTypes(
  strokeTypes: readonly HanziStrokeType[],
): HanziStrokeTypesSpec {
  invariant(strokeTypes.length > 0, `strokeTypes array must not be empty`);
  return strokeTypes.join(`,`) as HanziStrokeTypesSpec;
}
