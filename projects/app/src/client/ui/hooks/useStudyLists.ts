import type {
  CustomStudyListItem,
  CustomStudyListToggleItem,
  CustomStudyListWordItem,
} from "@/client/db";
import { useDb } from "@/client/ui/hooks/useDb";
import { useRizzle } from "@/client/ui/hooks/useRizzle";
import type { CustomStudyListId, HanziWord } from "@/data/model";
import type { CustomStudyList, StudyListTreeNode } from "@/data/studyLists";
import {
  buildStudyListTree,
  flattenStudyListTree,
  getSubtreeListIds,
} from "@/data/studyLists";
import {
  customStudyListSetting,
  customStudyListWordSetting,
  getCustomStudyListKeyParams,
  getCustomStudyListWordKeyParams,
  getStudyCustomListToggleKeyParams,
  studyBookmarksUserToggleSetting,
  studyCustomListUserToggleSetting,
  studyIncludeOtherDueReviewsUserToggleSetting,
} from "@/data/userSettings";
import { nanoid } from "@/util/nanoid";
import { invariant } from "@pinyinly/lib/invariant";
import { useLiveQuery } from "@tanstack/react-db";

export interface UseStudyListsResult {
  lists: CustomStudyListItem[];
  words: { listId: CustomStudyListId; hanziWord: HanziWord; createdAt: Date }[];
  tree: StudyListTreeNode[];
  flatTree: StudyListTreeNode[];
  enabledByListId: ReadonlyMap<CustomStudyListId, boolean>;
  isLoading: boolean;
  createList: (input: {
    name: string;
    parentId?: CustomStudyListId | null;
  }) => CustomStudyListId;
  updateList: (input: {
    listId: CustomStudyListId;
    name: string;
    parentId: CustomStudyListId | null;
  }) => void;
  deleteList: (listId: CustomStudyListId) => Promise<void>;
  addWordToList: (listId: CustomStudyListId, hanziWord: HanziWord) => void;
  removeWordFromList: (listId: CustomStudyListId, hanziWord: HanziWord) => void;
  importList: (input: {
    name: string;
    hanziWords: readonly HanziWord[];
    parentId?: CustomStudyListId | null;
  }) => Promise<CustomStudyListId>;
  setSubtreeStudyEnabled: (listId: CustomStudyListId, enabled: boolean) => void;
  commitStudyListSettings: (input: {
    bookmarksEnabled?: boolean;
    listEnabledChanges?: ReadonlyMap<CustomStudyListId, boolean>;
    includeOtherDueReviews?: boolean;
  }) => Promise<void>;
}

export function buildEnabledByListIdMap(
  lists: readonly Pick<CustomStudyList, `listId`>[],
  toggleSettings: readonly CustomStudyListToggleItem[],
): Map<CustomStudyListId, boolean> {
  const map = new Map<CustomStudyListId, boolean>();
  for (const list of lists) {
    map.set(list.listId, true);
  }
  for (const toggle of toggleSettings) {
    if (map.has(toggle.listId)) {
      map.set(toggle.listId, toggle.enabled);
    }
  }
  return map;
}

