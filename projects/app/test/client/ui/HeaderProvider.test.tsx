// @vitest-environment happy-dom

import { HeaderProvider } from "#client/ui/HeaderProvider.tsx";
import { HeaderContext } from "#client/ui/contexts.ts";
import { cleanup, render, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { use } from "react";
import { Text } from "#client/ui/Text.tsx";
import { View } from "#client/ui/View.tsx";
import { afterEach, describe, expect, test, vi } from "vitest";

const focus = vi.hoisted(() => ({ isFocused: true }));

vi.mock(`expo-router`, () => ({
  Link: ({ children }: PropsWithChildren) => <>{children}</>,
  useIsFocused: () => focus.isFocused,
}));

afterEach(() => {
  cleanup();
  focus.isFocused = true;
});

function SlotPresenceProbe() {
  const headerContext = use(HeaderContext);
  return (
    <>
      <Text testID="has-actions">
        {String(headerContext?.hasActions ?? false)}
      </Text>
      <Text testID="has-breadcrumbs">
        {String(headerContext?.hasBreadcrumbs ?? false)}
      </Text>
    </>
  );
}

describe(`HeaderProvider`, () => {
  test(`renders actions portal content in the header slot when enabled and focused`, () => {
    render(
      <HeaderProvider actionsSlotEnabled>
        <View testID="source">
          <HeaderProvider.ActionsPortal>
            <Text>Header action</Text>
          </HeaderProvider.ActionsPortal>
        </View>
        <View testID="slot">
          <HeaderProvider.ActionsSlot />
        </View>
        <SlotPresenceProbe />
      </HeaderProvider>,
    );

    expect(screen.getByTestId(`source`).textContent).toBe(``);
    expect(screen.getByTestId(`slot`).textContent).toBe(`Header action`);
    expect(screen.getByTestId(`has-actions`).textContent).toBe(`true`);
  });

  test(`keeps actions portal content at its source when no slot is enabled`, () => {
    render(
      <HeaderProvider>
        <View testID="source">
          <HeaderProvider.ActionsPortal>
            <Text>Header action</Text>
          </HeaderProvider.ActionsPortal>
        </View>
        <View testID="slot">
          <HeaderProvider.ActionsSlot />
        </View>
        <SlotPresenceProbe />
      </HeaderProvider>,
    );

    expect(screen.getByTestId(`source`).textContent).toBe(`Header action`);
    expect(screen.getByTestId(`slot`).textContent).toBe(``);
    expect(screen.getByTestId(`has-actions`).textContent).toBe(`false`);
  });

  test(`removes actions when unfocused, restores when refocused, and clears on unmount`, () => {
    function Demo({ showPage }: { showPage: boolean }) {
      return (
        <HeaderProvider actionsSlotEnabled>
          {showPage ? (
            <HeaderProvider.ActionsPortal>
              <Text>Header action</Text>
            </HeaderProvider.ActionsPortal>
          ) : null}
          <View testID="slot">
            <HeaderProvider.ActionsSlot />
          </View>
          <SlotPresenceProbe />
        </HeaderProvider>
      );
    }

    const { rerender } = render(<Demo showPage />);
    expect(screen.getByTestId(`slot`).textContent).toBe(`Header action`);
    expect(screen.getByTestId(`has-actions`).textContent).toBe(`true`);

    focus.isFocused = false;
    rerender(<Demo showPage />);
    expect(screen.getByTestId(`slot`).textContent).toBe(``);
    expect(screen.getByTestId(`has-actions`).textContent).toBe(`false`);

    focus.isFocused = true;
    rerender(<Demo showPage />);
    expect(screen.getByTestId(`slot`).textContent).toBe(`Header action`);
    expect(screen.getByTestId(`has-actions`).textContent).toBe(`true`);

    rerender(<Demo showPage={false} />);
    expect(screen.getByTestId(`slot`).textContent).toBe(``);
    expect(screen.getByTestId(`has-actions`).textContent).toBe(`false`);
  });

  test(`renders breadcrumbs in the header slot when enabled and focused`, () => {
    render(
      <HeaderProvider breadcrumbsSlotEnabled>
        <View testID="source">
          <HeaderProvider.Breadcrumbs>
            <HeaderProvider.Breadcrumbs.Item href="/skills">
              Skills
            </HeaderProvider.Breadcrumbs.Item>
            <HeaderProvider.Breadcrumbs.Item>
              Bookmarks
            </HeaderProvider.Breadcrumbs.Item>
          </HeaderProvider.Breadcrumbs>
        </View>
        <View testID="slot">
          <HeaderProvider.BreadcrumbsSlot />
        </View>
        <SlotPresenceProbe />
      </HeaderProvider>,
    );

    expect(screen.getByTestId(`source`).textContent).toBe(``);
    expect(screen.getByTestId(`slot`).textContent).toBe(`Skills/Bookmarks`);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`true`);
  });

  test(`keeps breadcrumbs at their source when breadcrumbs slot is disabled`, () => {
    render(
      <HeaderProvider>
        <View testID="source">
          <HeaderProvider.Breadcrumbs>
            <HeaderProvider.Breadcrumbs.Item href="/skills">
              Skills
            </HeaderProvider.Breadcrumbs.Item>
            <HeaderProvider.Breadcrumbs.Item>
              Bookmarks
            </HeaderProvider.Breadcrumbs.Item>
          </HeaderProvider.Breadcrumbs>
        </View>
        <View testID="slot">
          <HeaderProvider.BreadcrumbsSlot />
        </View>
        <SlotPresenceProbe />
      </HeaderProvider>,
    );

    expect(screen.getByTestId(`source`).textContent).toBe(`Skills/Bookmarks`);
    expect(screen.getByTestId(`slot`).textContent).toBe(``);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`false`);
  });

  test(`removes breadcrumbs when unfocused and restores them when refocused`, () => {
    function Demo() {
      return (
        <HeaderProvider breadcrumbsSlotEnabled>
          <HeaderProvider.Breadcrumbs>
            <HeaderProvider.Breadcrumbs.Item href="/skills">
              Skills
            </HeaderProvider.Breadcrumbs.Item>
            <HeaderProvider.Breadcrumbs.Item>
              Bookmarks
            </HeaderProvider.Breadcrumbs.Item>
          </HeaderProvider.Breadcrumbs>
          <View testID="slot">
            <HeaderProvider.BreadcrumbsSlot />
          </View>
          <SlotPresenceProbe />
        </HeaderProvider>
      );
    }

    const { rerender } = render(<Demo />);
    expect(screen.getByTestId(`slot`).textContent).toBe(`Skills/Bookmarks`);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`true`);

    focus.isFocused = false;
    rerender(<Demo />);
    expect(screen.getByTestId(`slot`).textContent).toBe(``);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`false`);

    focus.isFocused = true;
    rerender(<Demo />);
    expect(screen.getByTestId(`slot`).textContent).toBe(`Skills/Bookmarks`);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`true`);
  });

  test(`clears breadcrumbs from the header slot on unmount`, () => {
    function Demo({ showPage }: { showPage: boolean }) {
      return (
        <HeaderProvider breadcrumbsSlotEnabled>
          {showPage ? (
            <HeaderProvider.Breadcrumbs>
              <HeaderProvider.Breadcrumbs.Item href="/skills">
                Skills
              </HeaderProvider.Breadcrumbs.Item>
              <HeaderProvider.Breadcrumbs.Item>
                Bookmarks
              </HeaderProvider.Breadcrumbs.Item>
            </HeaderProvider.Breadcrumbs>
          ) : null}
          <View testID="slot">
            <HeaderProvider.BreadcrumbsSlot />
          </View>
          <SlotPresenceProbe />
        </HeaderProvider>
      );
    }

    const { rerender } = render(<Demo showPage />);
    expect(screen.getByTestId(`slot`).textContent).toBe(`Skills/Bookmarks`);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`true`);

    rerender(<Demo showPage={false} />);
    expect(screen.getByTestId(`slot`).textContent).toBe(``);
    expect(screen.getByTestId(`has-breadcrumbs`).textContent).toBe(`false`);
  });
});
