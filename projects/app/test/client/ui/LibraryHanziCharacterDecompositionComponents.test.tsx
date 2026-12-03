// @vitest-environment happy-dom

import { render, screen } from "@testing-library/react";
import type { HanziCharacter, StrokeSpecString } from "#data/model.ts";
import { characterStrokeConformanceUserToggleSetting } from "#data/userSettings.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LibraryHanziCharacterDecompositionComponents } from "#client/ui/LibraryHanziCharacterDecompositionComponents.tsx";

const {
  deepDecomposeHanziWithStrokeSpecsMock,
  hanziStrokesAnimatedTileMock,
  useLiveQueryMock,
  useUserSettingToggleMock,
} = vi.hoisted(() => ({
  deepDecomposeHanziWithStrokeSpecsMock: vi.fn(),
  hanziStrokesAnimatedTileMock: vi.fn(),
  useLiveQueryMock: vi.fn(),
  useUserSettingToggleMock: vi.fn(),
}));

vi.mock(`@tanstack/react-db`, async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();

  return {
    ...actual,
    useLiveQuery: useLiveQueryMock,
  };
});

vi.mock(`#client/ui/hooks/useDb.ts`, () => ({
  useDb: () => ({
    characterDecompositionsCollection: {},
    dictionaryCollection: {},
  }),
}));

vi.mock(`#dictionary.ts`, async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();

  return {
    ...actual,
    deepDecomposeHanziWithStrokeSpecs: deepDecomposeHanziWithStrokeSpecsMock,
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

function getTileCalls() {
  return hanziStrokesAnimatedTileMock.mock.calls.map(
    ([props]) => props as Record<string, unknown>,
  );
}

describe(`LibraryHanziCharacterDecompositionComponents`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useLiveQueryMock.mockReturnValue({ data: [] });
    deepDecomposeHanziWithStrokeSpecsMock.mockReturnValue([
      {
        hanzi: componentHanzi,
        strokeSpec,
        variantStrokeSpec,
      },
    ]);
  });

  test(`hides variant strokes and legend when the experimental flag is disabled`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: false,
      isEnabled: false,
    });

    const { getByTestId } = render(
      <LibraryHanziCharacterDecompositionComponents hanzi={hanzi} />,
    );

    expect(useUserSettingToggleMock).toHaveBeenCalledWith(
      characterStrokeConformanceUserToggleSetting,
    );
    expect(getTileCalls()).toHaveLength(1);
    expect(getTileCalls()[0]?.[`variant`]).toBe(`compact`);
    expect(getTileCalls()[0]?.[`labelNumberOfLines`]).toBe(2);
    expect(getTileCalls()[0]?.[`componentVariantStrokeSpec`]).toBeNull();
    const tileWrapper = getByTestId(`animated-tile`).parentElement;
    expect(tileWrapper?.style.width).toBe(``);
    expect(tileWrapper?.style.minWidth).toBe(``);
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

    render(<LibraryHanziCharacterDecompositionComponents hanzi={hanzi} />);

    expect(getTileCalls()).toHaveLength(1);
    expect(getTileCalls()[0]?.[`variant`]).toBe(`compact`);
    expect(getTileCalls()[0]?.[`labelNumberOfLines`]).toBe(2);
    expect(getTileCalls()[0]?.[`componentVariantStrokeSpec`]).toBeNull();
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

    render(<LibraryHanziCharacterDecompositionComponents hanzi={hanzi} />);

    expect(getTileCalls()).toHaveLength(1);
    expect(getTileCalls()[0]?.[`componentVariantStrokeSpec`]).toBe(
      variantStrokeSpec,
    );
    expect(
      screen.getByText(
        `Highlighted strokes differ from the standalone component.`,
      ),
    ).toBeInTheDocument();
  });
});
