import { isHanziCharacter } from "@/data/hanzi";
import type { HanziText } from "@/data/model";
import { eq, useLiveQuery } from "@tanstack/react-db";
import type { HskLevelEntry } from "@/client/ui/HskLozengeWithTooltip.utils";
import { useDb } from "./useDb";

export function useLibraryHanziHskEntries(
  hanzi: HanziText,
): readonly HskLevelEntry[] {
  const db = useDb();
  const { data: dictionaryEntries } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => eq(entry.hanzi, hanzi)),
  });

  const { data: characterData } = useLiveQuery({
    query: (q) => {
      if (!isHanziCharacter(hanzi)) {
        return null;
      }

      return q
        .from({ character: db.characterCollection })
        .where(({ character }) => eq(character.hanzi, hanzi))
        .findOne();
    },
  });

  const hasDictionaryHsk = dictionaryEntries.some(
    (entry) => entry.hsk != null || entry.hskFirstAppearance != null,
  );

  if (
    !hasDictionaryHsk &&
    isHanziCharacter(hanzi) &&
    characterData?.hskFirstAppearance != null
  ) {
    return [
      ...dictionaryEntries,
      { hskFirstAppearance: characterData.hskFirstAppearance },
    ];
  }

  return dictionaryEntries;
}
