// @vitest-environment happy-dom

import { NavMenuTrigger } from "#client/ui/MobileNavMenu.tsx";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren, ReactNode } from "react";
import { PortalHost, PortalProvider } from "react-native-teleport";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  viewportWidth: 390,
  routerPush: vi.fn(),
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
    {
      items: [{ name: `Switch profile`, href: `/profile/switch` }],
    },
  ],
}));

vi.mock(`#client/ui/hooks/useVisualViewportSize.ts`, () => ({
  useVisualViewportSize: () => ({ width: mocks.viewportWidth, height: 844 }),
}));

vi.mock(`expo-router`, () => ({
  usePathname: () => `/learn`,
  useRouter: () => ({ push: mocks.routerPush }),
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

async function openNavMenu() {
  const trigger = screen.getByLabelText(`Open menu`);
  fireEvent.keyDown(trigger, { key: `ArrowDown` });
  return screen.findByRole(`menu`);
}

beforeEach(() => {
  mocks.viewportWidth = 390;
  mocks.routerPush.mockReset();
});

afterEach(() => {
  cleanup();
});

describe(`NavMenuTrigger`, () => {
  test(`opens dropdown with Pinyinly title on the left and search on the right, without close or Menu title`, async () => {
    render(
      <PortalProvider>
        <NavMenuTrigger />
        <PortalHost name="root" />
      </PortalProvider>,
    );

    expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();

    await openNavMenu();

    const title = screen.getByText(`Pinyinly`);
    const openSearch = screen.getByLabelText(`Open search`);

    expect(screen.queryByLabelText(`Close menu`)).not.toBeInTheDocument();
    expect(screen.queryByText(`Menu`)).not.toBeInTheDocument();
    expect(
      title.compareDocumentPosition(openSearch) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test(`renders primary and subtle nav links as menu items and navigates on press`, async () => {
    render(
      <PortalProvider>
        <NavMenuTrigger />
        <PortalHost name="root" />
      </PortalProvider>,
    );

    await openNavMenu();

    const practiceItem = screen.getByRole(`menuitem`, { name: `Practice` });
    const switchProfileItem = screen.getByRole(`menuitem`, {
      name: `Switch profile`,
    });
    expect(practiceItem).toBeInTheDocument();
    expect(switchProfileItem).toBeInTheDocument();

    fireEvent.click(practiceItem);

    expect(mocks.routerPush).toHaveBeenCalledWith(`/learn`);
    expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();

    await openNavMenu();
    fireEvent.click(screen.getByRole(`menuitem`, { name: `Switch profile` }));

    expect(mocks.routerPush).toHaveBeenCalledWith(`/profile/switch`);
    expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
  });

  test(`stays open on desktop unless closeOnDesktop is enabled`, async () => {
    const viewDefault = render(
      <PortalProvider>
        <NavMenuTrigger />
        <PortalHost name="root" />
      </PortalProvider>,
    );

    await openNavMenu();
    mocks.viewportWidth = 1024;
    viewDefault.rerender(
      <PortalProvider>
        <NavMenuTrigger />
        <PortalHost name="root" />
      </PortalProvider>,
    );
    expect(screen.getByRole(`menu`)).toBeInTheDocument();

    cleanup();
    mocks.viewportWidth = 390;

    const viewCloseOnDesktop = render(
      <PortalProvider>
        <NavMenuTrigger closeOnDesktop />
        <PortalHost name="root" />
      </PortalProvider>,
    );

    await openNavMenu();
    mocks.viewportWidth = 1024;
    viewCloseOnDesktop.rerender(
      <PortalProvider>
        <NavMenuTrigger closeOnDesktop />
        <PortalHost name="root" />
      </PortalProvider>,
    );
    expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
  });

  test(`closes the nav dropdown when search opens and stays closed when search closes or selects`, async () => {
    render(
      <PortalProvider>
        <NavMenuTrigger />
        <PortalHost name="root" />
      </PortalProvider>,
    );

    await openNavMenu();

    fireEvent.focus(screen.getByLabelText(`Open search`));

    expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
    expect(screen.getByRole(`dialog`)).toBeInTheDocument();
    expect(screen.getByText(`Select search result`)).toBeInTheDocument();
    expect(screen.getByLabelText(`Search`)).toHaveFocus();

    fireEvent.click(screen.getByLabelText(`Close search`));

    expect(screen.queryByRole(`dialog`)).not.toBeInTheDocument();
    expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
    expect(screen.queryByText(`Select search result`)).not.toBeInTheDocument();

    await openNavMenu();
    fireEvent.focus(screen.getByLabelText(`Open search`));
    expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
    expect(screen.getByRole(`dialog`)).toBeInTheDocument();

    fireEvent.click(screen.getByText(`Select search result`));

    expect(screen.queryByRole(`dialog`)).not.toBeInTheDocument();
    expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
    expect(screen.queryByText(`Select search result`)).not.toBeInTheDocument();
  });
});
