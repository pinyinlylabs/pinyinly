// @vitest-environment happy-dom

import LegacyWikiIndexRouteRedirect from "#app/(menu)/wiki/index.tsx";
import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";

vi.mock(`expo-router`, () => ({
  Redirect: ({ href }: { href: string }) => (
    <div data-testid="redirect" data-href={href} />
  ),
}));

describe(`LegacyWikiIndexRouteRedirect`, () => {
  test(`redirects /wiki to /library`, () => {
    render(<LegacyWikiIndexRouteRedirect />);

    expect(screen.getByTestId(`redirect`)).toHaveAttribute(
      `data-href`,
      `/library`,
    );
  });
});
