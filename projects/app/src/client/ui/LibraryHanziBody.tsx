import { meaningKeyFromHanziWord } from "@/dictionary";
import type { HanziText, HanziWord } from "@/data/model";
import { isHanziCharacter } from "@/data/hanzi";
import { LibraryHanziBodyCharacter } from "./LibraryHanziBodyCharacter";
import { LibraryHanziBodyWord } from "./LibraryHanziBodyWord";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useRouter } from "expo-router";
import { useDb } from "./hooks/useDb";
import { LibraryHanziBodyCharacterMultipleMeanings } from "./LibraryHanziBodyCharacterMultipleMeanings";
import { LibraryPageEditModeProvider } from "./LibraryPageEditModeProvider";
import { useRecordLibraryPageView } from "./hooks/useRecordLibraryPageView";
import { useLibraryNavigation } from "./LibraryNavigationContext";
import {
  libraryHanziWordHref,
  resolveSelectedHanziWord,
} from "./libraryRoutes";

export function LibraryHanziBody({
  hanzi,
  meaningKey = null,
}: {
  hanzi: HanziText;
  meaningKey?: string | null;
}) {
  useRecordLibraryPageView(hanzi);

  return (
    <LibraryPageEditModeProvider key={hanzi}>
      <LibraryHanziBodyContent hanzi={hanzi} meaningKey={meaningKey} />
    </LibraryPageEditModeProvider>
  );
}

function LibraryHanziBodyContent({
  hanzi,
  meaningKey,
}: {
  hanzi: HanziText;
  meaningKey: string | null;
}) {
  const db = useDb();
  const router = useRouter();
  const { presentation } = useLibraryNavigation();

  const { data: dictionaryEntries } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => eq(entry.hanzi, hanzi)),
  });

  const selectedHanziWord = resolveSelectedHanziWord(
    hanzi,
    meaningKey,
    dictionaryEntries,
  );

  function handleSelectHanziWord(nextHanziWord: HanziWord) {
    router.replace(
      libraryHanziWordHref(nextHanziWord, {
        modal: presentation === `modal`,
      }),
    );
  }

  if (isHanziCharacter(hanzi)) {
    if (dictionaryEntries.length < 2) {
      return (
        <LibraryHanziBodyCharacter
          hanzi={hanzi}
          meaningKey={
            selectedHanziWord == null
              ? null
              : meaningKeyFromHanziWord(selectedHanziWord)
          }
        />
      );
    }
    return (
      <LibraryHanziBodyCharacterMultipleMeanings
        hanzi={hanzi}
        hanziWord={selectedHanziWord}
        onHanziWordChanged={handleSelectHanziWord}
      />
    );
  }

  return (
    <LibraryHanziBodyWord
      hanzi={hanzi}
      selectedHanziWord={selectedHanziWord}
      onHanziWordSelected={
        dictionaryEntries.length > 1 ? handleSelectHanziWord : undefined
      }
    />
  );
}
