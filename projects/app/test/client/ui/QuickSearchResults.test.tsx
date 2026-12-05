// @vitest-environment happy-dom

import { DbProvider } from "#client/ui/DbProvider.tsx";
import { useNewQueryClient } from "#client/ui/hooks/useNewQueryClient.ts";
import { QuickSearchResults } from "#client/ui/QuickSearchResults.tsx";
import { RizzleProvider } from "#client/ui/RizzleProvider.tsx";
import { TrpcProvider } from "#client/ui/TrpcProvider.tsx";
import { LibraryDictionarySearch } from "#client/ui/LibraryDictionarySearch.tsx";
import { hanziWordPinyinlyObjectId } from "#data/model.ts";
import type { Rizzle } from "#data/rizzleSchema.ts";
import {
  getStudyWordKeyParams,
  quickSearchPickSetting,
  studyWordItemSetting,
} from "#data/userSettings.ts";
import { testWithRizzle } from "#test/util/rizzleHelpers.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";
import { useState } from "react";
import { PortalProvider } from "react-native-teleport";
import { afterEach, expect, vi } from "vitest";

vi.mock(`#client/ui/DropdownMenu.tsx`, async () => {
  const React = await import(`react`);
  const MenuContext = React.createContext<{
    open: boolean;
    setOpen: (open: boolean) => void;
  }>({ open: false, setOpen: () => {} });

  function Root({ children }: PropsWithChildren) {
    const [open, setOpen] = React.useState(false);
    return (
      <MenuContext.Provider value={{ open, setOpen }}>
        {children}
      </MenuContext.Provider>
    );
  }

  function Trigger({
    children,
    disabled,
  }: {
    children: ReactElement<{
      onPress?: (event: unknown) => void;
      disabled?: boolean;
    }>;
    disabled?: boolean;
  }) {
    const menu = React.useContext(MenuContext);
    const childOnPress = children.props.onPress;
    return React.cloneElement(children, {
      onPress: (event: unknown) => {
        childOnPress?.(event);
        if (!disabled && children.props.disabled !== true) {
          menu.setOpen(!menu.open);
        }
      },
    });
  }

  function Content({ children }: PropsWithChildren) {
    const menu = React.useContext(MenuContext);
    return menu.open ? <div role="menu">{children}</div> : null;
  }

  function Item({
    children,
    disabled,
    onPress,
  }: PropsWithChildren<{ disabled?: boolean; onPress?: () => void }>) {
    const menu = React.useContext(MenuContext);
    return (
      <button
        type="button"
        role="menuitem"
        disabled={disabled}
        onClick={() => {
          onPress?.();
          menu.setOpen(false);
        }}
      >
        {children}
      </button>
    );
  }

  function Label({ children }: PropsWithChildren) {
    return <div>{children}</div>;
  }

  function Separator() {
    return <hr />;
  }

  function CheckboxItem({
    children,
    checked,
    disabled,
    closeOnPress = true,
    onCheckedChange,
  }: PropsWithChildren<{
    checked?: boolean;
    disabled?: boolean;
    closeOnPress?: boolean;
    onCheckedChange?: (checked: boolean) => void;
  }>) {
    const menu = React.useContext(MenuContext);
    return (
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => {
          onCheckedChange?.(!checked);
          if (closeOnPress) {
            menu.setOpen(false);
          }
        }}
      >
        {children}
      </button>
    );
  }

  return {
    DropdownMenu: Object.assign(Root, {
      Trigger,
      Content,
      Item,
      Label,
      Separator,
      CheckboxItem,
    }),
  };
});

vi.mock(import(`#client/ui/Icon.tsx`), () => ({
  Icon: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

vi.mock(`react-native-screens`, () => ({
  FullWindowOverlay: ({ children }: PropsWithChildren) => <>{children}</>,
}));

vi.mock(`expo-router`, () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ children, href }: PropsWithChildren<{ href: string }>) => (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
      }}
    >
      {children}
    </a>
  ),
}));

vi.mock(`@floating-ui/react-native`, () => ({
  useFloating: () => ({
    refs: {
      setReference: vi.fn(),
      setFloating: vi.fn(),
    },
    floatingStyles: {
      position: `absolute`,
      top: 0,
      left: 0,
    },
  }),
  shift: () => ({}),
  flip: () => ({}),
  offset: () => ({}),
}));

