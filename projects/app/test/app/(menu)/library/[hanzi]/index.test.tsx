// @vitest-environment happy-dom

import LibraryHanziPage from "#app/(menu)/library/[hanzi]/index.tsx";
import LibraryHanziMeaningPage from "#app/(menu)/library/[hanzi]/[meaningKey].tsx";
import { HeaderProvider } from "#client/ui/HeaderProvider.tsx";
import { HeaderContext } from "#client/ui/contexts.ts";
import { View } from "#client/ui/View.tsx";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { use } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";

const { focus, useLocalSearchParamsMock } = vi.hoisted(() => ({
  focus: { isFocused: true },
  useLocalSearchParamsMock: vi.fn(),
}));

vi.mock(`expo-router`, () => ({
  Link: ({ children, href }: PropsWithChildren<{ href: string }>) => (
    <a href={href}>{children}</a>
  ),
  Redirect: ({ href }: { href: string }) => (
    <div data-testid="redirect" data-href={href} />
  ),
  useIsFocused: () => focus.isFocused,
  useLocalSearchParams: useLocalSearchParamsMock,
}));

vi.mock(`#client/ui/LibraryHanziPageImpl.tsx`, () => ({
  LibraryHanziPageImpl: ({
    hanzi,
    meaningKey,
  }: {
    hanzi: string;
    meaningKey?: string | null;
  }) => (
    <div
      data-testid="library-hanzi-impl"
      data-hanzi={hanzi}
      data-meaning-key={meaningKey ?? ``}
    >
      {hanzi}
      {meaningKey == null ? `` : `:${meaningKey}`}
    </div>
  ),
}));

afterEach(() => {
  cleanup();
  focus.isFocused = true;
  useLocalSearchParamsMock.mockReset();
});

function HasBreadcrumbsProbe() {
  const headerContext = use(HeaderContext);
  return (
    <div data-testid="has-breadcrumbs">
      {String(headerContext?.hasBreadcrumbs ?? false)}
    </div>
  );
}

describe(`LibraryHanziPage routes`, () => {
  test(`renders a "Library" breadcrumb linking to /library and resolves the hanzi body`, async () => {
    useLocalSearchParamsMock.mockReturnValue({ hanzi: `包` });

    render(
      <HeaderProvider breadcrumbsSlotEnabled>
        <View testID="slot">
          <HeaderProvider.BreadcrumbsSlot />
        </View>
        <HasBreadcrumbsProbe />
        <LibraryHanziPage />
      </HeaderProvider>,
    );

    const slot = screen.getByTestId(`slot`);
    expect(slot.textContent).toBe(`Library`);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`true`);

    const libraryLink = within(slot).getByText(`Library`).closest(`a`);
    expect(libraryLink).toHaveAttribute(`href`, `/library`);

    const impl = await screen.findByTestId(`library-hanzi-impl`);
    expect(impl).toHaveTextContent(`包`);
    expect(impl).toHaveAttribute(`data-meaning-key`, ``);
  });

  test(`passes meaningKey on /library/[hanzi]/[meaningKey]`, async () => {
    useLocalSearchParamsMock.mockReturnValue({
      hanzi: `舍`,
      meaningKey: `giveUp`,
    });

    render(
      <HeaderProvider breadcrumbsSlotEnabled>
        <View testID="slot">
          <HeaderProvider.BreadcrumbsSlot />
        </View>
        <LibraryHanziMeaningPage />
      </HeaderProvider>,
    );

    const impl = await screen.findByTestId(`library-hanzi-impl`);
    expect(impl).toHaveAttribute(`data-hanzi`, `舍`);
    expect(impl).toHaveAttribute(`data-meaning-key`, `giveUp`);
  });

  test(`clears the breadcrumb when unfocused and restores it when refocused`, async () => {
    useLocalSearchParamsMock.mockReturnValue({ hanzi: `你好` });

    const { rerender } = render(
      <HeaderProvider breadcrumbsSlotEnabled>
        <View testID="slot">
          <HeaderProvider.BreadcrumbsSlot />
        </View>
        <HasBreadcrumbsProbe />
        <LibraryHanziPage />
      </HeaderProvider>,
    );

    expect(await screen.findByTestId(`library-hanzi-impl`)).toHaveTextContent(
      `你好`,
    );
    expect(screen.getByTestId(`slot`).textContent).toBe(`Library`);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`true`);

    focus.isFocused = false;
    rerender(
      <HeaderProvider breadcrumbsSlotEnabled>
        <View testID="slot">
          <HeaderProvider.BreadcrumbsSlot />
        </View>
        <HasBreadcrumbsProbe />
        <LibraryHanziPage />
      </HeaderProvider>,
    );
    expect(screen.getByTestId(`slot`).textContent).toBe(``);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`false`);

    focus.isFocused = true;
    rerender(
      <HeaderProvider breadcrumbsSlotEnabled>
        <View testID="slot">
          <HeaderProvider.BreadcrumbsSlot />
        </View>
        <HasBreadcrumbsProbe />
        <LibraryHanziPage />
      </HeaderProvider>,
    );
    expect(screen.getByTestId(`slot`).textContent).toBe(`Library`);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`true`);
  });
});
