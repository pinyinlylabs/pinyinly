import type {
  CustomStudyListItem,
  CustomStudyListToggleItem,
  CustomStudyListWordItem,
} from "@/client/db";
import { useDb } from "@/client/ui/hooks/useDb";
import { useRizzle } from "@/client/ui/hooks/useRizzle";
import { useUserSetting } from "@/client/ui/hooks/useUserSetting";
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
  lastBookmarkListIdSetting,
  studyBookmarksUserToggleSetting,
  studyCustomListUserToggleSetting,
  studyHsk1UserToggleSetting,
  studyHsk2UserToggleSetting,
  studyHsk3UserToggleSetting,
  studyHsk4UserToggleSetting,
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
  lastBookmarkListId: CustomStudyListId | null;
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
  setSubtreeStudyEnabled: (listId: CustomStudyListId, enabled: boolean) => void;
  enableAllStudySources: () => void;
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
  const lastBookmarkSetting = useUserSetting({
    setting: lastBookmarkListIdSetting,
  });

  const isLoading =
    isListsLoading ||
    isRawWordsLoading ||
    isWordsLoading ||
    isTogglesLoading ||
    lastBookmarkSetting.isLoading;

  const tree = buildStudyListTree(lists, words);
  const flatTree = flattenStudyListTree(tree);
  const enabledByListId = buildEnabledByListIdMap(lists, toggleSettings);

  const rawLastBookmarkListId = lastBookmarkSetting.value?.listId ?? null;
  const lastBookmarkListId =
    rawLastBookmarkListId != null &&
    lists.some((list) => list.listId === rawLastBookmarkListId)
      ? rawLastBookmarkListId
      : null;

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
    const keysToDelete: string[] = [];

    for (const id of subtreeIds) {
      keysToDelete.push(
        customStudyListSetting.entity.marshalKey(
          getCustomStudyListKeyParams(id),
        ),
        studyCustomListUserToggleSetting.entity.marshalKey(
          getStudyCustomListToggleKeyParams(id),
        ),
      );
    }

    for (const membership of rawWords as readonly CustomStudyListWordItem[]) {
      if (subtreeIds.has(membership.listId)) {
        keysToDelete.push(
          customStudyListWordSetting.entity.marshalKey(
            getCustomStudyListWordKeyParams(
              membership.listId,
              membership.hanziWord,
            ),
          ),
        );
      }
    }

    const promises: Promise<unknown>[] = keysToDelete.map(async (key) =>
      r.mutate.setSetting({
        key,
        value: null,
        now,
        skipHistory: true,
      }),
    );

    if (
      rawLastBookmarkListId != null &&
      subtreeIds.has(rawLastBookmarkListId)
    ) {
      promises.push(
        r.mutate.setSetting({
          key: lastBookmarkListIdSetting.entity.marshalKey({}),
          value: lastBookmarkListIdSetting.encodeStoredValue(
            {},
            { listId: null },
          ),
          now,
          skipHistory: true,
        }),
      );
    }

    await Promise.all(promises);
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

    lastBookmarkSetting.setValue({ listId }, { skipHistory: true });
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

  const setSubtreeStudyEnabled = (
    listId: CustomStudyListId,
    enabled: boolean,
  ) => {
    const now = new Date();
    for (const id of getSubtreeListIds(listId, lists)) {
      const keyParams = getStudyCustomListToggleKeyParams(id);
      void r.mutate.setSetting({
        key: studyCustomListUserToggleSetting.entity.marshalKey(keyParams),
        value: studyCustomListUserToggleSetting.encodeStoredValue(keyParams, {
          listId: id,
          enabled,
        }),
        now,
        skipHistory: true,
      });
    }
  };

  const enableAllStudySources = () => {
    const now = new Date();
    for (const setting of [
      studyBookmarksUserToggleSetting,
      studyHsk1UserToggleSetting,
      studyHsk2UserToggleSetting,
      studyHsk3UserToggleSetting,
      studyHsk4UserToggleSetting,
    ]) {
      void r.mutate.setSetting({
        key: setting.entity.marshalKey({}),
        value: setting.encodeStoredValue({}, { enabled: true }),
        now,
        skipHistory: false,
        historyId: nanoid(),
      });
    }

    for (const list of lists) {
      const keyParams = getStudyCustomListToggleKeyParams(list.listId);
      void r.mutate.setSetting({
        key: studyCustomListUserToggleSetting.entity.marshalKey(keyParams),
        value: studyCustomListUserToggleSetting.encodeStoredValue(keyParams, {
          listId: list.listId,
          enabled: true,
        }),
        now,
        skipHistory: true,
      });
    }
  };

  return {
    lists,
    words,
    tree,
    flatTree,
    enabledByListId,
    lastBookmarkListId,
    isLoading,
    createList,
    updateList,
    deleteList,
    addWordToList,
    removeWordFromList,
    setSubtreeStudyEnabled,
    enableAllStudySources,
  };
}
