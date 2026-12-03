// @vitest-environment happy-dom

import type { CustomStudyListId, HanziWord } from "#data/model.ts";
import type { StudyListTreeNode } from "#data/studyLists.ts";
import {
  LibraryHanziMeaningBookmarkButton,
  LibraryHanziMeaningBookmarkButtonDisplay,
} from "#client/ui/LibraryHanziBookmarkMenu.tsx";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";
import { Pressable } from "react-native";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useWordStudyLists: vi.fn(),
  createModalLastProps: undefined as unknown,
}));

vi.mock(`#client/ui/hooks/useWordStudyLists.ts`, () => ({
  useWordStudyLists: mocks.useWordStudyLists,
}));

vi.mock(`#client/ui/StudyListFormModal.tsx`, () => ({
  StudyListFormModal: ({
    mode,
    onDismiss,
  }: {
    mode: { kind: string; onCreated?: (id: CustomStudyListId) => void };
    onDismiss: () => void;
  }) => {
    mocks.createModalLastProps = mode;
    return (
      <div data-testid="study-list-form-modal">
        <button
          type="button"
          onClick={() => {
            mode.onCreated?.(`new_list_id` as CustomStudyListId);
            onDismiss();
          }}
        >
          Confirm create list
        </button>
      </div>
    );
  },
}));

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: ({
    icon,
    size,
    tintColorClassName,
  }: {
    icon: string;
    size?: number;
    tintColorClassName?: string;
  }) => (
    <span data-icon={icon} data-size={size} data-tint={tintColorClassName} />
  ),
}));