export function useStudyLists(): UseStudyListsResult {
  const db = useDb();
  const r = useRizzle();

  const { data: lists, isLoading: isListsLoading } = useLiveQuery({
    query: (q) => q.from({ list: db.customStudyListsCollection }),
  });
  const { data: rawWords, isLoading: isRawWordsLoading } = useLiveQuery({
    query: (q) => q.from({ word: db.customStudyListWordsCollection }),
  });
  const { data: words, isLoading: isWordsLoading } = useLiveQuery({
    query: (q) => q.from({ word: db.customStudyListHanziWordsCollection }),
  });
  const { data: toggleSettings, isLoading: isTogglesLoading } = useLiveQuery({
    query: (q) =>
      q.from({ toggle: db.customStudyListToggleSettingsCollection }),
  });

  const isLoading =
    isListsLoading || isRawWordsLoading || isWordsLoading || isTogglesLoading;

  const tree = buildStudyListTree(lists, words);
  const flatTree = flattenStudyListTree(tree);
  const enabledByListId = buildEnabledByListIdMap(lists, toggleSettings);

  const createList = ({
    name,
    parentId = null,
  }: {
    name: string;
    parentId?: CustomStudyListId | null;
  }): CustomStudyListId => {
    const trimmedName = name.trim();
    invariant(trimmedName.length > 0, `Study list name must not be empty`);

    const listId = nanoid() as CustomStudyListId;
    const keyParams = getCustomStudyListKeyParams(listId);
    const resolvedParentId =
      parentId != null && lists.some((list) => list.listId === parentId)
        ? parentId
        : null;

    void r.mutate.setSetting({
      key: customStudyListSetting.entity.marshalKey(keyParams),
      value: customStudyListSetting.encodeStoredValue(keyParams, {
        listId,
        name: trimmedName,
        parentId: resolvedParentId,
        createdAt: new Date(),
      }),
      now: new Date(),
      skipHistory: true,
    });

    return listId;
  };

  const updateList = ({
    listId,
    name,
    parentId,
  }: {
    listId: CustomStudyListId;
    name: string;
    parentId: CustomStudyListId | null;
  }) => {
    const existing = lists.find((list) => list.listId === listId);
    if (existing == null) {
      return;
    }

    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      return;
    }

    if (parentId != null) {
      const subtreeIds = getSubtreeListIds(listId, lists);
      if (
        subtreeIds.includes(parentId) ||
        !lists.some((list) => list.listId === parentId)
      ) {
        return;
      }
    }

    const keyParams = getCustomStudyListKeyParams(listId);
    void r.mutate.setSetting({
      key: customStudyListSetting.entity.marshalKey(keyParams),
      value: customStudyListSetting.encodeStoredValue(keyParams, {
        listId,
        name: trimmedName,
        parentId,
        createdAt: existing.createdAt,
      }),
      now: new Date(),
      skipHistory: true,
    });
  };

  const deleteList = async (listId: CustomStudyListId) => {
    const subtreeIds = new Set(getSubtreeListIds(listId, lists));
    const now = new Date();
    const entries: { key: string; value: null }[] = [];

    for (const id of subtreeIds) {
      entries.push(
        {
          key: customStudyListSetting.entity.marshalKey(
            getCustomStudyListKeyParams(id),
          ),
          value: null,
        },
        {
          key: studyCustomListUserToggleSetting.entity.marshalKey(
            getStudyCustomListToggleKeyParams(id),
          ),
          value: null,
        },
      );
    }

    for (const membership of rawWords as readonly CustomStudyListWordItem[]) {
      if (subtreeIds.has(membership.listId)) {
        entries.push({
          key: customStudyListWordSetting.entity.marshalKey(
            getCustomStudyListWordKeyParams(
              membership.listId,
              membership.hanziWord,
            ),
          ),
          value: null,
        });
      }
    }

    await r.mutate.setSettings({
      entries,
      now,
    });
  };

  const addWordToList = (listId: CustomStudyListId, hanziWord: HanziWord) => {
    const now = new Date();
    const keyParams = getCustomStudyListWordKeyParams(listId, hanziWord);
    void r.mutate.setSetting({
      key: customStudyListWordSetting.entity.marshalKey(keyParams),
      value: customStudyListWordSetting.encodeStoredValue(keyParams, {
        listId,
        hanziWord,
        createdAt: now,
      }),
      now,
      skipHistory: true,
    });
  };

  const removeWordFromList = (
    listId: CustomStudyListId,
    hanziWord: HanziWord,
  ) => {
    const keyParams = getCustomStudyListWordKeyParams(listId, hanziWord);
    void r.mutate.setSetting({
      key: customStudyListWordSetting.entity.marshalKey(keyParams),
      value: null,
      now: new Date(),
      skipHistory: true,
    });
  };

  const importList = async ({
    name,
    hanziWords,
    parentId = null,
  }: {
    name: string;
    hanziWords: readonly HanziWord[];
    parentId?: CustomStudyListId | null;
  }): Promise<CustomStudyListId> => {
    const trimmedName = name.trim();
    invariant(trimmedName.length > 0, `Study list name must not be empty`);

    const listId = nanoid() as CustomStudyListId;
    const baseTime = Date.now();
    const listKeyParams = getCustomStudyListKeyParams(listId);
    const resolvedParentId =
      parentId != null && lists.some((list) => list.listId === parentId)
        ? parentId
        : null;

    const entries: { key: string; value: Record<string, unknown> | null }[] = [
      {
        key: customStudyListSetting.entity.marshalKey(listKeyParams),
        value: customStudyListSetting.encodeStoredValue(listKeyParams, {
          listId,
          name: trimmedName,
          parentId: resolvedParentId,
          createdAt: new Date(baseTime),
        }),
      },
    ];

    const seenWords = new Set<HanziWord>();
    let wordIndex = 0;
    for (const hanziWord of hanziWords) {
      if (seenWords.has(hanziWord)) {
        continue;
      }
      seenWords.add(hanziWord);
      const wordKeyParams = getCustomStudyListWordKeyParams(listId, hanziWord);
      entries.push({
        key: customStudyListWordSetting.entity.marshalKey(wordKeyParams),
        value: customStudyListWordSetting.encodeStoredValue(wordKeyParams, {
          listId,
          hanziWord,
          createdAt: new Date(baseTime + wordIndex),
        }),
      });
      wordIndex += 1;
    }

    await r.mutate.setSettings({
      entries,
      now: new Date(baseTime),
    });

    return listId;
  };

  const setSubtreeStudyEnabled = (
    listId: CustomStudyListId,
    enabled: boolean,
  ) => {
    const now = new Date();
    const entries = getSubtreeListIds(listId, lists).map((id) => {
      const keyParams = getStudyCustomListToggleKeyParams(id);
      return {
        key: studyCustomListUserToggleSetting.entity.marshalKey(keyParams),
        value: studyCustomListUserToggleSetting.encodeStoredValue(keyParams, {
          listId: id,
          enabled,
        }),
      };
    });
    if (entries.length > 0) {
      void r.mutate.setSettings({
        entries,
        now,
      });
    }
  };

  const commitStudyListSettings = async ({
    bookmarksEnabled,
    listEnabledChanges,
    includeOtherDueReviews,
  }: {
    bookmarksEnabled?: boolean;
    listEnabledChanges?: ReadonlyMap<CustomStudyListId, boolean>;
    includeOtherDueReviews?: boolean;
  }) => {
    const now = new Date();
    const entries: { key: string; value: Record<string, unknown> | null }[] =
      [];

    if (bookmarksEnabled !== undefined) {
      entries.push({
        key: studyBookmarksUserToggleSetting.entity.marshalKey({}),
        value: studyBookmarksUserToggleSetting.encodeStoredValue(
          {},
          { enabled: bookmarksEnabled },
        ),
      });
    }

    if (listEnabledChanges != null) {
      for (const [listId, enabled] of listEnabledChanges) {
        const keyParams = getStudyCustomListToggleKeyParams(listId);
        entries.push({
          key: studyCustomListUserToggleSetting.entity.marshalKey(keyParams),
          value: studyCustomListUserToggleSetting.encodeStoredValue(keyParams, {
            listId,
            enabled,
          }),
        });
      }
    }

    if (includeOtherDueReviews !== undefined) {
      entries.push({
        key: studyIncludeOtherDueReviewsUserToggleSetting.entity.marshalKey({}),
        value: studyIncludeOtherDueReviewsUserToggleSetting.encodeStoredValue(
          {},
          { enabled: includeOtherDueReviews },
        ),
      });
    }

    if (entries.length > 0) {
      await r.mutate.setSettings({
        entries,
        now,
      });
    }
  };

  return {
    lists,
    words,
    tree,
    flatTree,
    enabledByListId,
    isLoading,
    createList,
    updateList,
    deleteList,
    addWordToList,
    removeWordFromList,
    importList,
    setSubtreeStudyEnabled,
    commitStudyListSettings,
  };
}
