// @vitest-environment happy-dom

import { fireEvent, render, screen } from "@testing-library/react";
import { use, useState } from "react";
import type { PropsWithChildren } from "react";
import type { HanziCharacter, HanziWord, PinyinUnit } from "#data/model.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LibraryHanziCharacterHowToRemember } from "#client/ui/LibraryHanziCharacterHowToRemember.tsx";
import { LibraryPageEditModeContext } from "#client/ui/LibraryPageEditModeContext.ts";

const {
  useLibraryHanziCharacterMeaningMock,
  useLibraryHanziCharacterPronunciationMock,
} = vi.hoisted(() => ({
  useLibraryHanziCharacterMeaningMock: vi.fn(),
  useLibraryHanziCharacterPronunciationMock: vi.fn(),
}));

vi.mock(`#client/ui/hooks/useLibraryHanziCharacterMeaning.ts`, () => ({
  useLibraryHanziCharacterMeaning: useLibraryHanziCharacterMeaningMock,
}));

vi.mock(`#client/ui/LibraryHanziCharacterMeaning.tsx`, () => ({
  LibraryHanziCharacterMeaningContent: ({
    hanzi,
    isEditMode,
  }: {
    hanzi: HanziCharacter;
    isEditMode: boolean;
  }) => (
    <div data-testid="meaning-content">
      Meaning for {hanzi} ({isEditMode ? `editing` : `readonly`})
    </div>
  ),
}));

vi.mock(`#client/ui/hooks/useLibraryHanziCharacterPronunciation.ts`, () => ({
  useLibraryHanziCharacterPronunciation:
    useLibraryHanziCharacterPronunciationMock,
}));

vi.mock(`#client/ui/LibraryHanziCharacterPronunciation.tsx`, () => ({
  LibraryHanziCharacterPronunciationContent: ({
    hanziWord,
    isEditMode,
  }: {
    hanziWord: HanziWord;
    isEditMode: boolean;
  }) => (
    <div data-testid="pronunciation-content">
      Pronunciation for {hanziWord} ({isEditMode ? `editing` : `readonly`})
    </div>
  ),
}));

const hanzi = `件` as HanziCharacter;
const hanziWord = `件|jian4` as HanziWord;
const pinyinUnit = `jiàn` as PinyinUnit;

const mockMeaningData = {
  mnemonicDecompositionComponents: undefined,
  glossByHanzi: new Map<string, string>(),
  activeMeaning: {
    hanziWord,
    gloss: [`piece`],
  },
  primaryMeaningGloss: `piece`,
  bottomCaption: `Meaning bottom caption.`,
};

const mockPronunciationDataWithMnemonic = {
  hanziWord,
  pinyinUnit,
  showMnemonic: true,
  bottomCaption: `Pronunciation bottom caption.`,
};

const mockPronunciationDataWithoutMnemonic = {
  hanziWord,
  pinyinUnit,
  showMnemonic: false,
  bottomCaption: undefined,
};

function TestLibraryPageEditModeProvider({ children }: PropsWithChildren) {
  const [isEditMode, setIsEditMode] = useState(false);

  return (
    <LibraryPageEditModeContext.Provider
      value={{ isEditPageEnabled: true, isEditMode, setIsEditMode }}
    >
      {children}
    </LibraryPageEditModeContext.Provider>
  );
}

function EditModeToggle() {
  const libraryPageEditMode = use(LibraryPageEditModeContext);

  if (libraryPageEditMode == null) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => {
        libraryPageEditMode.setIsEditMode(!libraryPageEditMode.isEditMode);
      }}
    >
      Edit page
    </button>
  );
}

describe(`LibraryHanziCharacterHowToRemember`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test(`renders tabbed How to remember box with Meaning active by default and switches captions`, () => {
    useLibraryHanziCharacterMeaningMock.mockReturnValue(mockMeaningData);
    useLibraryHanziCharacterPronunciationMock.mockReturnValue(
      mockPronunciationDataWithMnemonic,
    );

    render(
      <LibraryHanziCharacterHowToRemember
        hanzi={hanzi}
        hanziWord={hanziWord}
      />,
    );

    expect(useLibraryHanziCharacterMeaningMock).toHaveBeenCalledWith(
      hanzi,
      hanziWord,
    );
    expect(screen.getByText(`How to remember`)).toBeInTheDocument();
    expect(screen.getByRole(`tablist`)).toBeInTheDocument();

    const meaningTab = screen.getByRole(`tab`, { name: `Meaning` });
    const pronunciationTab = screen.getByRole(`tab`, {
      name: `Pronunciation`,
    });
    expect(meaningTab).toHaveAttribute(`aria-selected`, `true`);
    expect(pronunciationTab).toHaveAttribute(`aria-selected`, `false`);

    expect(screen.getByTestId(`meaning-content`)).toBeInTheDocument();
    expect(screen.getByText(`Meaning bottom caption.`)).toBeInTheDocument();
    expect(
      screen.queryByTestId(`pronunciation-content`),
    ).not.toBeInTheDocument();

    fireEvent.click(pronunciationTab);

    expect(meaningTab).toHaveAttribute(`aria-selected`, `false`);
    expect(pronunciationTab).toHaveAttribute(`aria-selected`, `true`);
    expect(screen.queryByTestId(`meaning-content`)).not.toBeInTheDocument();
    expect(screen.getByTestId(`pronunciation-content`)).toBeInTheDocument();
    expect(
      screen.getByText(`Pronunciation bottom caption.`),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(`Meaning bottom caption.`),
    ).not.toBeInTheDocument();
  });

  test(`handles per-tab edit mode visibility and exits edit mode on tab switch`, () => {
    useLibraryHanziCharacterMeaningMock.mockReturnValue(mockMeaningData);
    useLibraryHanziCharacterPronunciationMock.mockReturnValue(
      mockPronunciationDataWithoutMnemonic,
    );

    render(
      <TestLibraryPageEditModeProvider>
        <EditModeToggle />
        <LibraryHanziCharacterHowToRemember
          hanzi={hanzi}
          hanziWord={hanziWord}
        />
      </TestLibraryPageEditModeProvider>,
    );

    fireEvent.click(screen.getByText(`Edit page`));
    fireEvent.click(screen.getByText(`Edit`));

    expect(screen.getByTestId(`meaning-content`)).toHaveTextContent(
      `Meaning for 件 (editing)`,
    );

    fireEvent.click(screen.getByRole(`tab`, { name: `Pronunciation` }));
    expect(screen.queryByText(`Edit`)).not.toBeInTheDocument();
    expect(screen.queryByText(`Done`)).not.toBeInTheDocument();
    expect(screen.getByTestId(`pronunciation-content`)).toHaveTextContent(
      `Pronunciation for 件|jian4 (readonly)`,
    );

    fireEvent.click(screen.getByRole(`tab`, { name: `Meaning` }));
    expect(screen.getByTestId(`meaning-content`)).toHaveTextContent(
      `Meaning for 件 (readonly)`,
    );
  });

  test(`falls back to untabbed Recognize the meaning box when pronunciation is missing`, () => {
    useLibraryHanziCharacterMeaningMock.mockReturnValue(mockMeaningData);
    useLibraryHanziCharacterPronunciationMock.mockReturnValue(null);

    render(
      <LibraryHanziCharacterHowToRemember
        hanzi={hanzi}
        hanziWord={hanziWord}
      />,
    );

    expect(screen.queryByRole(`tablist`)).not.toBeInTheDocument();
    expect(screen.getByText(`Recognize the meaning`)).toBeInTheDocument();
    expect(screen.getByTestId(`meaning-content`)).toBeInTheDocument();
  });
});
