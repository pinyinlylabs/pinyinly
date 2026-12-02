// @vitest-environment happy-dom

import { render, screen } from "@testing-library/react";
import type {
  HanziCharacter,
  MnemonicHanziComponent,
  StrokeSpecString,
} from "#data/model.ts";
import { characterStrokeConformanceUserToggleSetting } from "#data/userSettings.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LibraryHanziCharacterMeaningBreakdown } from "#client/ui/LibraryHanziCharacterMeaningBreakdown.tsx";

const { hanziStrokesAnimatedTileMock, useQueryMock, useUserSettingToggleMock } =
  vi.hoisted(() => ({
    hanziStrokesAnimatedTileMock: vi.fn(),
    useQueryMock: vi.fn(),
    useUserSettingToggleMock: vi.fn(),
  }));

vi.mock(`@tanstack/react-query`, async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();

  return {
    ...actual,
    useQuery: useQueryMock,
  };
});

vi.mock(`#client/ui/hooks/useUserSettingToggle.ts`, () => ({
  useUserSettingToggle: useUserSettingToggleMock,
}));

vi.mock(`#client/ui/HanziStrokesAnimatedTile.tsx`, () => ({
  HanziStrokesAnimatedTile: (props: Record<string, unknown>) => {
    hanziStrokesAnimatedTileMock(props);
    return <div data-testid="animated-tile" />;
  },
}));

const hanzi = `相` as HanziCharacter;
const componentHanzi = `木` as HanziCharacter;
const strokeSpec = `0-2` as StrokeSpecString;
const variantStrokeSpec = `2` as StrokeSpecString;

const hanziComponents: MnemonicHanziComponent[] = [
  {
    hanzi: componentHanzi,
    strokeSpec,
    variantStrokeSpec,
  },
];

const glossByHanzi = new Map<string, string>([[componentHanzi, `tree`]]);

function getComponentTileCalls() {
  return hanziStrokesAnimatedTileMock.mock.calls
    .map(([props]) => props as Record<string, unknown>)
    .filter((props) => props[`componentHanzi`] === componentHanzi);
}

describe(`LibraryHanziCharacterMeaningBreakdown`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useQueryMock.mockReturnValue({
      data: {
        strokes: [`M 0 0`, `M 1 1`, `M 2 2`],
      },
      isLoading: false,
    });
  });

  test(`hides variant strokes and legend when the experimental flag is disabled`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: false,
      isEnabled: false,
    });

    render(
      <LibraryHanziCharacterMeaningBreakdown
        hanzi={hanzi}
        primaryMeaningGloss="each other"
        hanziComponents={hanziComponents}
        glossByHanzi={glossByHanzi}
      />,
    );

    expect(useUserSettingToggleMock).toHaveBeenCalledWith(
      characterStrokeConformanceUserToggleSetting,
    );
    expect(getComponentTileCalls()).toHaveLength(1);
    expect(
      getComponentTileCalls()[0]?.[`componentVariantStrokeSpec`],
    ).toBeNull();
    expect(
      screen.queryByText(
        `Highlighted strokes differ from the standalone component.`,
      ),
    ).not.toBeInTheDocument();
  });

  test(`hides variant strokes and legend while the experimental flag is loading`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: true,
      isEnabled: true,
    });

    render(
      <LibraryHanziCharacterMeaningBreakdown
        hanzi={hanzi}
        primaryMeaningGloss="each other"
        hanziComponents={hanziComponents}
        glossByHanzi={glossByHanzi}
      />,
    );

    expect(getComponentTileCalls()).toHaveLength(1);
    expect(
      getComponentTileCalls()[0]?.[`componentVariantStrokeSpec`],
    ).toBeNull();
    expect(
      screen.queryByText(
        `Highlighted strokes differ from the standalone component.`,
      ),
    ).not.toBeInTheDocument();
  });

  test(`shows variant strokes and legend when the experimental flag is enabled`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: false,
      isEnabled: true,
    });

    render(
      <LibraryHanziCharacterMeaningBreakdown
        hanzi={hanzi}
        primaryMeaningGloss="each other"
        hanziComponents={hanziComponents}
        glossByHanzi={glossByHanzi}
      />,
    );

    expect(getComponentTileCalls()).toHaveLength(1);
    expect(getComponentTileCalls()[0]?.[`componentVariantStrokeSpec`]).toBe(
      variantStrokeSpec,
    );
    expect(
      screen.getByText(
        `Highlighted strokes differ from the standalone component.`,
      ),
    ).toBeInTheDocument();
  });
});
