// @vitest-environment happy-dom

import { makeDb } from "#client/db.ts";
import { DbContext } from "#client/ui/contexts.ts";
import { LibraryHanziCharacterHeaderOverview } from "#client/ui/LibraryHanziCharacterHeaderOverview.tsx";
import { LibraryHanziCharacterMultipleMeaningsHeaderOverview } from "#client/ui/LibraryHanziCharacterMultipleMeaningsHeaderOverview.tsx";
import { LibraryHanziHskLozenges } from "#client/ui/LibraryHanziHskLozenges.tsx";
import { LibraryHanziWordHeaderOverview } from "#client/ui/LibraryHanziWordHeaderOverview.tsx";
import { RizzleProvider } from "#client/ui/RizzleProvider.tsx";
import { TrpcProvider } from "#client/ui/TrpcProvider.tsx";
import { useNewQueryClient } from "#client/ui/hooks/useNewQueryClient.ts";
import type { HanziCharacter, HanziText } from "#data/model.ts";
import type { Rizzle } from "#data/rizzleSchema.ts";
import {
  getUserHanziMeaningKeyParams,
  userHanziMeaningGlossSetting,
  userHanziMeaningPinyinSetting,
} from "#data/userSettings.ts";
import { testWithRizzle } from "#test/util/rizzleHelpers.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, expect, vi } from "vitest";

