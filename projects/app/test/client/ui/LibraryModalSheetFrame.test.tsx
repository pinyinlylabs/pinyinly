// @vitest-environment happy-dom

import ModalLayout from "#app/modal/_layout.tsx";
import { HeaderProvider } from "#client/ui/HeaderProvider.tsx";
import { KeyboardShortcutProvider } from "#client/ui/KeyboardShortcutProvider.tsx";
import { LibraryHanziModalScreenLayout } from "#client/ui/LibraryModalSheetFrame.tsx";
import { useLibraryNavigation } from "#client/ui/LibraryNavigationContext.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

const { navigationMock, rootState, pathname, routerMock } = vi.hoisted(() => ({
  navigationMock: {
    canGoBack: vi.fn(),
    dispatch: vi.fn(),
  },
  rootState: {
    current: { routes: [{ key: `learn` }, { key: `modal` }] },
  },
  pathname: { current: `/modal/library/%E8%88%8D/giveUp` },
  routerMock: {
    replace: vi.fn(),
  },
}));

vi.mock(`expo-router`, () => ({
  Redirect: ({ href }: { href: string }) => (
    <div data-testid="redirect" data-href={href} />
  ),
  Stack: Object.assign(
    function MockStack() {
      const { dismissModal } = useLibraryNavigation();
      return (
        <div
          data-testid="modal-stack"
          data-has-dismiss={String(dismissModal != null)}
        />
      );
    },
    { Screen: () => null },
  ),
  useIsFocused: () => true,
  useNavigation: () => navigationMock,
  usePathname: () => pathname.current,
  useRootNavigationState: () => rootState.current,
  useRouter: () => routerMock,
}));

afterEach(() => {
  cleanup();
  navigationMock.canGoBack.mockReset();
  navigationMock.dispatch.mockReset();
  routerMock.replace.mockReset();
  rootState.current = { routes: [{ key: `learn` }, { key: `modal` }] };
  pathname.current = `/modal/library/%E8%88%8D/giveUp`;
});

describe(`LibraryHanziModalScreenLayout`, () => {
  test(`renders close button on the top-left, title, and page actions on the top-right`, () => {
    const onDismiss = vi.fn();
    const onGoBack = vi.fn();

    render(
      <LibraryHanziModalScreenLayout
        canGoBack={false}
        onGoBack={onGoBack}
        onDismiss={onDismiss}
      >
        <HeaderProvider.DefaultTitle title="上" />
        <HeaderProvider.ActionsPortal>
          <button type="button">Page action</button>
        </HeaderProvider.ActionsPortal>
      </LibraryHanziModalScreenLayout>,
    );

    expect(screen.queryByLabelText(`Back`)).not.toBeInTheDocument();

    const closeButton = screen.getByLabelText(`Close`);
    const title = screen.getByText(`上`);
    const pageAction = screen.getByRole(`button`, { name: `Page action` });

    expect(
      closeButton.compareDocumentPosition(title) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      title.compareDocumentPosition(pageAction) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(closeButton);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test(`renders back button when canGoBack is true`, () => {
    const onGoBack = vi.fn();

    render(
      <LibraryHanziModalScreenLayout
        canGoBack
        onGoBack={onGoBack}
        onDismiss={vi.fn()}
      >
        <HeaderProvider.DefaultTitle title="人" />
      </LibraryHanziModalScreenLayout>,
    );

    fireEvent.click(screen.getByLabelText(`Back`));
    expect(onGoBack).toHaveBeenCalledTimes(1);
  });
});

describe(`ModalLayout`, () => {
  test(`redirects cold loads to the canonical /library URL`, () => {
    rootState.current = { routes: [{ key: `modal` }] };
    pathname.current = `/modal/library/%E8%88%8D/giveUp`;

    render(
      <KeyboardShortcutProvider>
        <ModalLayout />
      </KeyboardShortcutProvider>,
    );

    expect(screen.getByTestId(`redirect`)).toHaveAttribute(
      `data-href`,
      `/library/%E8%88%8D/giveUp`,
    );
  });

  test(`renders modal stack and pops the root modal route on dismiss`, () => {
    navigationMock.canGoBack.mockReturnValue(true);

    render(
      <KeyboardShortcutProvider>
        <ModalLayout />
      </KeyboardShortcutProvider>,
    );

    expect(screen.getByTestId(`modal-stack`)).toHaveAttribute(
      `data-has-dismiss`,
      `true`,
    );
    fireEvent.click(screen.getByTestId(`library-modal-backdrop`));
    expect(navigationMock.dispatch).toHaveBeenCalledWith({
      type: `POP`,
      payload: { count: 1 },
    });
  });
});
