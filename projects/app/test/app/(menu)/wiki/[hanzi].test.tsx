// @vitest-environment happy-dom

import LegacyWikiHanziRouteRedirect from "#app/(menu)/wiki/[hanzi].tsx";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

const { useLocalSearchParamsMock } = vi.hoisted(() => ({
  useLocalSearchParamsMock: vi.fn(),
}));

vi.mock(`expo-router`, () => ({
  Redirect: ({ href }: { href: string }) => (
    <div data-testid="redirect" data-href={href} />
  ),
  useLocalSearchParams: useLocalSearchParamsMock,
}));

afterEach(() => {
  cleanup();
  useLocalSearchParamsMock.mockReset();
});

describe(`LegacyWikiHanziRouteRedirect`, () => {
  test(`redirects /wiki/[hanzi] to /library/[hanzi]`, () => {
    useLocalSearchParamsMock.mockReturnValue({ hanzi: `你` });

    render(<LegacyWikiHanziRouteRedirect />);

    expect(screen.getByTestId(`redirect`)).toHaveAttribute(
      `data-href`,
      `/library/%E4%BD%A0`,
    );
  });

  test(`uses the first entry when hanzi search param is an array`, () => {
    useLocalSearchParamsMock.mockReturnValue({ hanzi: [`你`, `好`] });

    render(<LegacyWikiHanziRouteRedirect />);

    expect(screen.getByTestId(`redirect`)).toHaveAttribute(
      `data-href`,
      `/library/%E4%BD%A0`,
    );
  });

  test(`falls back to /library when hanzi is missing or empty`, () => {
    useLocalSearchParamsMock.mockReturnValue({});
    render(<LegacyWikiHanziRouteRedirect />);
    expect(screen.getByTestId(`redirect`)).toHaveAttribute(
      `data-href`,
      `/library`,
    );

    cleanup();

    useLocalSearchParamsMock.mockReturnValue({ hanzi: `` });
    render(<LegacyWikiHanziRouteRedirect />);
    expect(screen.getByTestId(`redirect`)).toHaveAttribute(
      `data-href`,
      `/library`,
    );
  });
});
