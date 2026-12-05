// @vitest-environment happy-dom

import { KeyboardShortcutProvider } from "#client/ui/KeyboardShortcutProvider.tsx";
import { NavMenuTrigger } from "#client/ui/MobileNavMenu.tsx";
import { MobileSearchControl } from "#client/ui/MobileSearchControl.tsx";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { Component, PropsWithChildren } from "react";
import { PortalHost, PortalProvider } from "react-native-teleport";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  timingCallbacks: [] as Array<() => void>,
}));

vi.mock(`react-native-reanimated`, async () => {
  const { View } = await import(`react-native`);

  return {
    useSharedValue: (initial: number) => {
      let value = initial;
      return {
        get: () => value,
        set: (next: number) => {
          value = next;
        },
      };
    },
    useAnimatedStyle: (fn: () => Record<string, unknown>) => fn(),
    withDelay: (_delay: number, value: unknown) => value,
    withSpring: (value: unknown) => value,
    withTiming: (value: unknown, _config?: unknown, callback?: () => void) => {
      if (callback != null) {
        mocks.timingCallbacks.push(callback);
      }
      return value;
    },
    Easing: {
      inOut: () => () => 0,
      quad: () => 0,
    },
    Extrapolation: {
      CLAMP: `clamp`,
    },
    interpolate: () => 0,
    interpolateColor: () => `rgba(0,0,0,0)`,
    default: {
      createAnimatedComponent: (component: Component) => component,
      View,
    },
  };
});

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: () => null,
}));

vi.mock(`#client/ui/BuildTimestampStamp.tsx`, () => ({
  BuildTimestampStamp: () => null,
}));

vi.mock(`#client/ui/UserSettingToggleGuard.tsx`, () => ({
  UserSettingToggleGuard: ({ children }: PropsWithChildren) => <>{children}</>,
}));

vi.mock(`#client/ui/navItems.tsx`, () => ({
  navItems: [
    {
      primary: true,
      items: [{ name: `Practice`, href: `/learn` }],
    },
  ],
}));

vi.mock(`#client/ui/hooks/useVisualViewportSize.ts`, () => ({
  useVisualViewportSize: () => ({ width: 390, height: 844 }),
}));

vi.mock(`expo-router`, () => ({
  usePathname: () => `/learn`,
  useRouter: () => ({ push: vi.fn() }),
  useIsFocused: () => true,
  Link: ({ children }: PropsWithChildren) => <>{children}</>,
}));

vi.mock(`#client/ui/QuickSearchResults.tsx`, () => ({
  QuickSearchResults: () => <div>Search results</div>,
}));

function flushDismissAnimations() {
  act(() => {
    const callbacks = mocks.timingCallbacks.splice(0);
    for (const callback of callbacks) {
      callback();
    }
  });
}

beforeEach(() => {
  mocks.timingCallbacks = [];
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe(`MobileSearchControl`, () => {
  test(`synchronously focuses the search input on open without intermediate non-input focus and stays closed on dismiss`, () => {
    render(
      <KeyboardShortcutProvider>
        <MobileSearchControl />
      </KeyboardShortcutProvider>,
    );

    const focusedTargets: Array<EventTarget | null> = [];
    const onFocusIn = (event: FocusEvent) => {
      focusedTargets.push(event.target);
    };
    document.addEventListener(`focusin`, onFocusIn);

    try {
      const openSearchInput = screen.getByLabelText(`Open search`);
      act(() => {
        openSearchInput.focus();
      });

      expect(screen.getByRole(`dialog`)).toBeInTheDocument();
      expect(screen.getByText(`Search results`)).toBeInTheDocument();
      const closeButton = screen.getByLabelText(`Close search`);
      const searchInput = screen.getByLabelText(`Search`);

      // Must be connected and focused synchronously before any timers fire so
      // iOS Safari preserves the user-gesture keyboard session.
      expect(searchInput.isConnected).toBe(true);
      expect(searchInput).toHaveFocus();
      expect(focusedTargets.length).toBeGreaterThanOrEqual(2);
      expect(
        focusedTargets.every((target) => target instanceof HTMLInputElement),
      ).toBe(true);
      expect(
        closeButton.compareDocumentPosition(searchInput) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();

      fireEvent.click(closeButton);
      flushDismissAnimations();

      expect(screen.queryByRole(`dialog`)).not.toBeInTheDocument();
      expect(screen.queryByText(`Search results`)).not.toBeInTheDocument();
      expect(openSearchInput).not.toHaveFocus();

      focusedTargets.length = 0;
      act(() => {
        openSearchInput.focus();
      });

      expect(screen.getByRole(`dialog`)).toBeInTheDocument();
      expect(screen.getByLabelText(`Search`)).toHaveFocus();
      expect(
        focusedTargets.every((target) => target instanceof HTMLInputElement),
      ).toBe(true);
    } finally {
      document.removeEventListener(`focusin`, onFocusIn);
    }
  });

  test(`synchronously focuses the search input when opened from inside NavMenuTrigger`, async () => {
    render(
      <PortalProvider>
        <KeyboardShortcutProvider>
          <NavMenuTrigger />
        </KeyboardShortcutProvider>
        <PortalHost name="root" />
      </PortalProvider>,
    );

    const menuTrigger = screen.getByLabelText(`Open menu`);
    fireEvent.keyDown(menuTrigger, { key: `ArrowDown` });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByRole(`menu`)).toBeInTheDocument();

    const focusedTargets: Array<EventTarget | null> = [];
    const onFocusIn = (event: FocusEvent) => {
      focusedTargets.push(event.target);
    };
    document.addEventListener(`focusin`, onFocusIn);

    try {
      const openSearchInput = screen.getByLabelText(`Open search`);
      act(() => {
        openSearchInput.focus();
      });

      expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
      const searchInput = screen.getByLabelText(`Search`);
      expect(searchInput.isConnected).toBe(true);
      expect(searchInput).toHaveFocus();
      expect(focusedTargets.length).toBeGreaterThanOrEqual(2);
      expect(
        focusedTargets.every((target) => target instanceof HTMLInputElement),
      ).toBe(true);
    } finally {
      document.removeEventListener(`focusin`, onFocusIn);
    }
  });
});