const test = testWithRizzle;

afterEach(() => {
  cleanup();
});

function providers(rizzle: Rizzle) {
  return function Wrapper({ children }: PropsWithChildren) {
    const queryClient = useNewQueryClient();
    return (
      <TrpcProvider
        queryClient={queryClient}
        getServerSessionId={async () => null}
      >
        <QueryClientProvider client={queryClient}>
          <RizzleProvider.Context.Provider value={rizzle}>
            <DbProvider>
              <PortalProvider>{children}</PortalProvider>
            </DbProvider>
          </RizzleProvider.Context.Provider>
        </QueryClientProvider>
      </TrpcProvider>
    );
  };
}

test(`overlay search results show bookmark toggles and toggle without dismissing`, async ({
  rizzle,
}) => {
  const onSelect = vi.fn();
  const onChangeQuery = vi.fn();

  const rendered = render(
    <QuickSearchResults
      query="好"
      debounceMs={0}
      onChangeQuery={onChangeQuery}
      onSelect={onSelect}
    />,
    { wrapper: providers(rizzle) },
  );

  await waitFor(() => {
    expect(
      rendered
        .getAllByRole(`link`)
        .find(
          (el) =>
            el.getAttribute(`href`) === `/library/%E5%A5%BD/good` &&
            el.textContent.includes(`hǎo`),
        ),
    ).toBeTruthy();
  });

  const link = rendered
    .getAllByRole(`link`)
    .find(
      (el) =>
        el.getAttribute(`href`) === `/library/%E5%A5%BD/good` &&
        el.textContent.includes(`hǎo`),
    );
  expect(link).toBeTruthy();
  expect(within(link!).getByText(`好`)).toBeTruthy();
  expect(within(link!).getByText(`good`)).toBeTruthy();
  expect(within(link!).getByText(`hǎo`)).toBeTruthy();

  const row = link?.parentElement;
  expect(row).toBeTruthy();

  const bookmarkButton = within(row!).getByRole(`button`, {
    name: `Bookmark`,
  });
  expect(
    bookmarkButton.querySelector(`[data-icon="bookmark"]`),
  ).toBeInTheDocument();

  fireEvent.click(bookmarkButton);

  await waitFor(() => {
    const bookmarkedButton = within(row!).getByRole(`button`, {
      name: `Bookmarked`,
    });
    expect(
      bookmarkedButton.querySelector(`[data-icon="bookmark-filled"]`),
    ).toBeInTheDocument();
  });
  expect(onSelect).not.toHaveBeenCalled();

  fireEvent.click(within(link!).getByText(`good`));

  expect(onSelect).toHaveBeenCalledTimes(1);
  await waitFor(async () => {
    const history = await rizzle.replicache.query(async (tx) =>
      rizzle.query.settingHistory
        .byKey(tx, quickSearchPickSetting.entity.marshalKey({}))
        .toArray(),
    );
    expect(history).toHaveLength(1);
    expect(history[0]?.[1].value).toEqual(
      quickSearchPickSetting.encodeStoredValue(
        {},
        { objectId: hanziWordPinyinlyObjectId(`好:good`) },
      ),
    );
  });
});

