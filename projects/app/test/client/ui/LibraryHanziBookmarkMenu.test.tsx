// @vitest-environment happy-dom

import type { CustomStudyListId, HanziWord } from "#data/model.ts";
import type { StudyListTreeNode } from "#data/studyLists.ts";
import {
  LibraryHanziMeaningBookmarkButton,
  LibraryHanziMeaningBookmarkButtonDisplay,
} from "#client/ui/LibraryHanziBookmarkMenu.tsx";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

vi.mock(`#client/ui/DropdownMenu2.tsx`, async () => {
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
  }: PropsWithChildren<{
    disabled?: boolean;
    onPress?: () => void;
  }>) {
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
    DropdownMenu2: Object.assign(Root, {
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
    quickAddTarget: { kind: `bookmarks` },
    isLoading: false,
    quickAdd: vi.fn(),
    toggleGlobalBookmark: vi.fn(),
    toggleCustomList: vi.fn(),
    addToNewList: vi.fn(),
    removeFromAllLists: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test(`tapping an unbookmarked meaning immediately bookmarks without opening a menu`, () => {
  const onQuickAdd = vi.fn();
  const onRemoveAll = vi.fn();

  const { container } = render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked={false}
      isLoading={false}
      onQuickAdd={onQuickAdd}
      onToggleGlobalBookmark={vi.fn()}
      onToggleCustomList={vi.fn()}
      onOpenCreateList={vi.fn()}
      onRemoveAll={onRemoveAll}
    />,
  );

  const button = screen.getByRole(`button`, { name: `Bookmark` });
  const icon = container.querySelector(`[data-icon="bookmark"]`);
  expect(icon).toBeInTheDocument();
  expect(icon).toHaveAttribute(`data-size`, `20`);
  expect(icon).toHaveAttribute(`data-tint`, `accent-muted-fg`);
  expect(
    container.querySelector(`[data-scoped-fg="var(--color-blue)"]`),
  ).not.toBeInTheDocument();

  fireEvent.click(button);

  expect(onQuickAdd).toHaveBeenCalledOnce();
  expect(onRemoveAll).not.toHaveBeenCalled();
  expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
});

test(`tapping a bookmarked meaning without custom lists opens Add to new list and Remove bookmark`, () => {
  const onOpenCreateList = vi.fn();
  const onRemoveAll = vi.fn();

  const { container } = render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked
      isInGlobalBookmarks
      listCount={1}
      hasCustomLists={false}
      isLoading={false}
      onQuickAdd={vi.fn()}
      onToggleGlobalBookmark={vi.fn()}
      onToggleCustomList={vi.fn()}
      onOpenCreateList={onOpenCreateList}
      onRemoveAll={onRemoveAll}
    />,
  );

  const button = screen.getByRole(`button`, { name: `Bookmarked` });
  const icon = container.querySelector(`[data-icon="bookmark-filled"]`);
  expect(icon).toBeInTheDocument();
  expect(icon).toHaveAttribute(`data-size`, `20`);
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

  expect(onRemoveAll).toHaveBeenCalledOnce();
  expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
});

test(`shows count badge when bookmarked in 2+ lists and toggles custom lists`, () => {
  const listA = `list_a` as CustomStudyListId;
  const listB = `list_b` as CustomStudyListId;
  const flatTree: StudyListTreeNode[] = [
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
  ];
  const onToggleCustomList = vi.fn();
  const onToggleGlobalBookmark = vi.fn();
  const onRemoveAll = vi.fn();

  render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked
      isInGlobalBookmarks
      memberListIds={new Set([listA])}
      listCount={2}
      hasCustomLists
      flatTree={flatTree}
      isLoading={false}
      onQuickAdd={vi.fn()}
      onToggleGlobalBookmark={onToggleGlobalBookmark}
      onToggleCustomList={onToggleCustomList}
      onOpenCreateList={vi.fn()}
      onRemoveAll={onRemoveAll}
    />,
  );

  const button = screen.getByRole(`button`, { name: `Bookmarked in 2 lists` });
  expect(button).toHaveTextContent(`2`);

  fireEvent.click(button);

  const bookmarksCheckbox = screen.getByRole(`menuitemcheckbox`, {
    name: `Bookmarks`,
  });
  const textbookCheckbox = screen.getByRole(`menuitemcheckbox`, {
    name: `Textbook`,
  });
  const ch1Checkbox = screen.getByRole(`menuitemcheckbox`, {
    name: `Chapter 1`,
  });
  expect(bookmarksCheckbox).toHaveAttribute(`aria-checked`, `true`);
  expect(textbookCheckbox).toHaveAttribute(`aria-checked`, `true`);
  expect(ch1Checkbox).toHaveAttribute(`aria-checked`, `false`);

  fireEvent.click(ch1Checkbox);
  expect(onToggleCustomList).toHaveBeenCalledWith(listB);
  expect(screen.getByRole(`menu`)).toBeInTheDocument();

  fireEvent.click(bookmarksCheckbox);
  expect(onToggleGlobalBookmark).toHaveBeenCalledOnce();

  fireEvent.click(
    screen.getByRole(`menuitem`, { name: `Remove from all lists` }),
  );
  expect(onRemoveAll).toHaveBeenCalledOnce();
});

