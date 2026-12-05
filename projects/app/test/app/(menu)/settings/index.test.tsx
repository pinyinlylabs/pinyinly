// @vitest-environment happy-dom

import SettingsPage from "#app/(menu)/settings/index.tsx";
import type { SkillQueueContextValue } from "#client/ui/contexts.ts";
import type { CustomStudyListId } from "#data/model.ts";
import type { SkillReviewQueue } from "#data/skills.ts";
import { buildStudyListTree, flattenStudyListTree } from "#data/studyLists.ts";
import {
  studyBookmarksUserToggleSetting,
  studyIncludeOtherDueReviewsUserToggleSetting,
} from "#data/userSettings.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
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
  bookmarksList: {
    words: [] as { hanziWord: string; createdAt: Date }[],
    isLoading: false,
    addWord: vi.fn(),
    removeWord: vi.fn(),
  },
}));

vi.mock(`#client/ui/hooks/useSkillQueue.ts`, () => ({
  useSkillQueue: () => mocks.skillQueue,
}));

vi.mock(`#client/ui/hooks/useStudyLists.ts`, () => ({
  useStudyLists: () => mocks.studyLists,
}));

vi.mock(`#client/ui/hooks/useBookmarksList.ts`, () => ({
  useBookmarksList: () => mocks.bookmarksList,
}));

vi.mock(`#client/ui/hooks/useUserSetting.ts`, () => ({
  useUserSetting: () => ({
    value: null,
    isLoading: false,
    setValue: vi.fn(),
  }),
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

vi.mock(`#client/ui/HeaderProvider.tsx`, () => {
  const Breadcrumbs = Object.assign(
    ({ children }: PropsWithChildren) => <>{children}</>,
    { Item: ({ children }: PropsWithChildren) => <>{children}</> },
  );
  return {
    HeaderProvider: Object.assign(
      ({ children }: PropsWithChildren) => <>{children}</>,
      {
        Breadcrumbs,
        ScrollTrigger: () => null,
      },
    ),
  };
});

vi.mock(`#client/ui/AiImageStyleSettingControl.tsx`, () => ({
  AiImageStyleSettingControl: () => null,
}));

vi.mock(`#client/ui/DeviceStoreSelect.tsx`, () => ({
  DeviceStoreSelect: () => null,
}));

vi.mock(`#client/ui/Select.tsx`, () => ({
  Select: () => null,
}));

vi.mock(`#client/ui/RectButton.tsx`, () => ({
  RectButton: ({ children }: PropsWithChildren) => (
    <button type="button">{children}</button>
  ),
}));

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: ({ icon, size }: { icon: string; size?: number }) => (
    <span data-icon={icon} data-size={size} />
  ),
}));

function createReviewQueue(): SkillReviewQueue {
  return {
    items: [],
    blockedCount: 0,
    retryCount: 0,
    dueCount: 0,
    newContentCount: 0,
    newDifficultyCount: 0,
    newDueAt: null,
    newOverDueAt: null,
    overDueCount: 0,
  };
}

beforeEach(() => {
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
  mocks.bookmarksList = {
    words: [],
    isLoading: false,
    addWord: vi.fn(),
    removeWord: vi.fn(),
  };
  mocks.skillQueue = {
    loading: false,
    reviewQueue: createReviewQueue(),
    otherDueReviewCount: 0,
  };
});

afterEach(() => {
  cleanup();
});

