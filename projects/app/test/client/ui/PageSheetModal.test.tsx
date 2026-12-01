// @vitest-environment happy-dom

import { KeyboardShortcutProvider } from "#client/ui/KeyboardShortcutProvider.tsx";
import { PageSheetModal } from "#client/ui/PageSheetModal.tsx";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { Component } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";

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

beforeEach(() => {
  mocks.timingCallbacks = [];
});

describe(`PageSheetModal`, () => {
  test(`sets pointer-events to none immediately when dismissing begins`, () => {
    const onDismiss = vi.fn();

    render(
      <KeyboardShortcutProvider>
        <PageSheetModal onDismiss={onDismiss} suspenseFallback={null}>
          {({ dismiss }) => (
            <button type="button" onClick={dismiss}>
              Dismiss sheet
            </button>
          )}
        </PageSheetModal>
      </KeyboardShortcutProvider>,
    );

    const dialogEl = document.querySelector(`[aria-modal="true"]`);
    if (!(dialogEl instanceof HTMLElement)) {
      throw new Error(`Expected modal dialog element to be rendered`);
    }

    const modalAnimationEl = dialogEl.parentElement?.parentElement;
    if (!(modalAnimationEl instanceof HTMLElement)) {
      throw new Error(`Expected modal animation element to be rendered`);
    }

    expect(screen.getByTestId(`page-sheet-modal-backdrop`)).toBeInTheDocument();
    expect(getComputedStyle(dialogEl).pointerEvents).not.toBe(`none`);
    expect(getComputedStyle(modalAnimationEl).pointerEvents).not.toBe(`none`);

    fireEvent.click(screen.getByRole(`button`, { name: `Dismiss sheet` }));

    expect(onDismiss).not.toHaveBeenCalled();
    expect(mocks.timingCallbacks).toHaveLength(1);
    expect(
      screen.queryByTestId(`page-sheet-modal-backdrop`),
    ).not.toBeInTheDocument();
    expect(getComputedStyle(dialogEl).pointerEvents).toBe(`none`);
    expect(getComputedStyle(modalAnimationEl).pointerEvents).toBe(`none`);
    expect(getComputedStyle(document.body).pointerEvents).not.toBe(`none`);

    act(() => {
      for (const callback of mocks.timingCallbacks) {
        callback();
      }
    });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
