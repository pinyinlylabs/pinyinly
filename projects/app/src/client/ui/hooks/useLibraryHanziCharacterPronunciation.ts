import { getSharedPrimaryPronunciation } from "@/client/ui/LibraryHanziCharacterPronunciation.utils";
import type { HanziCharacter, HanziWord, PinyinUnit } from "@/data/model";
import { soundMnemonicsUserToggleSetting } from "@/data/userSettings";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./useDb";
import { useUserSettingToggle } from "./useUserSettingToggle";

export interface LibraryHanziCharacterPronunciationData {
  hanziWord: HanziWord;
  pinyinUnit: PinyinUnit;
  showMnemonic: boolean;
  bottomCaption: string | undefined;
}

export function useLibraryHanziCharacterPronunciation(
  hanzi: HanziCharacter,
  hanziWord: HanziWord | null,
): LibraryHanziCharacterPronunciationData | null {
  const db = useDb();
  const { isEnabled: showMnemonic } = useUserSettingToggle(
    soundMnemonicsUserToggleSetting,
  );
  const { data: meanings } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => eq(entry.hanzi, hanzi))
        .orderBy(({ entry }) => entry.freq, {
          direction: `desc`,
          nulls: `last`,
        })
        .orderBy(({ entry }) => entry.hskSortKey, `asc`)
        .orderBy(({ entry }) => entry.hanziWord, `asc`)
        .select(({ entry }) => ({
          hanziWord: entry.hanziWord,
          freq: entry.freq,
          gloss: entry.gloss,
          pos: entry.pos,
          pinyin: entry.pinyin,
        })),
  });
  const pronunciation = getSharedPrimaryPronunciation(meanings, hanziWord);

  if (pronunciation == null) {
    return null;
  }

  return {
    hanziWord: pronunciation.hanziWord,
    pinyinUnit: pronunciation.pinyinUnit,
    showMnemonic,
    bottomCaption: showMnemonic
      ? `Using a story can create a memorable association between the meaning and the pronunciation that you can use until you’ve memorized it.`
      : undefined,
  };
}
