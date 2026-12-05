// @vitest-environment happy-dom

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LibraryHanziCharacterStrokes } from "#client/ui/LibraryHanziCharacterStrokes.tsx";
import { hanziCharacterSchema } from "#data/model.ts";

const { useQueryMock } = vi.hoisted(() => ({
  useQueryMock: vi.fn(),
}));

vi.mock(`@tanstack/react-query`, async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();

  return {
    ...actual,
    useQuery: useQueryMock,
  };
});

vi.mock(`#client/ui/HanziGraphic.tsx`, () => ({
  HanziGraphic: ({
    bgSvgPaths,
    fgSvgPaths,
    fgSvgPathsMedians,
    autoPlay,
    accessibilityLabel,
    animateAccessibilityLabel,
    replayAccessibilityLabel,
  }: {
    bgSvgPaths?: string[];
    fgSvgPaths?: string[];
    fgSvgPathsMedians?: string[];
    autoPlay?: boolean;
    accessibilityLabel?: string;
    animateAccessibilityLabel?: string;
    replayAccessibilityLabel?: string;
  }) => (
    <div
      role="img"
      aria-label={accessibilityLabel}
      data-bg={JSON.stringify(bgSvgPaths ?? [])}
      data-fg={JSON.stringify(fgSvgPaths ?? [])}
      data-medians={
        fgSvgPathsMedians == null
          ? undefined
          : JSON.stringify(fgSvgPathsMedians)
      }
      data-auto-play={autoPlay == null ? undefined : String(autoPlay)}
      data-animate-label={animateAccessibilityLabel}
      data-replay-label={replayAccessibilityLabel}
    />
  ),
}));

const hanzi = hanziCharacterSchema.parse(`马`);
const strokes = [`M 0 0 L 10 0`, `M 10 0 L 10 10`, `M 0 10 L 10 10`];
const medians = [`M 1 1 L 9 1`, `M 9 1 L 9 9`, `M 1 9 L 9 9`];
const strokeTypes = `hz,szzg,h`;

function mockQueries({
  libraryPayload,
  svgData,
}: {
  libraryPayload: unknown;
  svgData: unknown;
}) {
  useQueryMock.mockImplementation((options: { queryKey?: unknown[] }) => {
    const key = options.queryKey?.[0];
    if (key === `libraryPayload`) {
      return { data: libraryPayload };
    }
    if (key === `hanziSvgPaths`) {
      return { data: svgData };
    }
    return { data: null };
  });
}

describe(`LibraryHanziCharacterStrokes`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test(`renders nothing when library payload or strokeTypes is missing`, () => {
    mockQueries({
      libraryPayload: null,
      svgData: { strokes, medians },
    });

    const { container, rerender } = render(
      <LibraryHanziCharacterStrokes hanzi={hanzi} />,
    );
    expect(container).toBeEmptyDOMElement();

    mockQueries({
      libraryPayload: { visuallySimilar: [] },
      svgData: { strokes, medians },
    });
    rerender(<LibraryHanziCharacterStrokes hanzi={hanzi} />);
    expect(container).toBeEmptyDOMElement();
  });

  test(`renders nothing when SVG strokes are missing or length mismatches strokeTypes`, () => {
    mockQueries({
      libraryPayload: { strokeTypes },
      svgData: null,
    });

    const { container, rerender } = render(
      <LibraryHanziCharacterStrokes hanzi={hanzi} />,
    );
    expect(container).toBeEmptyDOMElement();

    mockQueries({
      libraryPayload: { strokeTypes },
      svgData: { strokes: strokes.slice(0, 2), medians: medians.slice(0, 2) },
    });
    rerender(<LibraryHanziCharacterStrokes hanzi={hanzi} />);
    expect(container).toBeEmptyDOMElement();
  });

  test(`renders strokes with Unicode stroke labels and single-stroke highlights`, () => {
    mockQueries({
      libraryPayload: { strokeTypes },
      svgData: { strokes, medians },
    });

    render(<LibraryHanziCharacterStrokes hanzi={hanzi} />);

    expect(screen.getByText(`Strokes`)).toBeInTheDocument();
    expect(screen.queryByText(`1`)).not.toBeInTheDocument();
    expect(screen.queryByText(`2`)).not.toBeInTheDocument();
    expect(screen.queryByText(`3`)).not.toBeInTheDocument();

    expect(screen.queryByText(`横折`)).not.toBeInTheDocument();
    expect(screen.queryByText(`héng zhé`)).not.toBeInTheDocument();
    expect(screen.queryByText(`竖折折钩`)).not.toBeInTheDocument();
    expect(screen.queryByText(`shù zhé zhé gōu`)).not.toBeInTheDocument();
    expect(screen.queryByText(`横`)).not.toBeInTheDocument();
    expect(screen.queryByText(`héng`)).not.toBeInTheDocument();

    expect(screen.getByText(`㇕`)).toHaveAttribute(
      `aria-label`,
      `横折 (héng zhé)`,
    );
    expect(screen.getByText(`㇉`)).toHaveAttribute(
      `aria-label`,
      `竖折折钩 (shù zhé zhé gōu)`,
    );
    expect(screen.getByText(`㇐`)).toHaveAttribute(`aria-label`, `横 (héng)`);

    const graphics = screen.getAllByRole(`img`);
    expect(graphics).toHaveLength(3);
    expect(graphics[0]).toHaveAttribute(
      `aria-label`,
      `Stroke 1 of ${hanzi}: 横折 (héng zhé)`,
    );
    expect(graphics[0]).toHaveAttribute(`data-bg`, JSON.stringify(strokes));
    expect(graphics[0]).toHaveAttribute(
      `data-fg`,
      JSON.stringify([strokes[0]]),
    );
    expect(graphics[1]).toHaveAttribute(
      `data-fg`,
      JSON.stringify([strokes[1]]),
    );
    expect(graphics[2]).toHaveAttribute(
      `data-fg`,
      JSON.stringify([strokes[2]]),
    );
  });

  test(`delegates tap-to-animate playback to HanziGraphic without wrapping tile labels in a button`, () => {
    mockQueries({
      libraryPayload: { strokeTypes },
      svgData: { strokes, medians },
    });

    render(<LibraryHanziCharacterStrokes hanzi={hanzi} />);

    expect(screen.queryAllByRole(`button`)).toHaveLength(0);

    const graphics = screen.getAllByRole(`img`);
    expect(graphics).toHaveLength(3);
    for (const [index, graphic] of graphics.entries()) {
      expect(graphic).toHaveAttribute(`data-auto-play`, `false`);
      expect(graphic).toHaveAttribute(
        `data-medians`,
        JSON.stringify([medians[index]]),
      );
      expect(graphic).toHaveAttribute(
        `data-animate-label`,
        `Animate stroke ${index + 1} of ${hanzi}`,
      );
      expect(graphic).toHaveAttribute(
        `data-replay-label`,
        `Replay stroke ${index + 1} of ${hanzi}`,
      );
    }
  });

  test(`omits median paths when medians are absent`, () => {
    mockQueries({
      libraryPayload: { strokeTypes },
      svgData: { strokes },
    });

    render(<LibraryHanziCharacterStrokes hanzi={hanzi} />);

    expect(screen.queryAllByRole(`button`)).toHaveLength(0);
    const graphics = screen.getAllByRole(`img`);
    expect(graphics).toHaveLength(3);
    for (const graphic of graphics) {
      expect(graphic).not.toHaveAttribute(`data-medians`);
    }
  });
});
