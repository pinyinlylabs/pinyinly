// @vitest-environment happy-dom

import type { HanziWord } from "#data/model.ts";
import {
  LibraryHanziMeaningBookmarkButton,
  LibraryHanziMeaningBookmarkButtonDisplay,
} from "#client/ui/LibraryHanziBookmarkMenu.tsx";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";
import { Pressable } from "react-native";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  useBookmarkToggle: vi.fn(),
}));

vi.mock(`#client/ui/hooks/useBookmarkToggle.ts`, () => ({
  useBookmarkToggle: mocks.useBookmarkToggle,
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

  return {
    DropdownMenu2: Object.assign(Root, {
      Trigger,
      Content,
      Item,
    }),
  };
});

beforeEach(() => {
  mocks.useBookmarkToggle.mockReturnValue({
    isBookmarked: false,
    isLoading: false,
    toggle: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test(`tapping an unbookmarked meaning immediately bookmarks without opening a menu`, () => {
  const onAdd = vi.fn();
  const onRemove = vi.fn();

  const { container } = render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked={false}
      isLoading={false}
      onAdd={onAdd}
      onRemove={onRemove}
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

  expect(onAdd).toHaveBeenCalledOnce();
  expect(onRemove).not.toHaveBeenCalled();
  expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
});

test(`tapping a bookmarked meaning opens a Remove bookmark confirmation menu`, () => {
  const onAdd = vi.fn();
  const onRemove = vi.fn();

  const { container } = render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked
      isLoading={false}
      onAdd={onAdd}
      onRemove={onRemove}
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

  expect(onAdd).not.toHaveBeenCalled();
  expect(onRemove).not.toHaveBeenCalled();
  expect(screen.getByRole(`menu`)).toBeInTheDocument();

  fireEvent.click(screen.getByRole(`menuitem`, { name: `Remove bookmark` }));

  expect(onRemove).toHaveBeenCalledOnce();
  expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
});

test(`disables bookmark actions while loading`, () => {
  const onAdd = vi.fn();
  const onRemove = vi.fn();

  const { rerender } = render(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked={false}
      isLoading
      onAdd={onAdd}
      onRemove={onRemove}
    />,
  );

  const bookmarkButton = screen.getByRole(`button`, { name: `Bookmark` });
  expect(bookmarkButton).toHaveAttribute(`aria-disabled`, `true`);
  fireEvent.click(bookmarkButton);
  expect(onAdd).not.toHaveBeenCalled();

  rerender(
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked
      isLoading
      onAdd={onAdd}
      onRemove={onRemove}
    />,
  );

  const bookmarkedButton = screen.getByRole(`button`, { name: `Bookmarked` });
  expect(bookmarkedButton).toHaveAttribute(`aria-disabled`, `true`);
  fireEvent.click(bookmarkedButton);
  expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
});

test(`stops press propagation to enclosing Pressable parents`, () => {
  const onParentPress = vi.fn();
  const onAdd = vi.fn();
  const onRemove = vi.fn();

  const { rerender } = render(
    <Pressable onPress={onParentPress}>
      <LibraryHanziMeaningBookmarkButtonDisplay
        isBookmarked={false}
        isLoading={false}
        onAdd={onAdd}
        onRemove={onRemove}
      />
    </Pressable>,
  );

  fireEvent.click(screen.getByRole(`button`, { name: `Bookmark` }));
  expect(onAdd).toHaveBeenCalledOnce();
  expect(onParentPress).not.toHaveBeenCalled();

  rerender(
    <Pressable onPress={onParentPress}>
      <LibraryHanziMeaningBookmarkButtonDisplay
        isBookmarked
        isLoading={false}
        onAdd={onAdd}
        onRemove={onRemove}
      />
    </Pressable>,
  );

  fireEvent.click(screen.getByRole(`button`, { name: `Bookmarked` }));
  expect(screen.getByRole(`menu`)).toBeInTheDocument();
  expect(onParentPress).not.toHaveBeenCalled();
});

test(`connects LibraryHanziMeaningBookmarkButton to useBookmarkToggle`, () => {
  const add = vi.fn();
  const remove = vi.fn();
  mocks.useBookmarkToggle.mockReturnValue({
    isBookmarked: false,
    isLoading: false,
    toggle: vi.fn(),
    add,
    remove,
  });

  const hanziWord = `好:good` as HanziWord;
  const { rerender } = render(
    <LibraryHanziMeaningBookmarkButton hanziWord={hanziWord} />,
  );

  expect(mocks.useBookmarkToggle).toHaveBeenCalledWith(hanziWord);
  fireEvent.click(screen.getByRole(`button`, { name: `Bookmark` }));
  expect(add).toHaveBeenCalledOnce();

  mocks.useBookmarkToggle.mockReturnValue({
    isBookmarked: true,
    isLoading: false,
    toggle: vi.fn(),
    add,
    remove,
  });

  rerender(<LibraryHanziMeaningBookmarkButton hanziWord={hanziWord} />);
  fireEvent.click(screen.getByRole(`button`, { name: `Bookmarked` }));
  fireEvent.click(screen.getByRole(`menuitem`, { name: `Remove bookmark` }));
  expect(remove).toHaveBeenCalledOnce();
});