test(`recent searches render bookmark toggles without delete X buttons`, async ({
  rizzle,
}) => {
  const keyParams = getStudyWordKeyParams(`好:good`);
  await rizzle.mutate.setSetting({
    key: studyWordItemSetting.entity.marshalKey(keyParams),
    value: studyWordItemSetting.encodeStoredValue(keyParams, {
      ...keyParams,
      createdAt: new Date(2026, 9, 3, 12),
    }),
    now: new Date(2026, 9, 3, 12),
    skipHistory: true,
  });

  await rizzle.mutate.setSetting({
    key: quickSearchPickSetting.entity.marshalKey({}),
    value: quickSearchPickSetting.encodeStoredValue(
      {},
      { objectId: hanziWordPinyinlyObjectId(`好:good`) },
    ),
    historyId: `recent-1`,
    now: new Date(2026, 9, 3, 12),
  });

  const onSelect = vi.fn();
  const rendered = render(
    <QuickSearchResults
      query=""
      debounceMs={0}
      onChangeQuery={vi.fn()}
      onSelect={onSelect}
    />,
    { wrapper: providers(rizzle) },
  );

  await waitFor(() => {
    expect(rendered.getByText(`Recent`)).toBeTruthy();
    expect(rendered.getByText(`好`)).toBeTruthy();
    expect(rendered.getByText(`good`)).toBeTruthy();
    expect(rendered.getByText(`hǎo`)).toBeTruthy();
  });

  expect(
    rendered.container.querySelectorAll(`[data-icon="close"]`),
  ).toHaveLength(0);

  const bookmarkedButton = rendered.getByRole(`button`, {
    name: `Bookmarked`,
  });
  expect(
    bookmarkedButton.querySelector(`[data-icon="bookmark-filled"]`),
  ).toBeInTheDocument();

  fireEvent.click(bookmarkedButton);
  await waitFor(() => {
    expect(
      rendered.getByRole(`menuitem`, { name: `Remove bookmark` }),
    ).toBeInTheDocument();
  });
  fireEvent.click(rendered.getByRole(`menuitem`, { name: `Remove bookmark` }));

  await waitFor(() => {
    const unbookmarkedButton = rendered.getByRole(`button`, {
      name: `Bookmark`,
    });
    expect(
      unbookmarkedButton.querySelector(`[data-icon="bookmark"]`),
    ).toBeInTheDocument();
  });
  expect(onSelect).not.toHaveBeenCalled();

  fireEvent.click(within(rendered.getByRole(`link`)).getByText(`good`));
  expect(onSelect).toHaveBeenCalledTimes(1);
});

test(`unmatched query renders clickable Try searching for suggestions`, async ({
  rizzle,
}) => {
  function Harness() {
    const [query, setQuery] = useState(`zzzznotaword`);
    return (
      <QuickSearchResults
        query={query}
        debounceMs={0}
        onChangeQuery={setQuery}
        onSelect={vi.fn()}
      />
    );
  }

  const rendered = render(<Harness />, { wrapper: providers(rizzle) });

  await waitFor(() => {
    expect(rendered.getByText(/No results for/u)).toBeTruthy();
    expect(rendered.getByText(`Try searching for`)).toBeTruthy();
  });

  fireEvent.click(rendered.getByRole(`button`, { name: `good` }));

  await waitFor(() => {
    expect(rendered.getByText(`好`)).toBeTruthy();
  });
});

test(`LibraryDictionarySearch shows idle prompt, card results, suggestions, and records picks`, async ({
  rizzle,
}) => {
  await rizzle.mutate.setSetting({
    key: quickSearchPickSetting.entity.marshalKey({}),
    value: quickSearchPickSetting.encodeStoredValue(
      {},
      { objectId: hanziWordPinyinlyObjectId(`好:good`) },
    ),
    historyId: `existing-recent`,
    now: new Date(2026, 9, 3, 11),
  });

  const rendered = render(<LibraryDictionarySearch />, {
    wrapper: providers(rizzle),
  });

  expect(
    rendered.getByText(
      `Try a character, word, or meaning to jump into the library.`,
    ),
  ).toBeTruthy();
  expect(rendered.queryByText(`Recent`)).toBeNull();

  const input = rendered.getByPlaceholderText(
    `Search by hanzi, pinyin, or English`,
  );

  fireEvent.change(input, { target: { value: `zzzznotaword` } });

  await waitFor(() => {
    expect(rendered.getByText(`Try searching for`)).toBeTruthy();
  });

  fireEvent.click(rendered.getByRole(`button`, { name: `good` }));

  await waitFor(() => {
    expect(rendered.getByText(`好`)).toBeTruthy();
    expect(rendered.getByText(`hǎo`)).toBeTruthy();
  });

  const link = rendered
    .getAllByRole(`link`)
    .find((el) => el.getAttribute(`href`) === `/library/%E5%A5%BD/good`);
  expect(link).toBeTruthy();
  const row = link?.parentElement;
  expect(row).toBeTruthy();

  fireEvent.click(within(row!).getByRole(`button`, { name: `Bookmark` }));

  await waitFor(() => {
    expect(
      within(row!).getByRole(`button`, { name: `Bookmarked` }),
    ).toBeTruthy();
  });

  fireEvent.click(within(link!).getByText(`good`));

  await waitFor(async () => {
    const history = await rizzle.replicache.query(async (tx) =>
      rizzle.query.settingHistory
        .byKey(tx, quickSearchPickSetting.entity.marshalKey({}))
        .toArray(),
    );
    expect(history).toHaveLength(2);
  });
});
