import { parseIds, walkIdsNodeLeafs } from "@/data/hanzi";
import type {
  HanziCharacter,
  HanziCharacter as HanziCharacterType,
  HanziText,
  HanziWord,
  IdsNode,
  MnemonicHanziComponent,
} from "@/data/model";
import { zipStrict } from "@pinyinly/lib/collections";
import { eq, inArray, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./useDb";

export interface ActiveLibraryCharacterMeaning {
  hanziWord: HanziWord;
  gloss: readonly string[];
}

export interface LibraryHanziCharacterMeaningData {
  mnemonicDecompositionComponents: MnemonicHanziComponent[] | undefined;
  glossByHanzi: ReadonlyMap<string, string>;
  activeMeaning: ActiveLibraryCharacterMeaning | null;
  primaryMeaningGloss: string | null;
  bottomCaption: string | undefined;
}

export function useLibraryHanziCharacterMeaning(
  hanzi: HanziCharacter,
  hanziWord: HanziWord | null,
): LibraryHanziCharacterMeaningData {
  const db = useDb();

  const { data: mnemonicDecomposition } = useLiveQuery({
    query: (q) => {
      const mnemonicQuery = q
        .from({ mnemonic: db.characterMnemonicIdsCollection })
        .where(({ mnemonic }) => eq(mnemonic.hanzi, hanzi))
        .findOne();

      return q
        .from({ decomposition: db.characterDecompositionsCollection })
        .where(({ decomposition }) => eq(decomposition.hanzi, hanzi))
        .innerJoin({ mnemonic: mnemonicQuery }, ({ decomposition, mnemonic }) =>
          eq(decomposition.ids, mnemonic.ids),
        )
        .select(({ decomposition }) => decomposition)
        .findOne();
    },
  });

  const mnemonicDecompositionComponents =
    mnemonicDecomposition?.ids == null
      ? undefined
      : zipStrict(
          walkIdsNodeLeafs(
            parseIds(mnemonicDecomposition.ids) as IdsNode<HanziCharacterType>,
          ),
          mnemonicDecomposition.strokeSpecs,
        ).map(
          ([componentHanzi, strokeSpec], index): MnemonicHanziComponent => ({
            hanzi: componentHanzi,
            strokeSpec,
            variantStrokeSpec:
              mnemonicDecomposition.variantStrokeSpecs?.[index] ?? null,
          }),
        );

  const hanziList: HanziCharacterType[] = [];
  if (mnemonicDecompositionComponents != null) {
    for (const component of mnemonicDecompositionComponents) {
      if (component.hanzi !== null) {
        hanziList.push(component.hanzi);
      }
    }
  }
  const dedupedHanziListKey = [...new Set(hanziList)].join(`|`);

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
        .select(({ entry }) => ({
          hanzi: entry.hanzi,
          gloss: entry.gloss,
        }));
    },
  });

  const { data: meaningEntries } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => eq(entry.hanzi, hanzi))
        .orderBy(({ entry }) => entry.hskSortKey, `asc`)
        .orderBy(({ entry }) => entry.hanziWord, `asc`)
        .select(({ entry }) => ({
          hanziWord: entry.hanziWord,
          gloss: entry.gloss,
        })),
  });

  const activeEntry =
    (hanziWord == null
      ? undefined
      : meaningEntries.find((entry) => entry.hanziWord === hanziWord)) ??
    meaningEntries[0] ??
    null;

  const activeMeaning: ActiveLibraryCharacterMeaning | null =
    activeEntry == null
      ? null
      : {
          hanziWord: activeEntry.hanziWord,
          gloss: activeEntry.gloss,
        };

  const firstGloss = activeMeaning?.gloss[0]?.trim() ?? ``;
  const primaryMeaningGloss = firstGloss.length === 0 ? null : firstGloss;

  const glossByHanzi = new Map<string, string>(
    (dictionaryEntries ?? []).map((entry) => [
      entry.hanzi,
      entry.gloss[0] ?? ``,
    ]),
  );

  const bottomCaption =
    mnemonicDecompositionComponents != null &&
    mnemonicDecompositionComponents.length > 0
      ? `Using the components of a character as cues helps build cognitive connections, so the meaning is easier to remember.`
      : undefined;

  return {
    mnemonicDecompositionComponents,
    glossByHanzi,
    activeMeaning,
    primaryMeaningGloss,
    bottomCaption,
  };
}
