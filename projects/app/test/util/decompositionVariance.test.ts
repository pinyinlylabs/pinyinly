import { characterJsonSchema } from "#data/model.js";
import type { CharacterJson, StrokeSpecString } from "#data/model.js";
import {
  detectLeafStrokeVariance,
  mergeDecompositionStrokeVariance,
} from "#util/decompositionVariance.ts";
import { parseHanziStrokeTypes } from "#util/strokeType.ts";
import { describe, expect, test } from "vitest";

function makeChar({
  hanzi,
  strokes,
  strokeTypes,
  decompositions,
  decompositionStrokeVariance,
}: {
  hanzi: string;
  strokes: number;
  strokeTypes?: string;
  decompositions?: Record<string, string[]>;
  decompositionStrokeVariance?: Record<string, (string | null)[]>;
}): CharacterJson {
  return characterJsonSchema.parse({
    hanzi,
    svg: {
      strokes: Array.from({ length: strokes }, (_, i) => `M 0 ${i} L 10 ${i}`),
    },
    ...(strokeTypes == null ? {} : { strokeTypes }),
    ...(decompositions == null ? {} : { decompositions }),
    ...(decompositionStrokeVariance == null
      ? {}
      : { decompositionStrokeVariance }),
  });
}

describe(`detectLeafStrokeVariance`, () => {
  test(`detects single-stroke type change (顿/屯 swg->st)`, () => {
    const 屯 = makeChar({
      hanzi: `屯`,
      strokes: 4,
      strokeTypes: `h,sz,s,swg`,
    });

    expect(
      detectLeafStrokeVariance({
        parentStrokeTypes: parseHanziStrokeTypes(`h,sz,s,st,h,p,s,hz,p,d`),
        parentTotalStrokes: 10,
        leafStrokeSpec: `0-3` as StrokeSpecString,
        componentJson: 屯,
      }),
    ).toBe(`3`);
  });

  test(`detects stroke-count mismatch`, () => {
    const 戈 = makeChar({
      hanzi: `戈`,
      strokes: 4,
      strokeTypes: `h,xg,p,d`,
    });

    expect(
      detectLeafStrokeVariance({
        parentStrokeTypes: parseHanziStrokeTypes(`h,bxg,p,h,p,swg`),
        parentTotalStrokes: 6,
        leafStrokeSpec: `0-2` as StrokeSpecString,
        componentJson: 戈,
      }),
    ).toBe(`0-2`);
  });

  test(`ignores complex sliced strokes for automatic detection`, () => {
    const 田 = makeChar({
      hanzi: `田`,
      strokes: 5,
      strokeTypes: `s,hz,h,s,h`,
    });

    expect(
      detectLeafStrokeVariance({
        parentStrokeTypes: parseHanziStrokeTypes(`s,hz,h,h,swg`),
        parentTotalStrokes: 5,
        leafStrokeSpec: `0-2,4[1:3],3` as StrokeSpecString,
        componentJson: 田,
      }),
    ).toBeNull();
  });

  test(`returns null when component is missing or strokes match`, () => {
    const 木 = makeChar({
      hanzi: `木`,
      strokes: 4,
      strokeTypes: `h,s,p,n`,
    });

    expect(
      detectLeafStrokeVariance({
        parentStrokeTypes: parseHanziStrokeTypes(`h,s,p,n`),
        parentTotalStrokes: 4,
        leafStrokeSpec: `0-3` as StrokeSpecString,
        componentJson: 木,
      }),
    ).toBeNull();

    expect(
      detectLeafStrokeVariance({
        parentStrokeTypes: parseHanziStrokeTypes(`h,s,p,n`),
        parentTotalStrokes: 4,
        leafStrokeSpec: `0-3` as StrokeSpecString,
        componentJson: undefined,
      }),
    ).toBeNull();
  });
});

describe(`mergeDecompositionStrokeVariance`, () => {
  const 木 = makeChar({ hanzi: `木`, strokes: 4, strokeTypes: `h,s,p,n` });
  const 匕 = makeChar({ hanzi: `匕`, strokes: 2, strokeTypes: `p,swg` });

  const byChar = new Map<string, CharacterJson>([
    [`木`, 木],
    [`匕`, 匕],
  ]);

  test(`distinguishes differing occurrences of repeated component (林)`, () => {
    const 林 = makeChar({
      hanzi: `林`,
      strokes: 8,
      strokeTypes: `h,s,p,d,h,s,p,n`,
      decompositions: {
        "⿰木木": [`0-3`, `4-7`],
      },
    });

    expect(mergeDecompositionStrokeVariance(林, (c) => byChar.get(c))).toEqual({
      "⿰木木": [`3`, null],
    });
  });

  test(`handles multiple altered strokes on one component (比)`, () => {
    const 比 = makeChar({
      hanzi: `比`,
      strokes: 4,
      strokeTypes: `h,st,p,swg`,
      decompositions: {
        "⿰匕匕": [`0,1`, `2,3`],
      },
    });

    expect(mergeDecompositionStrokeVariance(比, (c) => byChar.get(c))).toEqual({
      "⿰匕匕": [`0,1`, null],
    });
  });

  test(`returns undefined when all components match`, () => {
    const 休 = makeChar({
      hanzi: `休`,
      strokes: 6,
      strokeTypes: `p,s,h,s,p,n`,
      decompositions: {
        "⿰亻木": [`0,1`, `2-5`],
      },
    });

    expect(
      mergeDecompositionStrokeVariance(休, (c) => byChar.get(c)),
    ).toBeUndefined();
  });

  test(`preserves valid manual entries and prunes stale/invalid entries`, () => {
    const 休WithManual = makeChar({
      hanzi: `休`,
      strokes: 6,
      strokeTypes: `p,s,h,s,p,n`,
      decompositions: {
        "⿰亻木": [`0,1`, `2-5`],
        "⿱亻木": [`0,1`, `2-5`],
      },
      decompositionStrokeVariance: {
        "⿰亻木": [`0`, `5,3,99`],
        "⿱亻木": [`99`, null],
      },
    });
    const 亻 = makeChar({ hanzi: `亻`, strokes: 2, strokeTypes: `p,s` });
    const withRen = new Map(byChar);
    withRen.set(`亻`, 亻);

    expect(
      mergeDecompositionStrokeVariance(休WithManual, (c) => withRen.get(c)),
    ).toEqual({
      "⿰亻木": [`0`, `3,5`],
    });
  });
});
