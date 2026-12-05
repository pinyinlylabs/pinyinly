// @vitest-environment happy-dom

import { fireEvent, render, screen } from "@testing-library/react";
import type { HanziCharacter } from "#data/model.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LibraryHanziCharacterStructure } from "#client/ui/LibraryHanziCharacterStructure.tsx";

const {
  useLibraryHanziCharacterDecompositionComponentsMock,
  useLibraryHanziCharacterStrokesMock,
} = vi.hoisted(() => ({
  useLibraryHanziCharacterDecompositionComponentsMock: vi.fn(),
  useLibraryHanziCharacterStrokesMock: vi.fn(),
}));

vi.mock(
  `#client/ui/hooks/useLibraryHanziCharacterDecompositionComponents.ts`,
  () => ({
    useLibraryHanziCharacterDecompositionComponents:
      useLibraryHanziCharacterDecompositionComponentsMock,
  }),
);

vi.mock(`#client/ui/LibraryHanziCharacterDecompositionComponents.tsx`, () => ({
  LibraryHanziCharacterDecompositionComponentsContent: ({
    hanzi,
  }: {
    hanzi: HanziCharacter;
  }) => <div data-testid="components-content">Components for {hanzi}</div>,
}));

vi.mock(`#client/ui/hooks/useLibraryHanziCharacterStrokes.ts`, () => ({
  useLibraryHanziCharacterStrokes: useLibraryHanziCharacterStrokesMock,
}));

vi.mock(`#client/ui/LibraryHanziCharacterStrokes.tsx`, () => ({
  LibraryHanziCharacterStrokesContent: ({
    hanzi,
  }: {
    hanzi: HanziCharacter;
  }) => <div data-testid="strokes-content">Strokes for {hanzi}</div>,
}));

const hanzi = `啤` as HanziCharacter;

const mockComponentsData = {
  sortedDecompositionComponents: [],
  primaryGlossByHanzi: new Map<string, string>(),
  showStrokeConformance: false,
  hasVariantComponents: false,
};

const mockStrokesData = {
  strokeTypes: [],
  strokePaths: [],
  medianPaths: undefined,
};

describe(`LibraryHanziCharacterStructure`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test(`renders tabbed Character breakdown box with Components active by default when both exist`, () => {
    useLibraryHanziCharacterDecompositionComponentsMock.mockReturnValue(
      mockComponentsData,
    );
    useLibraryHanziCharacterStrokesMock.mockReturnValue(mockStrokesData);

    render(<LibraryHanziCharacterStructure hanzi={hanzi} />);

    expect(screen.getByText(`Character breakdown`)).toBeInTheDocument();
    expect(screen.getByRole(`tablist`)).toBeInTheDocument();

    const componentsTab = screen.getByRole(`tab`, { name: `Components` });
    const strokesTab = screen.getByRole(`tab`, { name: `Strokes` });
    expect(componentsTab).toHaveAttribute(`aria-selected`, `true`);
    expect(strokesTab).toHaveAttribute(`aria-selected`, `false`);

    expect(screen.getByTestId(`components-content`)).toBeInTheDocument();
    expect(screen.queryByTestId(`strokes-content`)).not.toBeInTheDocument();

    fireEvent.click(strokesTab);

    expect(componentsTab).toHaveAttribute(`aria-selected`, `false`);
    expect(strokesTab).toHaveAttribute(`aria-selected`, `true`);
    expect(screen.queryByTestId(`components-content`)).not.toBeInTheDocument();
    expect(screen.getByTestId(`strokes-content`)).toBeInTheDocument();
  });

  test(`falls back to untabbed Character components box when strokes are missing`, () => {
    useLibraryHanziCharacterDecompositionComponentsMock.mockReturnValue(
      mockComponentsData,
    );
    useLibraryHanziCharacterStrokesMock.mockReturnValue(null);

    render(<LibraryHanziCharacterStructure hanzi={hanzi} />);

    expect(screen.queryByRole(`tablist`)).not.toBeInTheDocument();
    expect(screen.getByText(`Character components`)).toBeInTheDocument();
    expect(screen.getByTestId(`components-content`)).toBeInTheDocument();
  });

  test(`falls back to untabbed Strokes box when components are missing`, () => {
    useLibraryHanziCharacterDecompositionComponentsMock.mockReturnValue(null);
    useLibraryHanziCharacterStrokesMock.mockReturnValue(mockStrokesData);

    render(<LibraryHanziCharacterStructure hanzi={hanzi} />);

    expect(screen.queryByRole(`tablist`)).not.toBeInTheDocument();
    expect(screen.getByText(`Strokes`)).toBeInTheDocument();
    expect(screen.getByTestId(`strokes-content`)).toBeInTheDocument();
  });

  test(`renders nothing when neither components nor strokes exist`, () => {
    useLibraryHanziCharacterDecompositionComponentsMock.mockReturnValue(null);
    useLibraryHanziCharacterStrokesMock.mockReturnValue(null);

    const { container } = render(
      <LibraryHanziCharacterStructure hanzi={hanzi} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
