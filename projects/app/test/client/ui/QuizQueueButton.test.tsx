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
  studyHsk1UserToggleSetting,
  studyHsk2UserToggleSetting,
  studyHsk3UserToggleSetting,
  studyHsk4UserToggleSetting,
  studyIncludeOtherDueReviewsUserToggleSetting,
} from "#data/userSettings.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
    setSubtreeStudyEnabled: vi.fn(),
    enableAllStudySources: vi.fn(),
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
  Icon: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

vi.mock(`#client/ui/QuizQueueLozenge.tsx`, () => ({
  QuizQueueLozenge: () => <span data-testid="quiz-queue-lozenge" />,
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
    return <div data-testid="submenu">{children}</div>;
  }

  function SubTrigger({ children }: PropsWithChildren) {
    return <div role="menuitem">{children}</div>;
  }

  function SubContent({ children }: PropsWithChildren) {
    return <div role="menu">{children}</div>;
  }

  return {
    DropdownMenu2: Object.assign(Root, {
      Trigger,
      Content,
      Item,
      CheckboxItem,
      Label,
      Separator,
      Sub,
      SubTrigger,
      SubContent,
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
    setSubtreeStudyEnabled: vi.fn(),
    enableAllStudySources: vi.fn(),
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
  test(`opens the queue dropdown and shows overdue, due, and new counts`, () => {
    render(<QuizQueueButton />);

    expect(screen.queryByRole(`menu`)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole(`button`, { name: `Quiz queue` }));

    expect(screen.getByText(`Overdue`)).toBeInTheDocument();
    expect(screen.getByText(`12`)).toBeInTheDocument();
    expect(screen.getByText(`Due`)).toBeInTheDocument();
    expect(screen.getByText(`4`)).toBeInTheDocument();
    expect(screen.getByText(`New`)).toBeInTheDocument();
    expect(screen.getByText(`7`)).toBeInTheDocument();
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

    expect(meaningItem).toHaveAttribute(`data-close-on-press`, `false`);
    expect(writingItem).toHaveAttribute(`data-close-on-press`, `false`);
    expect(soundEffectsItem).toHaveAttribute(`data-close-on-press`, `false`);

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

  test(`shows Study sources submenu on global practice and hides it on list practice`, () => {
    const { rerender } = render(<QuizQueueButton />);
    fireEvent.click(screen.getByRole(`button`, { name: `Quiz queue` }));

    expect(screen.getByText(`Study sources`)).toBeInTheDocument();
    const bookmarksItem = screen.getByRole(`menuitemcheckbox`, {
      name: `Bookmarks`,
    });
    expect(bookmarksItem).toHaveAttribute(`data-close-on-press`, `false`);
    fireEvent.click(bookmarksItem);
    expect(
      mocks.setEnabledBySetting.get(studyBookmarksUserToggleSetting),
    ).toHaveBeenCalledWith(false);

    for (const label of [`HSK 1`, `HSK 2`, `HSK 3`, `HSK 4`]) {
      expect(
        screen.getByRole(`menuitemcheckbox`, { name: label }),
      ).toBeInTheDocument();
    }
    expect(
      [
        studyHsk1UserToggleSetting,
        studyHsk2UserToggleSetting,
        studyHsk3UserToggleSetting,
        studyHsk4UserToggleSetting,
      ].length,
    ).toBe(4);

    mocks.skillQueue = {
      loading: false,
      listId: `hsk-1`,
      reviewQueue: createReviewQueue(),
    };
    rerender(<QuizQueueButton />);
    expect(screen.queryByText(`Study sources`)).not.toBeInTheDocument();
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

  test(`shows custom study list tree with tri-state toggles, Enable all, and Include other due reviews`, () => {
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

    for (const setting of [
      studyBookmarksUserToggleSetting,
      studyHsk1UserToggleSetting,
      studyHsk2UserToggleSetting,
      studyHsk3UserToggleSetting,
      studyHsk4UserToggleSetting,
    ]) {
      mocks.settingState.set(setting, { enabled: false });
    }

    mocks.studyLists = {
      lists,
      tree,
      flatTree,
      enabledByListId: new Map([
        [bookId, false],
        [ch1Id, true],
        [ch2Id, false],
      ]),
      setSubtreeStudyEnabled: vi.fn(),
      enableAllStudySources: vi.fn(),
    };

    render(<QuizQueueButton />);
    fireEvent.click(screen.getByRole(`button`, { name: `Quiz queue` }));

    expect(screen.getByText(`Study sources`)).toBeInTheDocument();
    expect(
      screen.getByRole(`menuitem`, { name: /Study sources.*Chapter 1/u }),
    ).toBeInTheDocument();

    const textbookCheckbox = screen.getByRole(`menuitemcheckbox`, {
      name: `Textbook`,
    });
    const ch1Checkbox = screen.getByRole(`menuitemcheckbox`, {
      name: `Chapter 1`,
    });
    expect(textbookCheckbox).toHaveAttribute(`aria-checked`, `mixed`);
    expect(ch1Checkbox).toHaveAttribute(`aria-checked`, `true`);

    fireEvent.click(textbookCheckbox);
    expect(mocks.studyLists.setSubtreeStudyEnabled).toHaveBeenCalledWith(
      bookId,
      true,
    );

    const includeDueItem = screen.getByRole(`menuitemcheckbox`, {
      name: `Include other due reviews`,
    });
    expect(includeDueItem).toHaveAttribute(`aria-checked`, `false`);
    fireEvent.click(includeDueItem);
    expect(
      mocks.setEnabledBySetting.get(
        studyIncludeOtherDueReviewsUserToggleSetting,
      ),
    ).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole(`menuitem`, { name: `Enable all` }));
    expect(mocks.studyLists.enableAllStudySources).toHaveBeenCalledOnce();
  });
});
