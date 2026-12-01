import { isHanziCharacter, parseIdsLeafs } from "@/data/hanzi";
import type {
  CharacterJson,
  HanziIds,
  HanziStrokeType,
  HanziText,
  StrokeSpecString,
} from "@/data/model";
import {
  flattenStrokeSpecRanges,
  intersectStrokeSpecs,
  normalizeStrokeSpec,
  parseStrokeSpec,
  unionStrokeSpecs,
} from "@/util/strokeSpec";
import type { StrokeSpec } from "@/util/strokeSpec";
import { parseHanziStrokeTypes } from "@/util/strokeType";

/**
 * Detects parent-space strokes in `leafStrokeSpec` that differ from the
 * standalone `componentJson` via stroke-count mismatch or per-stroke
 * `strokeTypes` mismatch. Returns `null` if no variance is detected.
 */
export function detectLeafStrokeVariance({
  parentStrokeTypes,
  parentTotalStrokes,
  leafStrokeSpec,
  componentJson,
}: {
  parentStrokeTypes: readonly HanziStrokeType[] | null;
  parentTotalStrokes: number;
  leafStrokeSpec: StrokeSpecString;
  componentJson: CharacterJson | null | undefined;
}): StrokeSpecString | null {
  if (componentJson == null || leafStrokeSpec.trim().length === 0) {
    return null;
  }

  const flattened = flattenStrokeSpecRanges(parseStrokeSpec(leafStrokeSpec));
  if (flattened.length === 0) {
    return null;
  }

  for (const item of flattened) {
    for (const atom of item) {
      if (
        atom.kind === `slice` &&
        (atom.stroke < 0 || atom.stroke >= parentTotalStrokes)
      ) {
        return null;
      }
    }
  }

  if (
    Array.isArray(componentJson.svg.strokes) &&
    flattened.length !== componentJson.svg.strokes.length
  ) {
    return normalizeStrokeSpec(flattened);
  }

  if (parentStrokeTypes == null || componentJson.strokeTypes == null) {
    return null;
  }

  const componentStrokeTypes = parseHanziStrokeTypes(componentJson.strokeTypes);
  if (flattened.length !== componentStrokeTypes.length) {
    return normalizeStrokeSpec(flattened);
  }

  const variantItems: StrokeSpec = [];
  for (let k = 0; k < flattened.length; k += 1) {
    const item = flattened[k];
    if (
      item == null ||
      item.length !== 1 ||
      item[0]?.kind !== `slice` ||
      item[0].from != null ||
      item[0].to != null
    ) {
      continue;
    }

    const strokeIndex = item[0].stroke;
    if (
      strokeIndex < parentStrokeTypes.length &&
      parentStrokeTypes[strokeIndex] !== componentStrokeTypes[k]
    ) {
      variantItems.push(item);
    }
  }

  return variantItems.length === 0 ? null : normalizeStrokeSpec(variantItems);
}

/**
 * Computes the merged `decompositionStrokeVariance` object for `characterJson`
 * by unioning auto-detected variance with any existing valid manual entries.
 * Returns `undefined` when no decomposition has variance.
 */
export function mergeDecompositionStrokeVariance(
  characterJson: CharacterJson,
  getComponentJson: (hanzi: string) => CharacterJson | undefined,
): CharacterJson[`decompositionStrokeVariance`] {
  if (characterJson.decompositions == null) {
    return undefined;
  }

  const parentStrokeTypes =
    characterJson.strokeTypes == null
      ? null
      : parseHanziStrokeTypes(characterJson.strokeTypes);
  const parentTotalStrokes = Array.isArray(characterJson.svg.strokes)
    ? characterJson.svg.strokes.length
    : characterJson.svg.strokes;

  const result: Record<string, (StrokeSpecString | null)[]> = {};

  for (const [ids, strokeSpecs] of Object.entries(
    characterJson.decompositions,
  )) {
    const leafs = parseIdsLeafs(ids);
    const existingSpecs =
      characterJson.decompositionStrokeVariance?.[ids as HanziIds];
    const merged: (StrokeSpecString | null)[] = [];

    for (let i = 0; i < strokeSpecs.length; i += 1) {
      const leafStrokeSpec = strokeSpecs[i];
      if (leafStrokeSpec == null || leafStrokeSpec.trim().length === 0) {
        merged.push(null);
        continue;
      }

      const leaf = leafs[i];
      const componentJson =
        leaf != null && isHanziCharacter(leaf as HanziText)
          ? getComponentJson(leaf)
          : undefined;

      const detected = detectLeafStrokeVariance({
        parentStrokeTypes,
        parentTotalStrokes,
        leafStrokeSpec,
        componentJson,
      });

      const existing = existingSpecs?.[i] ?? null;
      const validExisting =
        existing == null
          ? null
          : intersectStrokeSpecs(leafStrokeSpec, existing);

      merged.push(unionStrokeSpecs(leafStrokeSpec, detected, validExisting));
    }

    if (merged.some((spec) => spec != null)) {
      result[ids] = merged;
    }
  }

  return Object.keys(result).length === 0
    ? undefined
    : (result);
}
