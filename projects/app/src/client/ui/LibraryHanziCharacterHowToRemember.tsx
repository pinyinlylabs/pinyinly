import type { HanziCharacter, HanziWord } from "@/data/model";
import { useState } from "react";
import { LibraryHanziCharacterMeaningContent } from "./LibraryHanziCharacterMeaning";
import { LibraryHanziCharacterPronunciationContent } from "./LibraryHanziCharacterPronunciation";
import type { LibraryTitledBoxTab } from "./LibraryTitledBox";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { useLibraryHanziCharacterMeaning } from "./hooks/useLibraryHanziCharacterMeaning";
import { useLibraryHanziCharacterPronunciation } from "./hooks/useLibraryHanziCharacterPronunciation";

export type LibraryHanziCharacterHowToRememberTabId =
  | `meaning`
  | `pronunciation`;

export function LibraryHanziCharacterHowToRemember({
  hanzi,
  hanziWord,
}: {
  hanzi: HanziCharacter;
  hanziWord: HanziWord | null;
}) {
  const [isMeaningEditMode, setIsMeaningEditMode] = useState(false);
  const [isPronunciationEditMode, setIsPronunciationEditMode] = useState(false);

  const meaningData = useLibraryHanziCharacterMeaning(hanzi, hanziWord);
  const pronunciationData = useLibraryHanziCharacterPronunciation(
    hanzi,
    hanziWord,
  );

  const tabs: LibraryTitledBoxTab<LibraryHanziCharacterHowToRememberTabId>[] = [
    {
      id: `meaning`,
      label: `Meaning`,
      standaloneTitle: `Recognize the meaning`,
      bottomCaption: meaningData.bottomCaption,
      onEditingChange: setIsMeaningEditMode,
      content: (
        <LibraryHanziCharacterMeaningContent
          hanzi={hanzi}
          isEditMode={isMeaningEditMode}
          {...meaningData}
        />
      ),
    },
  ];

  if (pronunciationData != null) {
    tabs.push({
      id: `pronunciation`,
      label: `Pronunciation`,
      standaloneTitle: `Remember the pronunciation`,
      bottomCaption: pronunciationData.bottomCaption,
      onEditingChange: pronunciationData.showMnemonic
        ? setIsPronunciationEditMode
        : undefined,
      content: (
        <LibraryHanziCharacterPronunciationContent
          hanziWord={pronunciationData.hanziWord}
          pinyinUnit={pronunciationData.pinyinUnit}
          isEditMode={isPronunciationEditMode}
          showMnemonic={pronunciationData.showMnemonic}
        />
      ),
    });
  }

  return (
    <LibraryTitledBox
      title="How to remember"
      className={hanziWord == null ? `opacity-50` : undefined}
      tabs={tabs}
    />
  );
}
