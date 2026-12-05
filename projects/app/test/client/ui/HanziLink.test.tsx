// @vitest-environment happy-dom

import { HanziLink } from "#client/ui/HanziLink.tsx";
import { HanziWordLink } from "#client/ui/HanziWordLink.tsx";
import { LibraryNavigationContext } from "#client/ui/LibraryNavigationContext.ts";
import { PageSheetModalContext } from "#client/ui/contexts.ts";
import type { HanziText } from "#data/model.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

const { pushMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
}));

vi.mock(`expo-router`, () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

afterEach(() => {
  cleanup();
  pushMock.mockReset();
});

describe(`HanziLink & HanziWordLink`, () => {
  test(`pushes modal route by default (e.g. from quiz)`, () => {
    render(<HanziWordLink hanziWord={`舍:giveUp`}>舍</HanziWordLink>);

    fireEvent.click(screen.getByText(`舍`));

    expect(pushMock).toHaveBeenCalledExactlyOnceWith(
      `/modal/library/%E8%88%8D/giveUp`,
    );
  });

  test(`navigates to canonical /library route inside (menu) page context`, () => {
    render(
      <LibraryNavigationContext.Provider value={{ presentation: `page` }}>
        <HanziWordLink hanziWord={`舍:house`}>舍</HanziWordLink>
      </LibraryNavigationContext.Provider>,
    );

    fireEvent.click(screen.getByText(`舍`));

    expect(pushMock).toHaveBeenCalledExactlyOnceWith(
      `/library/%E8%88%8D/house`,
    );
  });

  test(`dismisses enclosing PageSheetModalContext before navigating`, () => {
    const dismiss = vi.fn();

    render(
      <PageSheetModalContext.Provider value={{ dismiss }}>
        <HanziLink hanzi={`人` as HanziText}>人</HanziLink>
      </PageSheetModalContext.Provider>,
    );

    fireEvent.click(screen.getByText(`人`));

    expect(dismiss).toHaveBeenCalledOnce();
    expect(pushMock).toHaveBeenCalledExactlyOnceWith(
      `/modal/library/%E4%BA%BA`,
    );
  });
});
