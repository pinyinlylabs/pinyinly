// @vitest-environment happy-dom

import type { SkillQueueContextValue } from "#client/ui/contexts.ts";
import { QuizQueueButton } from "#client/ui/QuizQueueButton.tsx";
import type { CustomStudyListId } from "#data/model.ts";
import type { SkillReviewQueue } from "#data/skills.ts";
import { buildStudyListTree, flattenStudyListTree } from "#data/studyLists.ts";
import {
  practiceMeaningUserToggleSetting,
  practicePronunciationUserToggleSetting,
  practiceWritingUserToggleSetting,
  soundEffectsUserToggleSetting,
  studyBookmarksUserToggleSetting,
  studyIncludeOtherDueReviewsUserToggleSetting,
} from "#data/userSettings.ts";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  skillQueue: undefined as unknown as SkillQueueContextValue,
  settingState: new Map<unknown, { enabled: boolean; isLoading?: boolean }>(),
  setEnabledBySetting: new Map<unknown, ReturnType<typeof vi.fn>>(),
  studyLists: {
    lists: [] as ReturnType<typeof buildStudyListTree>[number][`list`][],
    tree: [] as ReturnType<typeof buildStudyListTree>,
    flatTree: [] as ReturnType<typeof flattenStudyListTree>,
    enabledByListId: new Map<CustomStudyListId, boolean>(),
    isLoading: false,
    setSubtreeStudyEnabled: vi.fn(),
    commitStudyListSettings: vi.fn(async () => {}),
  },
}));

