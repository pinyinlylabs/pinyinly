// @vitest-environment happy-dom

import { DbProvider } from "#client/ui/DbProvider.tsx";
import { TrpcProvider } from "#client/ui/TrpcProvider.tsx";
import { useNewQueryClient } from "#client/ui/hooks/useNewQueryClient.ts";
import { RizzleProvider } from "#client/ui/RizzleProvider.tsx";
import { SkillWordRows } from "#client/ui/SkillWordRows.tsx";
import { BookmarkList } from "#client/ui/BookmarkList.tsx";
import type { Rizzle } from "#data/rizzleSchema.ts";
import { hanziWordToGlossTyped, hanziWordToPinyinTyped } from "#data/skills.ts";
import {
  getStudyWordKeyParams,
  studyListWordSortOrderSetting,
  studyWordItemSetting,
} from "#data/userSettings.ts";
import { Rating } from "#util/fsrs.ts";
import { testWithRizzle } from "#test/util/rizzleHelpers.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { format } from "date-fns/format";
import type { PropsWithChildren, ReactElement } from "react";
import { afterEach, beforeEach, expect, vi } from "vitest";

vi.mock(import(`#client/ui/Icon.tsx`), () => ({
  Icon: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

vi.mock(`expo-router`, () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ children, href }: PropsWithChildren<{ href: string }>) => (
    <a href={href}>{children}</a>
  ),
}));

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

  function Content({
    children,
    align,
  }: PropsWithChildren<{ align?: `start` | `end` }>) {
    const menu = React.useContext(MenuContext);
    return menu.open ? (
      <div role="menu" data-align={align}>
        {children}
      </div>
    ) : null;
  }

  function Item({
    children,
    disabled,
    closeOnPress = true,
    accessibilityLabel,
    onPress,
  }: PropsWithChildren<{
    disabled?: boolean;
    closeOnPress?: boolean;
    accessibilityLabel?: string;
    onPress?: () => void;
  }>) {
    const menu = React.useContext(MenuContext);
    return (
      <button
        type="button"
        role="menuitem"
        aria-label={accessibilityLabel}
        disabled={disabled}
        onClick={() => {
          onPress?.();
          if (closeOnPress) {
            menu.setOpen(false);
          }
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

  return {
    DropdownMenu: Object.assign(Root, {
      Trigger,
      Content,
      Item,
      Label,
      Separator,
    }),
  };
});

const test = testWithRizzle;

beforeEach(() => {
  vi.useFakeTimers({ toFake: [`Date`] });
  vi.setSystemTime(new Date(2026, 9, 3, 12));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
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
            <DbProvider>{children}</DbProvider>
          </RizzleProvider.Context.Provider>
        </QueryClientProvider>
      </TrpcProvider>
    );
  };
}

test(`uses shared HSK rows in dated groups without notes or removal buttons`, async ({
  rizzle,
}) => {
  const newest = new Date(2026, 9, 3, 12);
  const older = new Date(2026, 9, 2, 12);
  for (const [word, createdAt] of [
    [`你好:hello`, newest],
    [`好:good`, older],
  ] as const) {
    const keyParams = getStudyWordKeyParams(word);
    await rizzle.mutate.setSetting({
      key: studyWordItemSetting.entity.marshalKey(keyParams),
      value: studyWordItemSetting.encodeStoredValue(keyParams, {
        ...keyParams,
        createdAt,
      }),
      now: new Date(),
      skipHistory: true,
    });
  }
  const rendered = render(<BookmarkList />, { wrapper: providers(rizzle) });
  await waitFor(() => {
    expect(rendered.getByText(`Bookmarks (2)`)).toBeTruthy();
    expect(rendered.getByText(`hello`)).toBeTruthy();
    expect(rendered.getByText(`hǎo`)).toBeTruthy();
    expect(rendered.getByText(`Today`)).toBeTruthy();
    expect(rendered.getByText(`Yesterday`)).toBeTruthy();
  });
  expect(
    rendered
      .getByText(`Today`)
      .compareDocumentPosition(rendered.getByText(`Yesterday`)) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).not.toBe(0);
  expect(
    rendered.container.querySelectorAll(`[data-icon="close"]`),
  ).toHaveLength(0);
  expect(
    rendered.container.querySelectorAll(`[data-icon="chevron-right"]`),
  ).toHaveLength(2);
  expect(rendered.container.textContent).not.toContain(`Note`);
  expect(rendered.container.querySelectorAll(`a`)).toHaveLength(2);

  const shared = render(
    <SkillWordRows hanziWords={[`你好:hello`]} showHskLozenges={false} />,
    {
      wrapper: providers(rizzle),
    },
  );
  await waitFor(() => {
    expect(shared.getByText(`hello`)).toBeTruthy();
  });
  const studyRow = rendered.container.querySelector(`a`);
  const hskRow = shared.container.querySelector(`a`);
  expect(studyRow?.textContent).toBe(hskRow?.textContent);
  expect(studyRow?.querySelectorAll(`[style*="left"]`)).toHaveLength(3);
  const sharedText = within(shared.container).getByText(`hello`);
  const glossAndProgress = sharedText.parentElement?.parentElement;
  expect(glossAndProgress?.contains(sharedText)).toBe(true);
  expect(glossAndProgress?.querySelector(`[style*="left"]`)).not.toBeNull();
  expect(
    within(shared.container).getByRole(`progressbar`),
  ).toHaveAccessibleName(`Not Started proficiency`);

  await act(async () => {
    await rizzle.mutate.setSetting({
      key: studyWordItemSetting.entity.marshalKey({ hanziWord: `你好:hello` }),
      value: null,
      now: new Date(),
      skipHistory: true,
    });
  });
  await waitFor(() => {
    expect(rendered.queryByText(`Today`)).toBeNull();
    expect(rendered.getByText(`Bookmarks (1)`)).toBeTruthy();
  });
  shared.unmount();
  rendered.unmount();
});

test(`orders words within a day by when they were added`, async ({
  rizzle,
}) => {
  for (const [word, createdAt] of [
    [`好:good`, new Date(2026, 9, 3, 9)],
    [`你好:hello`, new Date(2026, 9, 3, 10)],
  ] as const) {
    const keyParams = getStudyWordKeyParams(word);
    await rizzle.mutate.setSetting({
      key: studyWordItemSetting.entity.marshalKey(keyParams),
      value: studyWordItemSetting.encodeStoredValue(keyParams, {
        ...keyParams,
        createdAt,
      }),
      now: new Date(),
      skipHistory: true,
    });
  }

  const rendered = render(<BookmarkList />, { wrapper: providers(rizzle) });
  await waitFor(() => {
    expect(rendered.getByText(`hello`)).toBeTruthy();
    expect(rendered.getByText(`good`)).toBeTruthy();
  });
  expect(
    rendered
      .getByText(`你好`)
      .compareDocumentPosition(rendered.getByText(`好`)) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).not.toBe(0);
  rendered.unmount();
});

test(`shows HSK labels beside words without a leading indentation column`, async ({
  rizzle,
}) => {
  const keyParams = getStudyWordKeyParams(`一:one`);
  await rizzle.mutate.setSetting({
    key: studyWordItemSetting.entity.marshalKey(keyParams),
    value: studyWordItemSetting.encodeStoredValue(keyParams, {
      ...keyParams,
      createdAt: new Date(),
    }),
    now: new Date(),
    skipHistory: true,
  });
  const rendered = render(<BookmarkList />, { wrapper: providers(rizzle) });
  await waitFor(() => {
    expect(rendered.getByText(`one`)).toBeTruthy();
    expect(rendered.getByText(`HSK 1`)).toBeTruthy();
  });
  const hskLabel = rendered.getByText(`HSK 1`);
  const hanzi = rendered.getByText(`一`);
  expect(hanzi.parentElement?.parentElement?.contains(hskLabel)).toBe(true);
  const row = rendered.container.querySelector(`a`)?.firstElementChild;
  expect(row?.firstElementChild?.contains(hanzi)).toBe(true);
  rendered.unmount();
});

test(`shows older dates without the Added prefix`, async ({ rizzle }) => {
  const createdAt = new Date(2026, 8, 30, 23, 59);
  const keyParams = getStudyWordKeyParams(`你好:hello`);
  await rizzle.mutate.setSetting({
    key: studyWordItemSetting.entity.marshalKey(keyParams),
    value: studyWordItemSetting.encodeStoredValue(keyParams, {
      ...keyParams,
      createdAt,
    }),
    now: new Date(),
    skipHistory: true,
  });
  const rendered = render(<BookmarkList />, { wrapper: providers(rizzle) });
  await waitFor(() => {
    expect(rendered.getByText(format(createdAt, `MMM d, yyyy`))).toBeTruthy();
  });
  expect(rendered.queryByText(/^Added /u)).toBeNull();
  rendered.unmount();
});

test(`switches sort order between newest, oldest, and proficiency options and persists choice`, async ({
  rizzle,
}) => {
  for (const [word, createdAt] of [
    [`好:good`, new Date(2026, 9, 2, 10)],
    [`你好:hello`, new Date(2026, 9, 3, 10)],
  ] as const) {
    const keyParams = getStudyWordKeyParams(word);
    await rizzle.mutate.setSetting({
      key: studyWordItemSetting.entity.marshalKey(keyParams),
      value: studyWordItemSetting.encodeStoredValue(keyParams, {
        ...keyParams,
        createdAt,
      }),
      now: new Date(),
      skipHistory: true,
    });
  }

  for (const [index, skill] of [
    hanziWordToGlossTyped(`好:good`),
    hanziWordToPinyinTyped(`好:good`),
  ].entries()) {
    await rizzle.mutate.rateSkill({
      id: `rating-${index}`,
      reviewId: `rating-review-${index}`,
      skill,
      rating: Rating.Good,
      now: Date.now(),
      durationMs: 1000,
    });
  }

  const rendered = render(<BookmarkList showSortControl />, {
    wrapper: providers(rizzle),
  });

  await waitFor(() => {
    expect(rendered.getByText(`hello`)).toBeTruthy();
    expect(rendered.getByText(`good`)).toBeTruthy();
  });

  const sortTrigger = rendered.getByRole(`button`, {
    name: `Sort order: Newest first`,
  });
  expect(
    rendered
      .getByText(`Today`)
      .compareDocumentPosition(rendered.getByText(`Yesterday`)) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).not.toBe(0);

  fireEvent.click(sortTrigger);
  fireEvent.click(screen.getByRole(`menuitem`, { name: `Oldest first` }));

  await waitFor(() => {
    expect(
      rendered.getByRole(`button`, { name: `Sort order: Oldest first` }),
    ).toBeInTheDocument();
    expect(
      rendered
        .getByText(`Yesterday`)
        .compareDocumentPosition(rendered.getByText(`Today`)) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
  });

  const storedSort = await rizzle.replicache.query(async (tx) =>
    rizzle.query.setting.get(tx, {
      key: studyListWordSortOrderSetting.entity.marshalKey({
        scope: `bookmarks`,
      }),
    }),
  );
  expect(
    studyListWordSortOrderSetting.decode(
      { scope: `bookmarks` },
      storedSort?.value,
    ),
  ).toEqual({ scope: `bookmarks`, order: `added-asc` });

  fireEvent.click(
    rendered.getByRole(`button`, { name: `Sort order: Oldest first` }),
  );
  fireEvent.click(
    screen.getByRole(`menuitem`, { name: `Highest proficiency` }),
  );

  await waitFor(() => {
    expect(rendered.queryByText(`Today`)).toBeNull();
    expect(rendered.queryByText(`Yesterday`)).toBeNull();
    expect(
      rendered
        .getByText(`好`)
        .compareDocumentPosition(rendered.getByText(`你好`)) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
  });

  fireEvent.click(
    rendered.getByRole(`button`, { name: `Sort order: Highest proficiency` }),
  );
  fireEvent.click(screen.getByRole(`menuitem`, { name: `Lowest proficiency` }));

  await waitFor(() => {
    expect(
      rendered
        .getByText(`你好`)
        .compareDocumentPosition(rendered.getByText(`好`)) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
  });

  rendered.unmount();
});

test(`renders leading bookmark button before the word link while keeping chevron at the trailing edge`, async ({
  rizzle,
}) => {
  const keyParams = getStudyWordKeyParams(`你好:hello`);
  await rizzle.mutate.setSetting({
    key: studyWordItemSetting.entity.marshalKey(keyParams),
    value: studyWordItemSetting.encodeStoredValue(keyParams, {
      ...keyParams,
      createdAt: new Date(2026, 9, 3, 10),
    }),
    now: new Date(),
    skipHistory: true,
  });

  const rendered = render(<BookmarkList showBookmarkAction />, {
    wrapper: providers(rizzle),
  });

  await waitFor(() => {
    expect(rendered.getByText(`hello`)).toBeTruthy();
  });

  const bookmarkButton = rendered.getByRole(`button`, { name: `Bookmarked` });
  const link = rendered.container.querySelector(`a`);
  expect(link).not.toBeNull();
  expect(link?.contains(bookmarkButton)).toBe(false);
  expect(
    bookmarkButton.compareDocumentPosition(link!) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).not.toBe(0);
  expect(
    link?.querySelector(`[data-icon="chevron-right"]`),
  ).toBeInTheDocument();

  rendered.unmount();
});

test(`SkillWordRows supports ascending and descending proficiency sortOrder`, async ({
  rizzle,
}) => {
  for (const [index, skill] of [
    hanziWordToGlossTyped(`好:good`),
    hanziWordToPinyinTyped(`好:good`),
  ].entries()) {
    await rizzle.mutate.rateSkill({
      id: `sort-rating-${index}`,
      reviewId: `sort-rating-review-${index}`,
      skill,
      rating: Rating.Good,
      now: Date.now(),
      durationMs: 1000,
    });
  }

  const descRendered = render(
    <SkillWordRows
      hanziWords={[`你好:hello`, `好:good`]}
      sortOrder="proficiency-desc"
    />,
    { wrapper: providers(rizzle) },
  );
  await waitFor(() => {
    expect(descRendered.getByText(`hello`)).toBeTruthy();
    expect(descRendered.getByText(`good`)).toBeTruthy();
    expect(
      descRendered
        .getByText(`好`)
        .compareDocumentPosition(descRendered.getByText(`你好`)) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
  });
  descRendered.unmount();

  const ascRendered = render(
    <SkillWordRows
      hanziWords={[`你好:hello`, `好:good`]}
      sortOrder="proficiency-asc"
    />,
    { wrapper: providers(rizzle) },
  );
  await waitFor(() => {
    expect(ascRendered.getByText(`hello`)).toBeTruthy();
    expect(ascRendered.getByText(`good`)).toBeTruthy();
    expect(
      ascRendered
        .getByText(`你好`)
        .compareDocumentPosition(ascRendered.getByText(`好`)) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
  });
  ascRendered.unmount();
});