vi.mock(`#client/ui/ScopedVariables.tsx`, () => ({
  ScopedVariables: ({
    children,
    variables,
  }: PropsWithChildren<{ variables: Record<string, string | number> }>) => (
    <span data-scoped-fg={variables[`--color-fg`]}>{children}</span>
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

beforeEach(() => {
  mocks.createModalLastProps = undefined;
  mocks.useWordStudyLists.mockReturnValue({
    isInGlobalBookmarks: false,
    memberListIds: new Set(),
    listCount: 0,
    isBookmarked: false,
    hasCustomLists: false,
    flatTree: [],
    isLoading: false,
    toggleGlobalBookmark: vi.fn(),
    toggleCustomList: vi.fn(),
    addToNewList: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function makeFlatTree(): {
  listA: CustomStudyListId;
  listB: CustomStudyListId;
  flatTree: StudyListTreeNode[];
} {
  const listA = `list_a` as CustomStudyListId;
  const listB = `list_b` as CustomStudyListId;
  return {
    listA,
    listB,
    flatTree: [
      {
        list: {
          listId: listA,
          name: `Textbook`,
          parentId: null,
          createdAt: new Date(2026, 0, 1),
        },
        depth: 0,
        path: `Textbook`,
        ancestors: [],
        children: [],
        directWordCount: 1,
        recursiveWordCount: 1,
      },
      {
        list: {
          listId: listB,
          name: `Chapter 1`,
          parentId: listA,
          createdAt: new Date(2026, 0, 2),
        },
        depth: 1,
        path: `Textbook / Chapter 1`,
        ancestors: [],
        children: [],
        directWordCount: 0,
        recursiveWordCount: 0,
      },
    ],
  };
}

test(`tapping an unbookmarked meaning without custom lists immediately bookmarks without opening a menu`, () => {
  const onToggleGlobalBookmark = vi.fn();

  const { container } = render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked={false}
      hasCustomLists={false}
      isLoading={false}
      onToggleGlobalBookmark={onToggleGlobalBookmark}
      onToggleCustomList={vi.fn()}
      onOpenCreateList={vi.fn()}
    />,
  );

  const button = screen.getByRole(`button`, { name: `Bookmark` });
  const icon = container.querySelector(`[data-icon="bookmark"]`);
  expect(icon).toBeInTheDocument();
  expect(icon).toHaveAttribute(`data-size`, `24`);
  expect(icon).toHaveAttribute(`data-tint`, `accent-muted-fg`);
  expect(
    container.querySelector(`[data-scoped-fg="var(--color-blue)"]`),
  ).not.toBeInTheDocument();

  fireEvent.click(button);

  expect(onToggleGlobalBookmark).toHaveBeenCalledOnce();
  expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
});

test(`tapping an unbookmarked meaning when custom lists exist opens the list picker without auto-bookmarking`, () => {
  const { listA, flatTree } = makeFlatTree();
  const onToggleGlobalBookmark = vi.fn();
  const onToggleCustomList = vi.fn();

  render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked={false}
      hasCustomLists
      flatTree={flatTree}
      isLoading={false}
      onToggleGlobalBookmark={onToggleGlobalBookmark}
      onToggleCustomList={onToggleCustomList}
      onOpenCreateList={vi.fn()}
    />,
  );

  const button = screen.getByRole(`button`, { name: `Add to study list` });
  fireEvent.click(button);

  expect(onToggleGlobalBookmark).not.toHaveBeenCalled();
  expect(onToggleCustomList).not.toHaveBeenCalled();
  expect(screen.getByRole(`menu`)).toBeInTheDocument();

  const addBookmarksItem = screen.getByRole(`menuitem`, {
    name: `Add to Bookmarks`,
  });
  const addTextbookItem = screen.getByRole(`menuitem`, {
    name: `Add to Textbook`,
  });
  expect(within(addBookmarksItem).getByText(`Bookmarks`)).toBeInTheDocument();
  expect(
    addBookmarksItem.querySelector(`[data-icon="plus"]`),
  ).toBeInTheDocument();
  expect(
    addTextbookItem.querySelector(`[data-icon="plus"]`),
  ).toBeInTheDocument();

  fireEvent.click(addTextbookItem);
  expect(onToggleCustomList).toHaveBeenCalledWith(listA);
  expect(screen.getByRole(`menu`)).toBeInTheDocument();
});

test(`tapping a bookmarked meaning without custom lists opens Add to new list and Remove bookmark`, () => {
  const onOpenCreateList = vi.fn();
  const onToggleGlobalBookmark = vi.fn();

  const { container } = render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked
      isInGlobalBookmarks
      listCount={1}
      hasCustomLists={false}
      isLoading={false}
      onToggleGlobalBookmark={onToggleGlobalBookmark}
      onToggleCustomList={vi.fn()}
      onOpenCreateList={onOpenCreateList}
    />,
  );

  const button = screen.getByRole(`button`, { name: `Bookmarked` });
  const icon = container.querySelector(`[data-icon="bookmark-filled"]`);
  expect(icon).toBeInTheDocument();
  expect(icon).toHaveAttribute(`data-size`, `24`);
  expect(icon).toHaveAttribute(`data-tint`, `accent-fg`);
  expect(
    container.querySelector(`[data-scoped-fg="var(--color-blue)"]`),
  ).toBeInTheDocument();

  fireEvent.click(button);

  expect(screen.getByRole(`menu`)).toBeInTheDocument();
  expect(
    screen.getByRole(`menuitem`, { name: `Add to new list...` }),
  ).toBeInTheDocument();

  fireEvent.click(screen.getByRole(`menuitem`, { name: `Remove bookmark` }));

  expect(onToggleGlobalBookmark).toHaveBeenCalledOnce();
  expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
});

test(`shows count badge when bookmarked in 2+ lists, uses plus/minus icons without checkboxes or Remove from all lists`, () => {
  const { listA, listB, flatTree } = makeFlatTree();
  const onToggleCustomList = vi.fn();
  const onToggleGlobalBookmark = vi.fn();

  render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked
      isInGlobalBookmarks
      memberListIds={new Set([listA])}
      listCount={2}
      hasCustomLists
      flatTree={flatTree}
      isLoading={false}
      onToggleGlobalBookmark={onToggleGlobalBookmark}
      onToggleCustomList={onToggleCustomList}
      onOpenCreateList={vi.fn()}
    />,
  );

  const button = screen.getByRole(`button`, { name: `Bookmarked in 2 lists` });
  expect(button).toHaveTextContent(`2`);

  fireEvent.click(button);

  expect(screen.queryAllByRole(`menuitemcheckbox`)).toHaveLength(0);
  expect(
    screen.queryByRole(`menuitem`, { name: /Remove from all lists/iu }),
  ).not.toBeInTheDocument();

  const removeBookmarksItem = screen.getByRole(`menuitem`, {
    name: `Remove from Bookmarks`,
  });
  const removeTextbookItem = screen.getByRole(`menuitem`, {
    name: `Remove from Textbook`,
  });
  const addChapter1Item = screen.getByRole(`menuitem`, {
    name: `Add to Chapter 1`,
  });

  expect(
    removeBookmarksItem.querySelector(`[data-icon="minus"]`),
  ).toHaveAttribute(`data-tint`, `accent-blue`);
  expect(
    removeTextbookItem.querySelector(`[data-icon="minus"]`),
  ).toHaveAttribute(`data-tint`, `accent-blue`);
  expect(addChapter1Item.querySelector(`[data-icon="plus"]`)).toHaveAttribute(
    `data-tint`,
    `accent-muted-fg`,
  );

  fireEvent.click(addChapter1Item);
  expect(onToggleCustomList).toHaveBeenCalledWith(listB);
  expect(screen.getByRole(`menu`)).toBeInTheDocument();

  fireEvent.click(removeBookmarksItem);
  expect(onToggleGlobalBookmark).toHaveBeenCalledOnce();
});

test(`forwards menuAlign to DropdownMenu.Content`, () => {
  const { flatTree } = makeFlatTree();

  render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked={false}
      hasCustomLists
      flatTree={flatTree}
      menuAlign="start"
      isLoading={false}
      onToggleGlobalBookmark={vi.fn()}
      onToggleCustomList={vi.fn()}
      onOpenCreateList={vi.fn()}
    />,
  );

  fireEvent.click(screen.getByRole(`button`, { name: `Add to study list` }));
  expect(screen.getByRole(`menu`)).toHaveAttribute(`data-align`, `start`);
});

test(`disables bookmark actions while loading`, () => {
  const onToggleGlobalBookmark = vi.fn();

  const { rerender } = render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked={false}
      isLoading
      onToggleGlobalBookmark={onToggleGlobalBookmark}
      onToggleCustomList={vi.fn()}
      onOpenCreateList={vi.fn()}
    />,
  );

  const bookmarkButton = screen.getByRole(`button`, { name: `Bookmark` });
  expect(bookmarkButton).toHaveAttribute(`aria-disabled`, `true`);
  fireEvent.click(bookmarkButton);
  expect(onToggleGlobalBookmark).not.toHaveBeenCalled();

  rerender(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked
      isLoading
      onToggleGlobalBookmark={onToggleGlobalBookmark}
      onToggleCustomList={vi.fn()}
      onOpenCreateList={vi.fn()}
    />,
  );

  const bookmarkedButton = screen.getByRole(`button`, { name: `Bookmarked` });
  expect(bookmarkedButton).toHaveAttribute(`aria-disabled`, `true`);
  fireEvent.click(bookmarkedButton);
  expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
});

test(`stops press propagation to enclosing Pressable parents`, () => {
  const onParentPress = vi.fn();
  const onToggleGlobalBookmark = vi.fn();

  const { rerender } = render(
    <Pressable onPress={onParentPress}>
      <LibraryHanziMeaningBookmarkButtonDisplay
        isBookmarked={false}
        isLoading={false}
        onToggleGlobalBookmark={onToggleGlobalBookmark}
        onToggleCustomList={vi.fn()}
        onOpenCreateList={vi.fn()}
      />
    </Pressable>,
  );

  fireEvent.click(screen.getByRole(`button`, { name: `Bookmark` }));
  expect(onToggleGlobalBookmark).toHaveBeenCalledOnce();
  expect(onParentPress).not.toHaveBeenCalled();

  rerender(
    <Pressable onPress={onParentPress}>
      <LibraryHanziMeaningBookmarkButtonDisplay
        isBookmarked
        isLoading={false}
        onToggleGlobalBookmark={onToggleGlobalBookmark}
        onToggleCustomList={vi.fn()}
        onOpenCreateList={vi.fn()}
      />
    </Pressable>,
  );

  fireEvent.click(screen.getByRole(`button`, { name: `Bookmarked` }));
  expect(screen.getByRole(`menu`)).toBeInTheDocument();
  expect(onParentPress).not.toHaveBeenCalled();
});

test(`connects LibraryHanziMeaningBookmarkButton to useWordStudyLists and opens create modal`, async () => {
  const toggleGlobalBookmark = vi.fn();
  const toggleCustomList = vi.fn();
  const { flatTree } = makeFlatTree();
  mocks.useWordStudyLists.mockReturnValue({
    isInGlobalBookmarks: false,
    memberListIds: new Set(),
    listCount: 0,
    isBookmarked: false,
    hasCustomLists: true,
    flatTree,
    isLoading: false,
    toggleGlobalBookmark,
    toggleCustomList,
    addToNewList: vi.fn(),
  });

  const hanziWord = `好:good` as HanziWord;
  const { rerender } = render(
    <LibraryHanziMeaningBookmarkButton hanziWord={hanziWord} />,
  );

  expect(mocks.useWordStudyLists).toHaveBeenCalledWith(hanziWord);
  fireEvent.click(screen.getByRole(`button`, { name: `Add to study list` }));
  expect(toggleGlobalBookmark).not.toHaveBeenCalled();
  expect(screen.getByRole(`menu`)).toBeInTheDocument();
  fireEvent.click(screen.getByRole(`button`, { name: `Add to study list` }));
  expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();

  mocks.useWordStudyLists.mockReturnValue({
    isInGlobalBookmarks: true,
    memberListIds: new Set(),
    listCount: 1,
    isBookmarked: true,
    hasCustomLists: false,
    flatTree: [],
    isLoading: false,
    toggleGlobalBookmark,
    toggleCustomList,
    addToNewList: vi.fn(),
  });

  rerender(<LibraryHanziMeaningBookmarkButton hanziWord={hanziWord} />);
  fireEvent.click(screen.getByRole(`button`, { name: `Bookmarked` }));
  fireEvent.click(screen.getByRole(`menuitem`, { name: `Add to new list...` }));

  expect(
    await screen.findByTestId(`study-list-form-modal`),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole(`button`, { name: `Confirm create list` }));
  expect(toggleCustomList).toHaveBeenCalledWith(`new_list_id`);
});