describe(`SettingsPage Lists to study`, () => {
  test(`renders checkbox tree with count pills, collapses parents by default, and applies toggles immediately`, () => {
    const bookId = `book` as CustomStudyListId;
    const ch17Id = `ch17` as CustomStudyListId;
    const text1Id = `text1` as CustomStudyListId;
    const text2Id = `text2` as CustomStudyListId;
    const lists = [
      {
        listId: bookId,
        name: `Comprehensive`,
        parentId: null,
        createdAt: new Date(2026, 0, 1),
      },
      {
        listId: ch17Id,
        name: `Ch 17`,
        parentId: bookId,
        createdAt: new Date(2026, 0, 2),
      },
      {
        listId: text1Id,
        name: `Text 1`,
        parentId: ch17Id,
        createdAt: new Date(2026, 0, 3),
      },
      {
        listId: text2Id,
        name: `Text 2`,
        parentId: ch17Id,
        createdAt: new Date(2026, 0, 4),
      },
    ];
    const tree = buildStudyListTree(lists, [
      { listId: text1Id, hanziWord: `你好` as never },
      { listId: text2Id, hanziWord: `谢谢` as never },
    ]);
    const flatTree = flattenStudyListTree(tree);

    mocks.settingState.set(studyBookmarksUserToggleSetting, { enabled: true });
    mocks.settingState.set(studyIncludeOtherDueReviewsUserToggleSetting, {
      enabled: false,
    });
    mocks.bookmarksList.words = [
      { hanziWord: `一`, createdAt: new Date(2026, 0, 1) },
      { hanziWord: `二`, createdAt: new Date(2026, 0, 2) },
    ];
    mocks.skillQueue = {
      loading: false,
      reviewQueue: createReviewQueue(),
      otherDueReviewCount: 7,
    };
    mocks.studyLists = {
      lists,
      tree,
      flatTree,
      enabledByListId: new Map([
        [bookId, false],
        [ch17Id, false],
        [text1Id, true],
        [text2Id, false],
      ]),
      isLoading: false,
      setSubtreeStudyEnabled: vi.fn(),
      commitStudyListSettings: vi.fn(async () => {}),
    };

    render(<SettingsPage />);

    // No Save/Cancel buttons — Settings applies immediately
    expect(
      screen.queryByRole(`button`, { name: `Save` }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole(`button`, { name: `Cancel` }),
    ).not.toBeInTheDocument();

    // Bookmarks, root list, and Due reviews from other lists show checkboxes and count pills
    const bookmarksCheckbox = screen.getByRole(`checkbox`, {
      name: /^Bookmarks\b/u,
    });
    expect(bookmarksCheckbox).toHaveAttribute(`aria-checked`, `true`);
    expect(bookmarksCheckbox).toHaveTextContent(`2`);

    const comprehensiveCheckbox = screen.getByRole(`checkbox`, {
      name: /^Comprehensive\b/u,
    });
    expect(comprehensiveCheckbox).toHaveAttribute(`aria-checked`, `mixed`);
    expect(comprehensiveCheckbox).toHaveTextContent(`2`);

    const otherDueCheckbox = screen.getByRole(`checkbox`, {
      name: /Due reviews from other lists/u,
    });
    expect(otherDueCheckbox).toHaveAttribute(`aria-checked`, `false`);
    expect(otherDueCheckbox).toHaveTextContent(`7`);
    expect(
      screen.getByText(`Still review learned words from unchecked lists`),
    ).toBeInTheDocument();

    // Children start collapsed
    expect(
      screen.queryByRole(`checkbox`, { name: /^Ch 17\b/u }),
    ).not.toBeInTheDocument();

    // Expanding does not mutate study list state
    fireEvent.click(
      screen.getByRole(`button`, { name: `Expand Comprehensive` }),
    );
    expect(mocks.studyLists.setSubtreeStudyEnabled).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole(`button`, { name: `Expand Ch 17` }));
    const text1Checkbox = screen.getByRole(`checkbox`, { name: /^Text 1\b/u });
    const text2Checkbox = screen.getByRole(`checkbox`, { name: /^Text 2\b/u });
    expect(text1Checkbox).toHaveAttribute(`aria-checked`, `true`);
    expect(text2Checkbox).toHaveAttribute(`aria-checked`, `false`);

    // Clicking checkboxes immediately applies changes
    fireEvent.click(bookmarksCheckbox);
    expect(
      mocks.setEnabledBySetting.get(studyBookmarksUserToggleSetting),
    ).toHaveBeenCalledWith(false);

    fireEvent.click(text2Checkbox);
    expect(mocks.studyLists.setSubtreeStudyEnabled).toHaveBeenCalledWith(
      text2Id,
      true,
    );

    fireEvent.click(otherDueCheckbox);
    expect(
      mocks.setEnabledBySetting.get(
        studyIncludeOtherDueReviewsUserToggleSetting,
      ),
    ).toHaveBeenCalledWith(true);
  });
});
