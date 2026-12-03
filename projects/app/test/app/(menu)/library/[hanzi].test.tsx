// @vitest-environment happy-dom

import LibraryHanziPage from "#app/(menu)/library/[hanzi].tsx";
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
  useIsFocused: () => focus.isFocused,
  useLocalSearchParams: useLocalSearchParamsMock,
}));

vi.mock(`#client/ui/LibraryHanziPageImpl.tsx`, () => ({
  LibraryHanziPageImpl: ({ hanzi }: { hanzi: string }) => (
    <div data-testid="library-hanzi-impl">{hanzi}</div>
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

describe(`LibraryHanziPage`, () => {
  test(`renders a "Library" breadcrumb linking to /library immediately and resolves the hanzi body`, async () => {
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

    expect(await screen.findByTestId(`library-hanzi-impl`)).toHaveTextContent(
      `包`,
    );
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
