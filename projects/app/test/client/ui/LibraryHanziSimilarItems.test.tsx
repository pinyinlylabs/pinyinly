// @vitest-environment happy-dom

import { fireEvent, render, screen } from "@testing-library/react";
import type { CompactWordRowsEntry } from "#client/ui/CompactWordRows.tsx";
import type { HanziText } from "#data/model.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LibraryHanziSimilarItems } from "#client/ui/LibraryHanziSimilarItems.tsx";

const {
  useLibraryHanziRelatedMeaningsMock,
  useLibraryHanziCharacterLooksSimilarToMock,
  useLibraryHanziSamePronunciationMock,
} = vi.hoisted(() => ({
  useLibraryHanziRelatedMeaningsMock: vi.fn(),
  useLibraryHanziCharacterLooksSimilarToMock: vi.fn(),
  useLibraryHanziSamePronunciationMock: vi.fn(),
}));

vi.mock(`#client/ui/hooks/useLibraryHanziRelatedMeanings.ts`, () => ({
  useLibraryHanziRelatedMeanings: useLibraryHanziRelatedMeaningsMock,
}));

vi.mock(`#client/ui/hooks/useLibraryHanziCharacterLooksSimilarTo.ts`, () => ({
  useLibraryHanziCharacterLooksSimilarTo:
    useLibraryHanziCharacterLooksSimilarToMock,
}));

vi.mock(`#client/ui/hooks/useLibraryHanziSamePronunciation.ts`, () => ({
  useLibraryHanziSamePronunciation: useLibraryHanziSamePronunciationMock,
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

const charHanzi = `人` as HanziText;
const wordHanzi = `高兴` as HanziText;

const mockMeaning = [
  { hanzi: `者` },
] as unknown as readonly CompactWordRowsEntry[];
const mockVisually = [
  { hanzi: `入` },
] as unknown as readonly CompactWordRowsEntry[];
const mockPronunciation = [
  { hanzi: `亻` },
] as unknown as readonly CompactWordRowsEntry[];

describe(`LibraryHanziSimilarItems`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test(`renders 3-tab Similar items box for character when all three categories exist`, () => {
    useLibraryHanziRelatedMeaningsMock.mockReturnValue(mockMeaning);
    useLibraryHanziCharacterLooksSimilarToMock.mockReturnValue(mockVisually);
    useLibraryHanziSamePronunciationMock.mockReturnValue(mockPronunciation);

    render(<LibraryHanziSimilarItems hanzi={charHanzi} />);

    expect(useLibraryHanziCharacterLooksSimilarToMock).toHaveBeenCalledWith(
      charHanzi,
    );
    expect(screen.getByText(`Similar items`)).toBeInTheDocument();
    expect(screen.getByRole(`tablist`)).toBeInTheDocument();

    const meaningTab = screen.getByRole(`tab`, { name: `Meaning` });
    const visuallyTab = screen.getByRole(`tab`, { name: `Visually` });
    const pronunciationTab = screen.getByRole(`tab`, {
      name: `Pronunciation`,
    });
    expect(meaningTab).toHaveAttribute(`aria-selected`, `true`);
    expect(screen.getByTestId(`compact-word-rows`)).toHaveTextContent(`者`);

    fireEvent.click(visuallyTab);
    expect(visuallyTab).toHaveAttribute(`aria-selected`, `true`);
    expect(screen.getByTestId(`compact-word-rows`)).toHaveTextContent(`入`);

    fireEvent.click(pronunciationTab);
    expect(pronunciationTab).toHaveAttribute(`aria-selected`, `true`);
    expect(screen.getByTestId(`compact-word-rows`)).toHaveTextContent(`亻`);
  });

  test(`renders 2-tab Similar items box for multi-character word and passes null for visually similar`, () => {
    useLibraryHanziRelatedMeaningsMock.mockReturnValue(mockMeaning);
    useLibraryHanziCharacterLooksSimilarToMock.mockReturnValue([]);
    useLibraryHanziSamePronunciationMock.mockReturnValue(mockPronunciation);

    render(<LibraryHanziSimilarItems hanzi={wordHanzi} />);

    expect(useLibraryHanziCharacterLooksSimilarToMock).toHaveBeenCalledWith(
      null,
    );
    expect(screen.getByText(`Similar items`)).toBeInTheDocument();
    expect(screen.getByRole(`tab`, { name: `Meaning` })).toBeInTheDocument();
    expect(
      screen.queryByRole(`tab`, { name: `Visually` }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole(`tab`, { name: `Pronunciation` }),
    ).toBeInTheDocument();
  });

  test(`falls back to standalone title when only one category has entries`, () => {
    useLibraryHanziRelatedMeaningsMock.mockReturnValue([]);
    useLibraryHanziCharacterLooksSimilarToMock.mockReturnValue(mockVisually);
    useLibraryHanziSamePronunciationMock.mockReturnValue([]);

    render(<LibraryHanziSimilarItems hanzi={charHanzi} />);

    expect(screen.queryByRole(`tablist`)).not.toBeInTheDocument();
    expect(screen.getByText(`Looks similar to`)).toBeInTheDocument();
    expect(screen.getByTestId(`compact-word-rows`)).toHaveTextContent(`入`);
  });

  test(`renders nothing when all three categories are empty`, () => {
    useLibraryHanziRelatedMeaningsMock.mockReturnValue([]);
    useLibraryHanziCharacterLooksSimilarToMock.mockReturnValue([]);
    useLibraryHanziSamePronunciationMock.mockReturnValue([]);

    const { container } = render(
      <LibraryHanziSimilarItems hanzi={charHanzi} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
