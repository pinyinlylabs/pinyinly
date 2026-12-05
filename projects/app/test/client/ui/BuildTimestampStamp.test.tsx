// @vitest-environment happy-dom

import { BuildTimestampStamp } from "#client/ui/BuildTimestampStamp.tsx";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock(`react-native`, () => ({
  Pressable: ({
    children,
    onPress,
    accessibilityLabel,
    accessibilityHint,
    className,
  }: {
    children: ReactNode;
    onPress?: () => void;
    accessibilityLabel?: string;
    accessibilityHint?: string;
    className?: string;
  }) => (
    <button
      type="button"
      aria-label={accessibilityLabel}
      aria-description={accessibilityHint}
      className={className}
      onClick={onPress}
    >
      {children}
    </button>
  ),
}));

vi.mock(`#client/ui/View.tsx`, () => ({
  View: ({
    children,
    className,
  }: {
    children: ReactNode;
    className?: string;
  }) => <div className={className}>{children}</div>,
}));

vi.mock(`#client/ui/Text.tsx`, () => ({
  Text: ({
    children,
    className,
  }: {
    children: ReactNode;
    className?: string;
  }) => <span className={className}>{children}</span>,
}));

describe(`BuildTimestampStamp`, () => {
  const originalBuildTimestamp = process.env[`EXPO_PUBLIC_BUILD_TIMESTAMP`];

  beforeEach(() => {
    process.env[`EXPO_PUBLIC_BUILD_TIMESTAMP`] = `2026-12-04T07:11:00.000Z`;
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    if (originalBuildTimestamp === undefined) {
      delete process.env[`EXPO_PUBLIC_BUILD_TIMESTAMP`];
    } else {
      process.env[`EXPO_PUBLIC_BUILD_TIMESTAMP`] = originalBuildTimestamp;
    }
  });

  test(`defaults to end alignment`, () => {
    render(<BuildTimestampStamp />);

    const button = screen.getByRole(`button`);
    expect(button.className).toContain(`items-end`);
    expect(button.className).toContain(`px-5`);

    const inner = button.firstElementChild as HTMLElement;
    expect(inner.className).toContain(`items-end`);

    const relativeLabel = inner.children[1] as HTMLElement;
    expect(relativeLabel.className).toContain(`right-0`);
  });

  test(`supports start alignment`, () => {
    render(<BuildTimestampStamp align="start" />);

    const button = screen.getByRole(`button`);
    expect(button.className).toContain(`items-start`);
    expect(button.className).toContain(`px-4`);

    const inner = button.firstElementChild as HTMLElement;
    expect(inner.className).toContain(`items-start`);

    const relativeLabel = inner.children[1] as HTMLElement;
    expect(relativeLabel.className).toContain(`left-0`);
  });

  test(`briefly shows relative timestamp when pressed`, () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`2026-12-04T07:16:00.000Z`));

    render(<BuildTimestampStamp align="start" />);

    const button = screen.getByRole(`button`, { name: `v2612040711` });
    fireEvent.click(button);

    expect(
      screen.getByRole(`button`, { name: `5 minutes ago` }),
    ).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(
      screen.getByRole(`button`, { name: `v2612040711` }),
    ).toBeInTheDocument();
  });
});
