import { useDb } from "@/client/ui/hooks/useDb";
import { useStudyLists } from "@/client/ui/hooks/useStudyLists";
import { useUserSetting } from "@/client/ui/hooks/useUserSetting";
import type { CustomStudyListId, HanziWord } from "@/data/model";
import type { CustomStudyList, StudyListTreeNode } from "@/data/studyLists";
import {
  getStudyWordKeyParams,
  lastBookmarkListIdSetting,
  studyWordItemSetting,
} from "@/data/userSettings";
import { eq, useLiveQuery } from "@tanstack/react-db";

export type QuickAddBookmarkTarget =
  | { kind: `bookmarks` }
  | { kind: `custom`; list: CustomStudyList };

export interface UseWordStudyListsResult {
  isInGlobalBookmarks: boolean;
  memberListIds: ReadonlySet<CustomStudyListId>;
  listCount: number;
  isBookmarked: boolean;
  hasCustomLists: boolean;
  flatTree: StudyListTreeNode[];
  quickAddTarget: QuickAddBookmarkTarget;
  isLoading: boolean;
  quickAdd: () => void;
  toggleGlobalBookmark: () => void;
  toggleCustomList: (listId: CustomStudyListId) => void;
  addToNewList: (input: {
    name: string;
    parentId?: CustomStudyListId | null;
  }) => CustomStudyListId;
  removeFromAllLists: () => void;
}

export function useWordStudyLists(
  hanziWord: HanziWord,
): UseWordStudyListsResult {
  const db = useDb();
  const keyParams = getStudyWordKeyParams(hanziWord);
  const globalBookmarkSetting = useUserSetting({
    setting: studyWordItemSetting,
    key: keyParams,
  });
  const lastBookmarkSetting = useUserSetting({
    setting: lastBookmarkListIdSetting,
  });

  const {
    lists,
    flatTree,
    lastBookmarkListId,
    isLoading: isStudyListsLoading,
    createList,
    addWordToList,
    removeWordFromList,
  } = useStudyLists();

  const { data: wordMemberships, isLoading: isWordMembershipsLoading } =
    useLiveQuery({
      query: (q) =>
        q
          .from({ word: db.customStudyListWordsCollection })
          .where(({ word }) => eq(word.hanziWord, hanziWord)),
    });

  const existingListIds = new Set(lists.map((list) => list.listId));
  const memberListIds = new Set<CustomStudyListId>();
  for (const membership of wordMemberships) {
    if (existingListIds.has(membership.listId)) {
      memberListIds.add(membership.listId);
    }
  }

  const isInGlobalBookmarks = globalBookmarkSetting.value != null;
  const listCount = (isInGlobalBookmarks ? 1 : 0) + memberListIds.size;
  const isBookmarked = listCount > 0;
  const hasCustomLists = lists.length > 0;

  const lastTargetList =
    lastBookmarkListId == null
      ? undefined
      : lists.find((list) => list.listId === lastBookmarkListId);
  const quickAddTarget: QuickAddBookmarkTarget =
    lastTargetList == null
      ? { kind: `bookmarks` }
      : { kind: `custom`, list: lastTargetList };

  const isLoading =
    globalBookmarkSetting.isLoading ||
    lastBookmarkSetting.isLoading ||
    isStudyListsLoading ||
    isWordMembershipsLoading;

  const addToGlobalBookmarks = () => {
    globalBookmarkSetting.setValue({
      hanziWord,
      createdAt: new Date(),
    });
    lastBookmarkSetting.setValue({ listId: null }, { skipHistory: true });
  };

  const quickAdd = () => {
    if (quickAddTarget.kind === `custom`) {
      addWordToList(quickAddTarget.list.listId, hanziWord);
    } else {
      addToGlobalBookmarks();
    }
  };

  const toggleGlobalBookmark = () => {
    if (isInGlobalBookmarks) {
      globalBookmarkSetting.setValue(null);
    } else {
      addToGlobalBookmarks();
    }
  };

  const toggleCustomList = (listId: CustomStudyListId) => {
    if (memberListIds.has(listId)) {
      removeWordFromList(listId, hanziWord);
    } else {
      addWordToList(listId, hanziWord);
    }
  };

  const addToNewList = (input: {
    name: string;
    parentId?: CustomStudyListId | null;
  }) => {
    const newListId = createList(input);
    addWordToList(newListId, hanziWord);
    return newListId;
  };

  const removeFromAllLists = () => {
    if (isInGlobalBookmarks) {
      globalBookmarkSetting.setValue(null);
    }
    for (const listId of memberListIds) {
      removeWordFromList(listId, hanziWord);
    }
  };

  return {
    isInGlobalBookmarks,
    memberListIds,
    listCount,
    isBookmarked,
    hasCustomLists,
    flatTree,
    quickAddTarget,
    isLoading,
    quickAdd,
    toggleGlobalBookmark,
    toggleCustomList,
    addToNewList,
    removeFromAllLists,
  };
}
