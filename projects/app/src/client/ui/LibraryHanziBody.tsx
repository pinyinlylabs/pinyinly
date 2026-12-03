import type { HanziText } from "@/data/model";
import { isHanziCharacter } from "@/data/hanzi";
import { LibraryHanziBodyCharacter } from "./LibraryHanziBodyCharacter";
import { LibraryHanziBodyWord } from "./LibraryHanziBodyWord";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useDb } from "./hooks/useDb";
import { LibraryHanziBodyCharacterMultipleMeanings } from "./LibraryHanziBodyCharacterMultipleMeanings";
import { LibraryPageEditModeProvider } from "./LibraryPageEditModeProvider";
import { useRecordLibraryPageView } from "./hooks/useRecordLibraryPageView";

export function LibraryHanziBody({
  hanzi,
  onModalDismiss,
}: {
  hanzi: HanziText;
  onModalDismiss?: () => void;
}) {
  useRecordLibraryPageView(hanzi);

  return (
    <LibraryPageEditModeProvider key={hanzi}>
      <LibraryHanziBodyContent hanzi={hanzi} onModalDismiss={onModalDismiss} />
    </LibraryPageEditModeProvider>
  );
}

function LibraryHanziBodyContent({
  hanzi,
  onModalDismiss,
}: {
  hanzi: HanziText;
  onModalDismiss?: () => void;
}) {
  const db = useDb();

  const { data: dictionaryEntries } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => eq(entry.hanzi, hanzi)),
  });

  if (isHanziCharacter(hanzi)) {
    if (dictionaryEntries.length < 2) {
      return (
        <LibraryHanziBodyCharacter
          hanzi={hanzi}
          onModalDismiss={onModalDismiss}
        />
      );
    }
    return (
      <LibraryHanziBodyCharacterMultipleMeanings
        hanzi={hanzi}
        onModalDismiss={onModalDismiss}
      />
    );
  }

  return <LibraryHanziBodyWord hanzi={hanzi} onModalDismiss={onModalDismiss} />;
}
