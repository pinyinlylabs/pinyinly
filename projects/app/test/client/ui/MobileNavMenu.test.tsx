// @vitest-environment happy-dom

import { MobileNavMenu, NavMenuTrigger } from "#client/ui/MobileNavMenu.tsx";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  viewportWidth: 390,
}));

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
  useVisualViewportSize: () => ({ width: mocks.viewportWidth, height: 844 }),
}));

vi.mock(`expo-router`, () => ({
  usePathname: () => `/learn`,
  useIsFocused: () => true,
  Link: ({ children }: PropsWithChildren) => <>{children}</>,
}));

vi.mock(`#client/ui/PageSheetModal.tsx`, () => ({
  PageSheetModal: ({
    children,
    onDismiss,
  }: {
    children: (options: { dismiss: () => void }) => ReactNode;
    onDismiss: () => void;
  }) => <div role="dialog">{children({ dismiss: onDismiss })}</div>,
}));

vi.mock(`#client/ui/QuickSearchResults.tsx`, () => ({
  QuickSearchResults: ({ onSelect }: { onSelect: () => void }) => (
    <button type="button" onClick={onSelect}>
      Select search result
    </button>
  ),
}));

beforeEach(() => {
  mocks.viewportWidth = 390;
});

afterEach(() => {
  cleanup();
});

describe(`MobileNavMenu`, () => {
  test(`renders close menu on the top-left, title centered, and search on the top-right`, () => {
    render(<MobileNavMenu isOpen onClose={vi.fn()} />);

    const closeButton = screen.getByLabelText(`Close menu`);
    const title = screen.getByText(`Menu`);
    const openSearch = screen.getByLabelText(`Open search`);

    expect(
      closeButton.compareDocumentPosition(title) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      title.compareDocumentPosition(openSearch) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test(`stays open on desktop unless closeOnDesktop is enabled`, () => {
    mocks.viewportWidth = 1024;
    const onCloseDefault = vi.fn();
    render(<MobileNavMenu isOpen onClose={onCloseDefault} />);
    expect(onCloseDefault).not.toHaveBeenCalled();

    cleanup();

    const onCloseDesktop = vi.fn();
    render(<MobileNavMenu isOpen closeOnDesktop onClose={onCloseDesktop} />);
    expect(onCloseDesktop).toHaveBeenCalledTimes(1);
  });

  test(`opens search in a PageSheetModal and keeps menu open on close search`, () => {
    const onClose = vi.fn();
    render(<MobileNavMenu isOpen onClose={onClose} />);

    expect(screen.getAllByRole(`dialog`)).toHaveLength(1);

    fireEvent.focus(screen.getByLabelText(`Open search`));

    expect(screen.getAllByRole(`dialog`)).toHaveLength(2);
    expect(screen.getByText(`Select search result`)).toBeInTheDocument();
    expect(screen.getByLabelText(`Search`)).toHaveFocus();

    fireEvent.click(screen.getByLabelText(`Close search`));

    expect(screen.getAllByRole(`dialog`)).toHaveLength(1);
    expect(screen.queryByText(`Select search result`)).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  test(`dismisses the menu when a search result is selected`, () => {
    const onClose = vi.fn();
    render(<MobileNavMenu isOpen onClose={onClose} />);

    fireEvent.focus(screen.getByLabelText(`Open search`));
    fireEvent.click(screen.getByText(`Select search result`));

    expect(screen.queryByText(`Select search result`)).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test(`dismisses the menu when close menu is pressed`, () => {
    const onClose = vi.fn();
    render(<MobileNavMenu isOpen onClose={onClose} />);

    fireEvent.click(screen.getByLabelText(`Close menu`));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe(`NavMenuTrigger`, () => {
  test(`opens the navigation menu modal when pressed`, () => {
    render(<NavMenuTrigger />);

    expect(screen.queryByRole(`dialog`)).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(`Open menu`));
    expect(screen.getByRole(`dialog`)).toBeInTheDocument();
  });
});
