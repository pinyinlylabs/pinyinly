import type { HanziCharacter, HanziText } from "@/data/model";
import { characterStrokeConformanceUserToggleSetting } from "@/data/userSettings";
import { inArray, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./useDb";
import { useUserSettingToggle } from "./useUserSettingToggle";
import { deepDecomposeHanziWithStrokeSpecs } from "@/dictionary";
import type { DeepDecomposeHanziStrokeSpecItem } from "@/dictionary";
import { parseStrokeSpec } from "@/util/strokeSpec";

export interface LibraryHanziCharacterDecompositionComponentsData {
  sortedDecompositionComponents: readonly DeepDecomposeHanziStrokeSpecItem[];
  primaryGlossByHanzi: ReadonlyMap<string, string>;
  showStrokeConformance: boolean;
  hasVariantComponents: boolean;
}

export function useLibraryHanziCharacterDecompositionComponents(
  hanzi: HanziCharacter,
): LibraryHanziCharacterDecompositionComponentsData | null {
  const db = useDb();
  const strokeConformanceSetting = useUserSettingToggle(
    characterStrokeConformanceUserToggleSetting,
  );
  const showStrokeConformance =
    !strokeConformanceSetting.isLoading && strokeConformanceSetting.isEnabled;

  const { data: characterDecompositionEntries } = useLiveQuery({
    query: (q) =>
      q.from({ decomposition: db.characterDecompositionsCollection }),
  });

  const decompositionItems = deepDecomposeHanziWithStrokeSpecs(
    hanzi,
    characterDecompositionEntries,
  );

  const dedupedHanziListKey = [
    ...new Set(decompositionItems.map((x) => x.hanzi)),
  ].join(`|`);

  const { data: dictionaryEntries } = useLiveQuery({
    query: (q) => {
      if (dedupedHanziListKey.length === 0) {
        return null;
      }

      const dedupedHanziList = dedupedHanziListKey
        .split(`|`)
        .filter((item): item is HanziText => item.length > 0);

      return q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => inArray(entry.hanzi, dedupedHanziList))
        .orderBy(({ entry }) => entry.hskSortKey, `asc`)
        .orderBy(({ entry }) => entry.hanziWord, `asc`)
        .select(({ entry }) => ({
          hanzi: entry.hanzi,
          gloss: entry.gloss,
        }));
    },
  });

  if (decompositionItems.length === 0) {
    return null;
  }

  const primaryGlossByHanzi = new Map<string, string>();
  for (const entry of dictionaryEntries ?? []) {
    if (primaryGlossByHanzi.has(entry.hanzi)) {
      continue;
    }

    const primaryGloss = entry.gloss[0] ?? ``;
    primaryGlossByHanzi.set(entry.hanzi, primaryGloss);
  }

  const sortedDecompositionComponents = [...decompositionItems].sort((a, b) => {
    const aStrokeCount = parseStrokeSpec(a.strokeSpec).length;
    const bStrokeCount = parseStrokeSpec(b.strokeSpec).length;

    return bStrokeCount - aStrokeCount;
  });

  const hasVariantComponents =
    showStrokeConformance &&
    sortedDecompositionComponents.some(
      (item) => item.variantStrokeSpec != null,
    );

  return {
    sortedDecompositionComponents,
    primaryGlossByHanzi,
    showStrokeConformance,
    hasVariantComponents,
  };
}