test(`disables bookmark actions while loading`, () => {
  const onQuickAdd = vi.fn();
  const onRemoveAll = vi.fn();

  const { rerender } = render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked={false}
      isLoading
      onQuickAdd={onQuickAdd}
      onToggleGlobalBookmark={vi.fn()}
      onToggleCustomList={vi.fn()}
      onOpenCreateList={vi.fn()}
      onRemoveAll={onRemoveAll}
    />,
  );

  const bookmarkButton = screen.getByRole(`button`, { name: `Bookmark` });
  expect(bookmarkButton).toHaveAttribute(`aria-disabled`, `true`);
  fireEvent.click(bookmarkButton);
  expect(onQuickAdd).not.toHaveBeenCalled();

  rerender(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked
      isLoading
      onQuickAdd={onQuickAdd}
      onToggleGlobalBookmark={vi.fn()}
      onToggleCustomList={vi.fn()}
      onOpenCreateList={vi.fn()}
      onRemoveAll={onRemoveAll}
    />,
  );

  const bookmarkedButton = screen.getByRole(`button`, { name: `Bookmarked` });
  expect(bookmarkedButton).toHaveAttribute(`aria-disabled`, `true`);
  fireEvent.click(bookmarkedButton);
  expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
});

test(`stops press propagation to enclosing Pressable parents`, () => {
  const onParentPress = vi.fn();
  const onQuickAdd = vi.fn();

  const { rerender } = render(
    <Pressable onPress={onParentPress}>
      <LibraryHanziMeaningBookmarkButtonDisplay
        isBookmarked={false}
        isLoading={false}
        onQuickAdd={onQuickAdd}
        onToggleGlobalBookmark={vi.fn()}
        onToggleCustomList={vi.fn()}
        onOpenCreateList={vi.fn()}
        onRemoveAll={vi.fn()}
      />
    </Pressable>,
  );

  fireEvent.click(screen.getByRole(`button`, { name: `Bookmark` }));
  expect(onQuickAdd).toHaveBeenCalledOnce();
  expect(onParentPress).not.toHaveBeenCalled();

  rerender(
    <Pressable onPress={onParentPress}>
      <LibraryHanziMeaningBookmarkButtonDisplay
        isBookmarked
        isLoading={false}
        onQuickAdd={onQuickAdd}
        onToggleGlobalBookmark={vi.fn()}
        onToggleCustomList={vi.fn()}
        onOpenCreateList={vi.fn()}
        onRemoveAll={vi.fn()}
      />
    </Pressable>,
  );

  fireEvent.click(screen.getByRole(`button`, { name: `Bookmarked` }));
  expect(screen.getByRole(`menu`)).toBeInTheDocument();
  expect(onParentPress).not.toHaveBeenCalled();
});

test(`connects LibraryHanziMeaningBookmarkButton to useWordStudyLists and opens create modal`, async () => {
  const quickAdd = vi.fn();
  const toggleCustomList = vi.fn();
  const removeFromAllLists = vi.fn();
  mocks.useWordStudyLists.mockReturnValue({
    isInGlobalBookmarks: false,
    memberListIds: new Set(),
    listCount: 0,
    isBookmarked: false,
    hasCustomLists: false,
    flatTree: [],
    quickAddTarget: {
      kind: `custom`,
      list: {
        listId: `ch1` as CustomStudyListId,
        name: `Chapter 1`,
        parentId: null,
        createdAt: new Date(2026, 0, 1),
      },
    },
    isLoading: false,
    quickAdd,
    toggleGlobalBookmark: vi.fn(),
    toggleCustomList,
    addToNewList: vi.fn(),
    removeFromAllLists,
  });

  const hanziWord = `好:good` as HanziWord;
  const { rerender } = render(
    <LibraryHanziMeaningBookmarkButton hanziWord={hanziWord} />,
  );

  expect(mocks.useWordStudyLists).toHaveBeenCalledWith(hanziWord);
  fireEvent.click(
    screen.getByRole(`button`, { name: `Bookmark to Chapter 1` }),
  );
  expect(quickAdd).toHaveBeenCalledOnce();

  mocks.useWordStudyLists.mockReturnValue({
    isInGlobalBookmarks: true,
    memberListIds: new Set(),
    listCount: 1,
    isBookmarked: true,
    hasCustomLists: false,
    flatTree: [],
    quickAddTarget: { kind: `bookmarks` },
    isLoading: false,
    quickAdd,
    toggleGlobalBookmark: vi.fn(),
    toggleCustomList,
    addToNewList: vi.fn(),
    removeFromAllLists,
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
