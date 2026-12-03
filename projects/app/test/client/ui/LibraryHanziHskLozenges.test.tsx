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
import { testWithRizzle } from "#test/util/rizzleHelpers.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { PropsWithChildren, ReactNode } from "react";
import { afterEach, expect, vi } from "vitest";

vi.mock(`#client/ui/View.tsx`, () => ({
  View: ({
    children,
    className,
    testID,
  }: {
    children?: ReactNode;
    className?: string;
    testID?: string;
  }) => (
    <div className={className} data-testid={testID}>
      {children}
    </div>
  ),
}));

vi.mock(`#client/ui/Text.tsx`, async () => {
  const React = await import(`react`);
  const TextClassContext = React.createContext<string | undefined>(undefined);
  function Text({
    children,
    className,
  }: {
    children?: ReactNode;
    className?: string;
  }) {
    const textClass = React.useContext(TextClassContext);
    return (
      <span className={[textClass, className].filter(Boolean).join(` `)}>
        {children}
      </span>
    );
  }
  Text.ClassContext = TextClassContext;
  return { Text };
});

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

test(`renders consistent root spacing without horizontal padding and 72px hanzi headings across all header variants`, async ({
  rizzle,
}) => {
  const cases = [
    {
      name: `single-meaning character`,
      hanzi: `月`,
      element: (
        <LibraryHanziCharacterMultipleMeaningsHeaderOverview
          hanzi={`月` as HanziCharacter}
          skillSrsStates={new Map()}
        />
      ),
    },
    {
      name: `multi-meaning character`,
      hanzi: `几`,
      element: (
        <LibraryHanziCharacterHeaderOverview
          hanzi={`几` as HanziCharacter}
          hanziWord={null}
        />
      ),
    },
    {
      name: `multi-character word`,
      hanzi: `成立`,
      element: (
        <LibraryHanziWordHeaderOverview
          hanzi={`成立` as HanziText}
          studyHanziWord={null}
          onHanziWordSelected={vi.fn()}
          skillSrsStates={new Map()}
        />
      ),
    },
  ];

  for (const testCase of cases) {
    const { container, unmount } = render(testCase.element, {
      wrapper: providers(rizzle),
    });

    await waitFor(() => {
      expect(screen.getByText(testCase.hanzi)).toBeInTheDocument();
    });

    const root = container.firstElementChild;
    expect(root, testCase.name).not.toBeNull();
    expect(root?.classList.contains(`gap-[10px]`), testCase.name).toBe(true);
    for (const cls of root?.classList ?? []) {
      expect(cls, `${testCase.name}: unexpected padding ${cls}`).not.toMatch(
        /^p[lxr]-/u,
      );
    }

    const heading = screen.getByText(testCase.hanzi);
    expect(heading.classList.contains(`text-[72px]`), testCase.name).toBe(true);

    unmount();
  }
});
