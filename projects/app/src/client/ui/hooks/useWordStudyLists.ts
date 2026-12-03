import { useDb } from "@/client/ui/hooks/useDb";
import { useStudyLists } from "@/client/ui/hooks/useStudyLists";
import { useUserSetting } from "@/client/ui/hooks/useUserSetting";
import type { CustomStudyListId, HanziWord } from "@/data/model";
import type { StudyListTreeNode } from "@/data/studyLists";
import {
  getStudyWordKeyParams,
  studyWordItemSetting,
} from "@/data/userSettings";
import { eq, useLiveQuery } from "@tanstack/react-db";

export interface UseWordStudyListsResult {
  isInGlobalBookmarks: boolean;
  memberListIds: ReadonlySet<CustomStudyListId>;
  listCount: number;
  isBookmarked: boolean;
  hasCustomLists: boolean;
  flatTree: StudyListTreeNode[];
  isLoading: boolean;
  toggleGlobalBookmark: () => void;
  toggleCustomList: (listId: CustomStudyListId) => void;
  addToNewList: (input: {
    name: string;
    parentId?: CustomStudyListId | null;
  }) => CustomStudyListId;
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

  const {
    lists,
    flatTree,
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

  const isLoading =
    globalBookmarkSetting.isLoading ||
    isStudyListsLoading ||
    isWordMembershipsLoading;

  const toggleGlobalBookmark = () => {
    if (isInGlobalBookmarks) {
      globalBookmarkSetting.setValue(null);
    } else {
      globalBookmarkSetting.setValue({
        hanziWord,
        createdAt: new Date(),
      });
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

  return {
    isInGlobalBookmarks,
    memberListIds,
    listCount,
    isBookmarked,
    hasCustomLists,
    flatTree,
    isLoading,
    toggleGlobalBookmark,
    toggleCustomList,
    addToNewList,
  };
}