vi.mock(`expo-router`, () => ({
  useIsFocused: () => true,
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock(`#client/ui/HeaderProvider.tsx`, () => {
  function HeaderProvider({ children }: PropsWithChildren) {
    return <>{children}</>;
  }
  HeaderProvider.ScrollTrigger = () => null;
  HeaderProvider.ActionsPortal = ({ children }: PropsWithChildren) => (
    <>{children}</>
  );
  return { HeaderProvider };
});

vi.mock(`#client/ui/HanziStrokesAnimatedTile.tsx`, () => ({
  HanziStrokesAnimatedTile: () => <div data-testid="strokes-tile" />,
}));

vi.mock(`#client/ui/LibraryHanziMeaningsPanel.tsx`, () => ({
  LibraryHanziMeaningsPanel: () => <div data-testid="meanings-panel" />,
}));

vi.mock(`#client/ui/LibraryHanziBookmarkMenu.tsx`, () => ({
  LibraryHanziBookmarkMenu: () => (
    <button type="button" aria-label="More options">
      More options
    </button>
  ),
  LibraryHanziMeaningBookmarkButton: () => (
    <button type="button" aria-label="Bookmark">
      Bookmark
    </button>
  ),
}));

const test = testWithRizzle;

afterEach(() => {
  cleanup();
});

function providers(rizzle: Rizzle) {
  const db = makeDb(rizzle, {
    listPasskeys: async () => [],
  });
  return function Wrapper({ children }: PropsWithChildren) {
    const queryClient = useNewQueryClient();
    return (
      <TrpcProvider
        queryClient={queryClient}
        getServerSessionId={async () => null}
      >
        <QueryClientProvider client={queryClient}>
          <RizzleProvider.Context.Provider value={rizzle}>
            <DbContext.Provider value={db}>{children}</DbContext.Provider>
          </RizzleProvider.Context.Provider>
        </QueryClientProvider>
      </TrpcProvider>
    );
  };
}

test(`renders single HSK level for character with one HSK level`, async ({
  rizzle,
}) => {
  render(<LibraryHanziHskLozenges hanzi={`束` as HanziText} />, {
    wrapper: providers(rizzle),
  });

  await waitFor(() => {
    expect(screen.getByText(`HSK 3`)).toBeInTheDocument();
  });
});

test(`renders minimum HSK level with + suffix when character also appears at higher level`, async ({
  rizzle,
}) => {
  render(<LibraryHanziHskLozenges hanzi={`立` as HanziText} />, {
    wrapper: providers(rizzle),
  });

  await waitFor(() => {
    expect(screen.getByText(`HSK 3+`)).toBeInTheDocument();
  });
});

test(`falls back to characterCollection hskFirstAppearance when character has no standalone dictionary entry`, async ({
  rizzle,
}) => {
  render(<LibraryHanziHskLozenges hanzi={`丈` as HanziText} />, {
    wrapper: providers(rizzle),
  });

  await waitFor(() => {
    expect(screen.getByText(`HSK 4`)).toBeInTheDocument();
  });
});

test(`falls back to characterCollection hskFirstAppearance even when a custom user meaning exists`, async ({
  rizzle,
}) => {
  const keyParams = getUserHanziMeaningKeyParams(
    `丈` as HanziText,
    `u_measure`,
  );
  await rizzle.mutate.setSetting({
    key: userHanziMeaningGlossSetting.entity.marshalKey(keyParams),
    value: userHanziMeaningGlossSetting.entity.marshalValue({
      ...keyParams,
      text: `ten feet`,
    }),
    now: new Date(),
    skipHistory: true,
  });
  await rizzle.mutate.setSetting({
    key: userHanziMeaningPinyinSetting.entity.marshalKey(keyParams),
    value: userHanziMeaningPinyinSetting.entity.marshalValue({
      ...keyParams,
      text: `zhàng`,
    }),
    now: new Date(),
    skipHistory: true,
  });

  render(<LibraryHanziHskLozenges hanzi={`丈` as HanziText} />, {
    wrapper: providers(rizzle),
  });

  await waitFor(() => {
    expect(screen.getByText(`HSK 4`)).toBeInTheDocument();
  });
});

test(`renders HSK lozenge for multi-character HSK words and nothing for non-HSK words`, async ({
  rizzle,
}) => {
  const { rerender } = render(
    <LibraryHanziHskLozenges hanzi={`成立` as HanziText} />,
    { wrapper: providers(rizzle) },
  );

  await waitFor(() => {
    expect(screen.getByText(`HSK 3`)).toBeInTheDocument();
  });

  rerender(<LibraryHanziHskLozenges hanzi={`不存在词` as HanziText} />);

  await waitFor(() => {
    expect(screen.queryByRole(`button`, { name: /HSK/u })).toBeNull();
  });
});

test(`reinstates top HSK lozenge in LibraryHanziCharacterMultipleMeaningsHeaderOverview alongside ComponentLozenge`, async ({
  rizzle,
}) => {
  render(
    <LibraryHanziCharacterMultipleMeaningsHeaderOverview
      hanzi={`月` as HanziCharacter}
      skillSrsStates={new Map()}
    />,
    { wrapper: providers(rizzle) },
  );

  await waitFor(() => {
    expect(screen.getByText(`HSK 1`)).toBeInTheDocument();
    expect(screen.getByText(`Component`)).toBeInTheDocument();
  });
});

test(`omits top lozenges in LibraryHanziCharacterMultipleMeaningsHeaderOverview for non-HSK non-component character`, async ({
  rizzle,
}) => {
  render(
    <LibraryHanziCharacterMultipleMeaningsHeaderOverview
      hanzi={`丁` as HanziCharacter}
      skillSrsStates={new Map()}
    />,
    { wrapper: providers(rizzle) },
  );

  await waitFor(() => {
    expect(screen.getByText(`丁`)).toBeInTheDocument();
  });
  expect(screen.queryByRole(`button`, { name: /HSK/u })).toBeNull();
  expect(screen.queryByText(`Component`)).toBeNull();
});

test(`reinstates top HSK lozenge in LibraryHanziCharacterHeaderOverview for multi-meaning character`, async ({
  rizzle,
}) => {
  render(
    <LibraryHanziCharacterHeaderOverview
      hanzi={`几` as HanziCharacter}
      hanziWord={null}
    />,
    { wrapper: providers(rizzle) },
  );

  await waitFor(() => {
    expect(screen.getByText(`HSK 1`)).toBeInTheDocument();
  });
});

test(`reinstates top HSK lozenge in LibraryHanziWordHeaderOverview for HSK word and omits for non-HSK word`, async ({
  rizzle,
}) => {
  const { rerender } = render(
    <LibraryHanziWordHeaderOverview
      hanzi={`成立` as HanziText}
      studyHanziWord={null}
      onHanziWordSelected={vi.fn()}
      skillSrsStates={new Map()}
    />,
    { wrapper: providers(rizzle) },
  );

  await waitFor(() => {
    expect(screen.getByText(`HSK 3`)).toBeInTheDocument();
  });

  rerender(
    <LibraryHanziWordHeaderOverview
      hanzi={`不存在词` as HanziText}
      studyHanziWord={null}
      onHanziWordSelected={vi.fn()}
      skillSrsStates={new Map()}
    />,
  );

  await waitFor(() => {
    expect(screen.getByText(`不存在词`)).toBeInTheDocument();
  });
  expect(screen.queryByRole(`button`, { name: /HSK/u })).toBeNull();
});
