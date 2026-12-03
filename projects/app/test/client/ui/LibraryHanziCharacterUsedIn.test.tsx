// @vitest-environment happy-dom

import { fireEvent, render, screen } from "@testing-library/react";
import type { CompactWordRowsEntry } from "#client/ui/CompactWordRows.tsx";
import type { HanziCharacter } from "#data/model.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LibraryHanziCharacterUsedIn } from "#client/ui/LibraryHanziCharacterUsedIn.tsx";

const {
  useLibraryHanziCharacterUsedInCharactersMock,
  useLibraryHanziCharacterUsedInWordsMock,
} = vi.hoisted(() => ({
  useLibraryHanziCharacterUsedInCharactersMock: vi.fn(),
  useLibraryHanziCharacterUsedInWordsMock: vi.fn(),
}));

vi.mock(`#client/ui/hooks/useLibraryHanziCharacterUsedInCharacters.ts`, () => ({
  useLibraryHanziCharacterUsedInCharacters:
    useLibraryHanziCharacterUsedInCharactersMock,
}));

vi.mock(`#client/ui/hooks/useLibraryHanziCharacterUsedInWords.ts`, () => ({
  useLibraryHanziCharacterUsedInWords: useLibraryHanziCharacterUsedInWordsMock,
}));

vi.mock(`#client/ui/CompactWordRows.tsx`, () => ({
  CompactWordRows: ({
    dictionaryEntries,
  }: {
    dictionaryEntries: readonly CompactWordRowsEntry[];
  }) => (
    <div data-testid="compact-word-rows">
      {dictionaryEntries.map((entry) => entry.hanzi).join(`,`)}
    </div>
  ),
}));

const hanzi = `人` as HanziCharacter;

const mockCharacters = [
  { hanzi: `个` },
  { hanzi: `从` },
] as unknown as readonly CompactWordRowsEntry[];
const mockWords = [
  { hanzi: `别人` },
  { hanzi: `女人` },
] as unknown as readonly CompactWordRowsEntry[];

describe(`LibraryHanziCharacterUsedIn`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test(`renders tabbed Used in box with Characters active by default when both exist`, () => {
    useLibraryHanziCharacterUsedInCharactersMock.mockReturnValue(
      mockCharacters,
    );
    useLibraryHanziCharacterUsedInWordsMock.mockReturnValue(mockWords);

    render(<LibraryHanziCharacterUsedIn hanzi={hanzi} />);

    expect(screen.getByText(`Used in`)).toBeInTheDocument();
    expect(screen.getByRole(`tablist`)).toBeInTheDocument();

    const charactersTab = screen.getByRole(`tab`, { name: `Characters` });
    const wordsTab = screen.getByRole(`tab`, { name: `Words` });
    expect(charactersTab).toHaveAttribute(`aria-selected`, `true`);
    expect(wordsTab).toHaveAttribute(`aria-selected`, `false`);
    expect(screen.getByTestId(`compact-word-rows`)).toHaveTextContent(`个,从`);

    fireEvent.click(wordsTab);

    expect(charactersTab).toHaveAttribute(`aria-selected`, `false`);
    expect(wordsTab).toHaveAttribute(`aria-selected`, `true`);
    expect(screen.getByTestId(`compact-word-rows`)).toHaveTextContent(
      `别人,女人`,
    );
  });

  test(`falls back to untabbed Used in characters box when words are empty`, () => {
    useLibraryHanziCharacterUsedInCharactersMock.mockReturnValue(
      mockCharacters,
    );
    useLibraryHanziCharacterUsedInWordsMock.mockReturnValue([]);

    render(<LibraryHanziCharacterUsedIn hanzi={hanzi} />);

    expect(screen.queryByRole(`tablist`)).not.toBeInTheDocument();
    expect(screen.getByText(`Used in characters`)).toBeInTheDocument();
    expect(screen.getByTestId(`compact-word-rows`)).toHaveTextContent(`个,从`);
  });

  test(`falls back to untabbed Used in words box when characters are empty`, () => {
    useLibraryHanziCharacterUsedInCharactersMock.mockReturnValue([]);
    useLibraryHanziCharacterUsedInWordsMock.mockReturnValue(mockWords);

    render(<LibraryHanziCharacterUsedIn hanzi={hanzi} />);

    expect(screen.queryByRole(`tablist`)).not.toBeInTheDocument();
    expect(screen.getByText(`Used in words`)).toBeInTheDocument();
    expect(screen.getByTestId(`compact-word-rows`)).toHaveTextContent(
      `别人,女人`,
    );
  });

  test(`renders nothing when both characters and words are empty`, () => {
    useLibraryHanziCharacterUsedInCharactersMock.mockReturnValue([]);
    useLibraryHanziCharacterUsedInWordsMock.mockReturnValue([]);

    const { container } = render(<LibraryHanziCharacterUsedIn hanzi={hanzi} />);

    expect(container).toBeEmptyDOMElement();
  });
});
