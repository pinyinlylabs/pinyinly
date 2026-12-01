// @vitest-environment happy-dom

import { MobileNavMenu } from "#client/ui/MobileNavMenu.tsx";
import { fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren, ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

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

describe(`MobileNavMenu`, () => {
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
