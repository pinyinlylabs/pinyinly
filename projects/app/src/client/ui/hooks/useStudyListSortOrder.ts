import { useUserSetting } from "@/client/ui/hooks/useUserSetting";
import type {
  StudyListSortScope,
  StudyListWordSortOrder,
} from "@/data/studyLists";
import {
  defaultStudyListWordSortOrder,
  parseStudyListWordSortOrder,
} from "@/data/studyLists";
import { studyListWordSortOrderSetting } from "@/data/userSettings";

export interface UseStudyListSortOrderResult {
  sortOrder: StudyListWordSortOrder;
  setSortOrder: (order: StudyListWordSortOrder) => void;
  isLoading: boolean;
}

export function useStudyListSortOrder(
  scope: StudyListSortScope | null,
): UseStudyListSortOrderResult {
  const setting = useUserSetting(
    scope == null
      ? null
      : {
          setting: studyListWordSortOrderSetting,
          key: { scope },
        },
  );

  const fallback = defaultStudyListWordSortOrder(scope ?? `bookmarks`);
  const sortOrder =
    parseStudyListWordSortOrder(setting?.value?.order) ?? fallback;

  const setSortOrder = (order: StudyListWordSortOrder) => {
    if (scope != null && setting != null) {
      setting.setValue({ scope, order }, { skipHistory: true });
    }
  };

  return {
    sortOrder,
    setSortOrder,
    isLoading: setting?.isLoading ?? false,
  };
}