vi.mock(`expo-router`, () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock(`#client/ui/hooks/useSkillQueue.ts`, () => ({
  useSkillQueue: () => mocks.skillQueue,
}));

vi.mock(`#client/ui/hooks/useStudyLists.ts`, () => ({
  useStudyLists: () => mocks.studyLists,
}));

vi.mock(`#client/ui/hooks/useUserSettingToggle.ts`, () => ({
  useUserSettingToggle: (setting: unknown) => {
    const state = mocks.settingState.get(setting) ?? {
      enabled: true,
      isLoading: false,
    };
    let setEnabled = mocks.setEnabledBySetting.get(setting);
    if (setEnabled == null) {
      setEnabled = vi.fn();
      mocks.setEnabledBySetting.set(setting, setEnabled);
    }
    return {
      isLoading: state.isLoading ?? false,
      isEnabled: state.enabled,
      setEnabled,
    };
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

vi.mock(`#client/ui/QuizQueueLozenge.tsx`, () => ({
  QuizQueueLozenge: () => <span data-testid="quiz-queue-lozenge" />,
}));

vi.mock(`#client/ui/DropdownMenu.tsx`, async () => {
  const React = await import(`react`);
  const MenuContext = React.createContext<{
    open: boolean;
    setOpen: (open: boolean) => void;
  }>({ open: false, setOpen: () => {} });
  const SubMenuContext = React.createContext<{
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
  }: {
    children: ReactElement<{ onPress?: (event: unknown) => void }>;
  }) {
    const menu = React.useContext(MenuContext);
    const childOnPress = children.props.onPress;
    return React.cloneElement(children, {
      onPress: (event: unknown) => {
        childOnPress?.(event);
        menu.setOpen(!menu.open);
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

  function CheckboxItem({
    children,
    checked,
    indeterminate,
    disabled,
    closeOnPress = true,
    onCheckedChange,
  }: PropsWithChildren<{
    checked?: boolean;
    indeterminate?: boolean;
    disabled?: boolean;
    closeOnPress?: boolean;
    onCheckedChange?: (checked: boolean) => void;
  }>) {
    const menu = React.useContext(MenuContext);
    return (
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={indeterminate ? `mixed` : checked}
        data-close-on-press={String(closeOnPress)}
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

  function Label({ children }: PropsWithChildren) {
    return <div>{children}</div>;
  }

  function Separator() {
    return <hr />;
  }

  function Sub({ children }: PropsWithChildren) {
    const [open, setOpen] = React.useState(false);
    return (
      <SubMenuContext.Provider value={{ open, setOpen }}>
        <div data-testid="submenu">{children}</div>
      </SubMenuContext.Provider>
    );
  }

  function SubTrigger({ children }: PropsWithChildren) {
    const sub = React.useContext(SubMenuContext);
    return (
      <div
        role="menuitem"
        tabIndex={0}
        onClick={() => {
          sub.setOpen(!sub.open);
        }}
        onKeyDown={() => {}}
      >
        {children}
      </div>
    );
  }

  function SubContent({ children }: PropsWithChildren) {
    const sub = React.useContext(SubMenuContext);
    if (!sub.open) {
      return null;
    }
    return (
      <div role="menu">
        <button
          type="button"
          onClick={() => {
            sub.setOpen(false);
          }}
        >
          Back
        </button>
        {children}
      </div>
    );
  }

  function useClose() {
    const menu = React.useContext(MenuContext);
    return () => {
      menu.setOpen(false);
    };
  }

  return {
    DropdownMenu: Object.assign(Root, {
      Trigger,
      Content,
      Item,
      CheckboxItem,
      Label,
      Separator,
      Sub,
      SubTrigger,
      SubContent,
      useClose,
    }),
  };
});

function createReviewQueue(
  overrides: Partial<SkillReviewQueue> = {},
): SkillReviewQueue {
  return {
    items: [],
    blockedCount: 0,
    retryCount: 0,
    dueCount: 4,
    newContentCount: 7,
    newDifficultyCount: 0,
    newDueAt: null,
    newOverDueAt: null,
    overDueCount: 12,
    ...overrides,
  };
}

beforeEach(() => {
  mocks.push.mockReset();
  mocks.settingState.clear();
  mocks.setEnabledBySetting.clear();
  mocks.studyLists = {
    lists: [],
    tree: [],
    flatTree: [],
    enabledByListId: new Map(),
    isLoading: false,
    setSubtreeStudyEnabled: vi.fn(),
    commitStudyListSettings: vi.fn(async () => {}),
  };
  mocks.settingState.set(studyIncludeOtherDueReviewsUserToggleSetting, {
    enabled: false,
  });
  mocks.skillQueue = {
    loading: false,
    reviewQueue: createReviewQueue(),
  };
});

afterEach(() => {
  cleanup();
});

describe(`QuizQueueButton`, () => {
  test(`opens the queue dropdown and shows overdue, due, and new icons and subtle zero stats`, () => {
    mocks.skillQueue = {
      loading: false,
      reviewQueue: createReviewQueue({
        overDueCount: 0,
        dueCount: 4,
        newContentCount: 0,
      }),
    };
    const { container } = render(<QuizQueueButton />);

    expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole(`button`, { name: `Quiz queue` }));

    expect(screen.getByText(`Overdue`)).toBeInTheDocument();
    expect(screen.getByText(`Due`)).toBeInTheDocument();
    expect(screen.getByText(`New`)).toBeInTheDocument();
    expect(screen.getByText(`4`)).toBeInTheDocument();
    expect(screen.getAllByText(`0`)).toHaveLength(2);

    const alarmIcon = container.querySelector(`[data-icon="alarm-filled"]`);
    const inboxIcon = container.querySelector(
      `[data-icon="inbox-filled"][data-size="16"]`,
    );
    const plantIcon = container.querySelector(`[data-icon="plant-filled"]`);

    expect(alarmIcon).toHaveAttribute(`data-tint`, `accent-muted-fg`);
    expect(inboxIcon).toHaveAttribute(`data-tint`, `accent-cyanold`);
    expect(plantIcon).toHaveAttribute(`data-tint`, `accent-muted-fg`);
  });

  test(`shows placeholder dashes while the queue is loading`, () => {
    mocks.skillQueue = { loading: true };
    render(<QuizQueueButton />);

    fireEvent.click(screen.getByRole(`button`, { name: `Quiz queue` }));

    expect(screen.getAllByText(`–`)).toHaveLength(3);
  });

  test(`toggles skill categories and sound effects without closing the menu`, () => {
    mocks.settingState.set(practiceWritingUserToggleSetting, {
      enabled: false,
    });
    render(<QuizQueueButton />);

    fireEvent.click(screen.getByRole(`button`, { name: `Quiz queue` }));

    const meaningItem = screen.getByRole(`menuitemcheckbox`, {
      name: `Meaning`,
    });
    const pronunciationItem = screen.getByRole(`menuitemcheckbox`, {
      name: `Pronunciation`,
    });
    const writingItem = screen.getByRole(`menuitemcheckbox`, {
      name: `Writing`,
    });
    const soundEffectsItem = screen.getByRole(`menuitemcheckbox`, {
      name: `Sound effects`,
    });

    expect(meaningItem).toHaveAttribute(`aria-checked`, `true`);
    expect(pronunciationItem).toHaveAttribute(`aria-checked`, `true`);
    expect(writingItem).toHaveAttribute(`aria-checked`, `false`);
    expect(soundEffectsItem).toHaveAttribute(`aria-checked`, `true`);

    fireEvent.click(meaningItem);
    expect(
      mocks.setEnabledBySetting.get(practiceMeaningUserToggleSetting),
    ).toHaveBeenCalledWith(false);
    expect(screen.getAllByRole(`menu`).length).toBeGreaterThan(0);

    fireEvent.click(writingItem);
    expect(
      mocks.setEnabledBySetting.get(practiceWritingUserToggleSetting),
    ).toHaveBeenCalledWith(true);

    fireEvent.click(soundEffectsItem);
    expect(
      mocks.setEnabledBySetting.get(soundEffectsUserToggleSetting),
    ).toHaveBeenCalledWith(false);

    expect(
      mocks.setEnabledBySetting.get(practicePronunciationUserToggleSetting),
    ).not.toHaveBeenCalled();
  });

  test(`shows Lists submenu on global practice without HSK built-ins or Enable all, and hides it on list practice`, () => {
    const { rerender } = render(<QuizQueueButton />);
    fireEvent.click(screen.getByRole(`button`, { name: `Quiz queue` }));

    const listsTrigger = screen.getByRole(`menuitem`, { name: /Lists/u });
    expect(listsTrigger).toBeInTheDocument();
    expect(screen.queryByText(`Study sources`)).not.toBeInTheDocument();

    fireEvent.click(listsTrigger);

    expect(
      screen.getByRole(`checkbox`, { name: `Bookmarks` }),
    ).toBeInTheDocument();
    expect(screen.queryByText(`Custom lists`)).not.toBeInTheDocument();
    expect(screen.queryByText(`Enable all`)).not.toBeInTheDocument();
    for (const label of [`HSK 1`, `HSK 2`, `HSK 3`, `HSK 4`]) {
      expect(
        screen.queryByRole(`checkbox`, { name: label }),
      ).not.toBeInTheDocument();
    }

    mocks.skillQueue = {
      loading: false,
      listId: `hsk-1`,
      reviewQueue: createReviewQueue(),
    };
    rerender(<QuizQueueButton />);
    expect(screen.queryByText(`Lists`)).not.toBeInTheDocument();
  });

  test(`navigates to /history and /settings from menu items`, () => {
    render(<QuizQueueButton />);
    fireEvent.click(screen.getByRole(`button`, { name: `Quiz queue` }));

    fireEvent.click(screen.getByRole(`menuitem`, { name: `Review history` }));
    expect(mocks.push).toHaveBeenCalledWith(`/history`);

    fireEvent.click(screen.getByRole(`button`, { name: `Quiz queue` }));
    fireEvent.click(screen.getByRole(`menuitem`, { name: `All settings` }));
    expect(mocks.push).toHaveBeenCalledWith(`/settings`);
  });

  test(`collapses nested lists by default, buffers checkbox drafts, discards on Back, and commits on Save`, async () => {
    const bookId = `book` as CustomStudyListId;
    const ch1Id = `ch1` as CustomStudyListId;
    const ch2Id = `ch2` as CustomStudyListId;
    const lists = [
      {
        listId: bookId,
        name: `Textbook`,
        parentId: null,
        createdAt: new Date(2026, 0, 1),
      },
      {
        listId: ch1Id,
        name: `Chapter 1`,
        parentId: bookId,
        createdAt: new Date(2026, 0, 2),
      },
      {
        listId: ch2Id,
        name: `Chapter 2`,
        parentId: bookId,
        createdAt: new Date(2026, 0, 3),
      },
    ];
    const tree = buildStudyListTree(lists, []);
    const flatTree = flattenStudyListTree(tree);

    mocks.settingState.set(studyBookmarksUserToggleSetting, { enabled: false });
    mocks.studyLists = {
      lists,
      tree,
      flatTree,
      enabledByListId: new Map([
        [bookId, false],
        [ch1Id, true],
        [ch2Id, false],
      ]),
      isLoading: false,
      setSubtreeStudyEnabled: vi.fn(),
      commitStudyListSettings: vi.fn(async () => {}),
    };

    render(<QuizQueueButton />);
    fireEvent.click(screen.getByRole(`button`, { name: `Quiz queue` }));

    const listsTrigger = screen.getByRole(`menuitem`, {
      name: /Lists.*Chapter 1/u,
    });
    fireEvent.click(listsTrigger);

    // Parents start collapsed by default
    const textbookCheckbox = screen.getByRole(`checkbox`, { name: `Textbook` });
    expect(textbookCheckbox).toHaveAttribute(`aria-checked`, `mixed`);
    expect(
      screen.queryByRole(`checkbox`, { name: `Chapter 1` }),
    ).not.toBeInTheDocument();

    // Expanding shows children without toggling checkbox state
    fireEvent.click(screen.getByRole(`button`, { name: `Expand Textbook` }));
    const ch1Checkbox = screen.getByRole(`checkbox`, { name: `Chapter 1` });
    expect(ch1Checkbox).toHaveAttribute(`aria-checked`, `true`);
    expect(mocks.studyLists.commitStudyListSettings).not.toHaveBeenCalled();

    // Toggling checkboxes buffers draft state without committing
    const saveButton = screen.getByRole(`button`, { name: `Save` });
    expect(saveButton).toHaveAttribute(`aria-disabled`, `true`);

    fireEvent.click(textbookCheckbox);
    expect(textbookCheckbox).toHaveAttribute(`aria-checked`, `true`);
    expect(ch1Checkbox).toHaveAttribute(`aria-checked`, `true`);
    expect(screen.getByRole(`checkbox`, { name: `Chapter 2` })).toHaveAttribute(
      `aria-checked`,
      `true`,
    );
    expect(mocks.studyLists.commitStudyListSettings).not.toHaveBeenCalled();
    expect(saveButton).not.toHaveAttribute(`aria-disabled`, `true`);

    // Going Back discards unsaved draft changes
    fireEvent.click(screen.getByRole(`button`, { name: `Back` }));
    fireEvent.click(listsTrigger);
    expect(screen.getByRole(`checkbox`, { name: `Textbook` })).toHaveAttribute(
      `aria-checked`,
      `mixed`,
    );
    expect(mocks.studyLists.commitStudyListSettings).not.toHaveBeenCalled();

    // Edit again and click Save to commit batched changes and close menu
    fireEvent.click(screen.getByRole(`checkbox`, { name: `Textbook` }));
    fireEvent.click(
      screen.getByRole(`checkbox`, { name: `Include other due reviews` }),
    );
    fireEvent.click(screen.getByRole(`button`, { name: `Save` }));

    expect(mocks.studyLists.commitStudyListSettings).toHaveBeenCalledWith({
      listEnabledChanges: new Map([
        [bookId, true],
        [ch2Id, true],
      ]),
      includeOtherDueReviews: true,
    });

    await waitFor(() => {
      expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
    });
  });
});
