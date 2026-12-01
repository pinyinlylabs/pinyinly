// @vitest-environment happy-dom

import { QuizQueueButton } from "#client/ui/QuizQueueButton.tsx";
import { cleanup, render, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";

vi.mock(`expo-router`, () => ({
  Link: ({
    href,
    children,
    ...rest
  }: PropsWithChildren<{ href: string; "aria-label"?: string }>) => (
    <a href={href} aria-label={rest[`aria-label`]}>
      {children}
    </a>
  ),
}));

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: () => null,
}));

vi.mock(`#client/ui/QuizQueueLozenge.tsx`, () => ({
  QuizQueueLozenge: () => null,
}));

afterEach(() => {
  cleanup();
});

describe(`QuizQueueButton`, () => {
  test(`links to /history`, () => {
    render(<QuizQueueButton />);

    const link = screen.getByRole(`link`, { name: `History` });
    expect(link).toHaveAttribute(`href`, `/history`);
  });
});
