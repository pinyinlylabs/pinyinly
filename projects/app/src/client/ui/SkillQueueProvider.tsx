import { charactersJsonQuery, dictionaryQuery } from "@/client/query";
import { skillReviewQueueHistoryCollection } from "@/client/db";
import { useDb } from "@/client/ui/hooks/useDb";
import { buildEnabledByListIdMap } from "@/client/ui/hooks/useStudyLists";
import type { HanziWord, Skill, SrsStateType } from "@/data/model";
import type {
  SkillLearningGraph,
  SkillReviewQueueRemediationConfig,
  SkillPracticeCategory,
} from "@/data/skills";
import type { StudyListId } from "@/data/studyLists";
import { studyListHanziWords } from "@/data/studyLists";
import {
  hanziWordFromSkill,
  hanziWordToTargetSkills,
  isHanziWordSkill,
  needsToBeIntroduced,
  skillKindFromSkill,
  skillLearningGraph,
  skillPracticeCategories,
  skillPracticeCategoryFromSkillKind,
  skillReviewQueue,
} from "@/data/skills";
import {
  practiceMeaningUserToggleSetting,
  practicePronunciationUserToggleSetting,
  practiceWritingUserToggleSetting,
  studyBookmarksUserToggleSetting,
  studyIncludeOtherDueReviewsUserToggleSetting,
  defaultMeaningWeakWordRepeatCount,
  meaningWeakWordRepeatCountSetting,
  defaultPronunciationWeakWordRepeatCount,
  pronunciationWeakWordRepeatCountSetting,
  defaultWritingWeakWordRepeatCount,
  writingWeakWordRepeatCountSetting,
} from "@/data/userSettings";
import { arrayFilterUnique } from "@pinyinly/lib/collections";
import { useLiveQuery } from "@tanstack/react-db";
import { useQuery } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { useMemo } from "react";
import { Platform } from "react-native";
import type { EmptySkillQueueReason, SkillQueueContextValue } from "./contexts";
import { SkillQueueContext } from "./contexts";
import { useUserSetting } from "./hooks/useUserSetting";

const mockable = {
  getMaxQueueItems: () => 2,
};

const skillReviewQueueRemediationConfig = {
  typedPinyinWrongInitial: {
    initialSuccessfulAttempts: 3,
  },
  typedPinyinWrongFinal: {
    finalSuccessfulAttempts: 3,
  },
  typedPinyinWrongTone: {
    toneSuccessfulAttempts: 3,
  },
} satisfies SkillReviewQueueRemediationConfig;

function isPracticeCategoryEnabled(
  skill: Skill,
  excludedPracticeCategories: ReadonlySet<SkillPracticeCategory>,
): boolean {
  const category = skillPracticeCategoryFromSkillKind(
    skillKindFromSkill(skill),
  );
  return category == null || !excludedPracticeCategories.has(category);
}

function getHanziWordsInLearningGraph(
  graph: SkillLearningGraph,
): Set<HanziWord> {
  const words = new Set<HanziWord>();
  for (const skill of graph.keys()) {
    if (isHanziWordSkill(skill)) {
      words.add(hanziWordFromSkill(skill));
    }
  }
  return words;
}

/**
 * Provides a global skill queue that's scoped to the session.
 *
 * The queue is lazily computed only when needed, making it cheap to render
 * multiple SessionStoreProviders (like on the login page) without computing
 * expensive skill queues for each account.
 *
 * The queue is automatically invalidated when the underlying Replicache data
 * changes, ensuring it stays up-to-date with user progress.
 */
function SkillQueueProvider({
  children,
  listId,
}: PropsWithChildren<{ listId?: StudyListId }>) {
  "use memo";
  const db = useDb();
  const meaningPracticeSetting = useUserSetting({
    setting: practiceMeaningUserToggleSetting,
  });
  const pronunciationPracticeSetting = useUserSetting({
    setting: practicePronunciationUserToggleSetting,
  });
  const writingPracticeSetting = useUserSetting({
    setting: practiceWritingUserToggleSetting,
  });
  const writingWeakWordRepeatSetting = useUserSetting({
    setting: writingWeakWordRepeatCountSetting,
  });
  const meaningWeakWordRepeatSetting = useUserSetting({
    setting: meaningWeakWordRepeatCountSetting,
  });
  const pronunciationWeakWordRepeatSetting = useUserSetting({
    setting: pronunciationWeakWordRepeatCountSetting,
  });
  const bookmarksStudySetting = useUserSetting({
    setting: studyBookmarksUserToggleSetting,
  });
  const includeOtherDueReviewsSetting = useUserSetting({
    setting: studyIncludeOtherDueReviewsUserToggleSetting,
  });
  const { data: customLists, isLoading: isCustomListsLoading } = useLiveQuery({
    query: (q) => q.from({ list: db.customStudyListsCollection }),
  });
  const { data: customListWords, isLoading: isCustomListWordsLoading } =
    useLiveQuery({
      query: (q) => q.from({ word: db.customStudyListHanziWordsCollection }),
    });
  const {
    data: customListToggleSettings,
    isLoading: isCustomListTogglesLoading,
  } = useLiveQuery({
    query: (q) =>
      q.from({ toggle: db.customStudyListToggleSettingsCollection }),
  });
  const practiceSettingsLoading =
    meaningPracticeSetting.isLoading ||
    pronunciationPracticeSetting.isLoading ||
    writingPracticeSetting.isLoading ||
    writingWeakWordRepeatSetting.isLoading ||
    meaningWeakWordRepeatSetting.isLoading ||
    pronunciationWeakWordRepeatSetting.isLoading;
  const studyListSettingsLoading =
    bookmarksStudySetting.isLoading ||
    includeOtherDueReviewsSetting.isLoading ||
    isCustomListsLoading ||
    isCustomListWordsLoading ||
    isCustomListTogglesLoading;
  const bookmarksEnabled = bookmarksStudySetting.value?.enabled ?? true;
  const includeOtherDueReviews =
    includeOtherDueReviewsSetting.value?.enabled ?? false;
  const enabledCustomListIds = useMemo(() => {
    const enabledByListId = buildEnabledByListIdMap(
      customLists,
      customListToggleSettings,
    );
    return new Set(
      customLists
        .filter((list) => enabledByListId.get(list.listId) ?? true)
        .map((list) => list.listId),
    );
  }, [customLists, customListToggleSettings]);
  const anyCustomListEnabled = enabledCustomListIds.size > 0;
  const meaningEnabled = meaningPracticeSetting.value?.enabled ?? true;
  const pronunciationEnabled =
    pronunciationPracticeSetting.value?.enabled ?? true;
  const writingEnabled = writingPracticeSetting.value?.enabled ?? true;
  const allPracticeCategoriesDisabled =
    !meaningEnabled && !pronunciationEnabled && !writingEnabled;
  const allStudyListsDisabled =
    listId == null && !bookmarksEnabled && !anyCustomListEnabled;
  const writingSuccessfulAttempts =
    writingWeakWordRepeatSetting.value?.count ??
    defaultWritingWeakWordRepeatCount;
  const meaningSuccessfulAttempts =
    meaningWeakWordRepeatSetting.value?.count ??
    defaultMeaningWeakWordRepeatCount;
  const typedPinyinSuccessfulAttempts =
    pronunciationWeakWordRepeatSetting.value?.count ??
    defaultPronunciationWeakWordRepeatCount;
  const excludedPracticeCategories = useMemo(
    () =>
      new Set(
        skillPracticeCategories.filter((category) => {
          switch (category) {
            case `meaning`:
              return !meaningEnabled;
            case `pronunciation`:
              return !pronunciationEnabled;
            case `writing`:
              return !writingEnabled;
          }
        }),
      ),
    [meaningEnabled, pronunciationEnabled, writingEnabled],
  );
  const { data: dictionary } = useQuery(dictionaryQuery);
  const { data: charactersJson } = useQuery(charactersJsonQuery);
  const { data: skillRatingHistoryData } = useLiveQuery(
    skillReviewQueueHistoryCollection(
      db.skillRatingCollection,
      db.hanziPinyinMistakeCollection,
    ),
  );
  const { data: skillStateData, isLoading: isSkillStatesLoading } =
    useLiveQuery({
      query: (q) => q.from({ skillState: db.skillStateCollection }),
    });
  const { data: studyWordsData, isLoading: isStudyWordsLoading } = useLiveQuery(
    { query: (q) => q.from({ word: db.bookmarkedHanziWordsCollection }) },
  );
  const {
    data: characterDecompositionData,
    isLoading: isCharacterDecompositionLoading,
  } = useLiveQuery({
    query: (q) =>
      q.from({ decomposition: db.characterDecompositionsCollection }),
  });

  const skillSrsStates = useMemo(
    () =>
      isSkillStatesLoading
        ? null
        : new Map<Skill, SrsStateType>(
            skillStateData
              .filter(({ skill }) =>
                isPracticeCategoryEnabled(skill, excludedPracticeCategories),
              )
              .map((x) => [x.skill, x.srs]),
          ),
    [skillStateData, isSkillStatesLoading, excludedPracticeCategories],
  );

  // Compute Study skills from the resolved word collection
  const studySkills = useMemo(() => {
    if (dictionary == null || isStudyWordsLoading) {
      return null;
    }
    return studyWordsData.flatMap(({ hanziWord }) =>
      hanziWordToTargetSkills(hanziWord, dictionary, Platform.OS === `web`),
    );
  }, [studyWordsData, dictionary, isStudyWordsLoading]);

  const customListSkills = useMemo(() => {
    if (
      dictionary == null ||
      isCustomListsLoading ||
      isCustomListWordsLoading
    ) {
      return null;
    }
    const enabledWords = customListWords
      .filter((word) => enabledCustomListIds.has(word.listId))
      .map((word) => word.hanziWord)
      .filter(arrayFilterUnique());
    return enabledWords.flatMap((hanziWord) =>
      hanziWordToTargetSkills(hanziWord, dictionary, Platform.OS === `web`),
    );
  }, [
    dictionary,
    customListWords,
    enabledCustomListIds,
    isCustomListsLoading,
    isCustomListWordsLoading,
  ]);

  // Combine Bookmarks and user study lists
  const allTargetSkills = useMemo(() => {
    if (dictionary == null || studySkills == null || customListSkills == null) {
      return null;
    }
    return [
      ...(bookmarksEnabled ? studySkills : []),
      ...customListSkills,
    ].filter(arrayFilterUnique());
  }, [dictionary, studySkills, customListSkills, bookmarksEnabled]);

  const graph = useMemo(
    () =>
      dictionary == null ||
      charactersJson == null ||
      allTargetSkills == null ||
      practiceSettingsLoading ||
      studyListSettingsLoading ||
      isCharacterDecompositionLoading
        ? null
        : skillLearningGraph({
            targetSkills:
              listId == null
                ? allTargetSkills
                : studyListHanziWords(
                    dictionary,
                    listId,
                    studyWordsData.map(({ hanziWord }) => hanziWord),
                  ).flatMap((word) =>
                    hanziWordToTargetSkills(
                      word,
                      dictionary,
                      Platform.OS === `web`,
                    ),
                  ),
            includeDependencies: listId == null,
            excludedPracticeCategories,
            decompositionData: characterDecompositionData,
            dictionary,
            charactersJson,
          }),
    [
      dictionary,
      charactersJson,
      characterDecompositionData,
      allTargetSkills,
      practiceSettingsLoading,
      studyListSettingsLoading,
      excludedPracticeCategories,
      isCharacterDecompositionLoading,
      listId,
      studyWordsData,
    ],
  );

  const { effectiveSkillSrsStates, otherDueReviewCount } = useMemo(() => {
    if (graph == null || skillSrsStates == null) {
      return { effectiveSkillSrsStates: null, otherDueReviewCount: 0 };
    }
    // oxlint-disable-next-line react/purity
    const now = new Date();
    let otherDueCount = 0;
    const isOffListDue = (skill: Skill, srs: SrsStateType) =>
      !graph.has(skill) &&
      !needsToBeIntroduced(srs, now) &&
      srs.nextReviewAt <= now;

    if (listId == null) {
      for (const [skill, srs] of skillSrsStates) {
        if (isOffListDue(skill, srs)) {
          otherDueCount += 1;
        }
      }
    }

    if (listId == null && includeOtherDueReviews) {
      return {
        effectiveSkillSrsStates: new Map(
          [...skillSrsStates].filter(
            ([skill, srs]) => graph.has(skill) || isOffListDue(skill, srs),
          ),
        ),
        otherDueReviewCount: otherDueCount,
      };
    }

    return {
      effectiveSkillSrsStates: new Map(
        [...skillSrsStates].filter(([skill]) => graph.has(skill)),
      ),
      otherDueReviewCount: otherDueCount,
    };
  }, [graph, skillSrsStates, listId, includeOtherDueReviews]);

  // Recompute the review queue when inputs are ready
  const reviewQueue = useMemo(
    () =>
      graph == null || dictionary == null || effectiveSkillSrsStates == null
        ? null
        : skillReviewQueue({
            graph,
            directSkills: new Set(
              [
                ...(listId != null || bookmarksEnabled
                  ? (studySkills ?? [])
                  : []),
                ...(listId == null ? (customListSkills ?? []) : []),
              ].filter((skill) =>
                isPracticeCategoryEnabled(skill, excludedPracticeCategories),
              ),
            ),
            skillSrsStates: effectiveSkillSrsStates,
            recentSkillRatingEvents: skillRatingHistoryData.filter(
              ({ skill }) =>
                isPracticeCategoryEnabled(skill, excludedPracticeCategories),
            ),
            remediationConfig: {
              ...skillReviewQueueRemediationConfig,
              meaningSuccessfulAttempts,
              typedPinyinSuccessfulAttempts,
              writingSuccessfulAttempts,
            },
            // oxlint-disable-next-line react/purity
            now: new Date(),
            dictionary,
            maxQueueItems: mockable.getMaxQueueItems(),
          }),
    [
      graph,
      dictionary,
      skillRatingHistoryData,
      effectiveSkillSrsStates,
      writingSuccessfulAttempts,
      meaningSuccessfulAttempts,
      typedPinyinSuccessfulAttempts,
      listId,
      studySkills,
      customListSkills,
      bookmarksEnabled,
      excludedPracticeCategories,
    ],
  );

  const emptyQueueReason: EmptySkillQueueReason | undefined =
    allPracticeCategoriesDisabled
      ? `noPracticeCategories`
      : allStudyListsDisabled && !includeOtherDueReviews
        ? `noListsSelected`
        : listId == null &&
            allTargetSkills != null &&
            allTargetSkills.length === 0 &&
            reviewQueue != null &&
            reviewQueue.items.length === 0
          ? `noWordsToStudy`
          : undefined;

  const skillQueue: SkillQueueContextValue = useMemo(
    () =>
      reviewQueue == null
        ? { loading: true, ...(listId == null ? {} : { listId }) }
        : {
            loading: false,
            reviewQueue,
            queuedHanziWords:
              graph == null ? new Set() : getHanziWordsInLearningGraph(graph),
            ...(listId == null
              ? { otherDueReviewCount }
              : { listId, targetSkills: new Set(graph?.keys()) }),
            ...(emptyQueueReason == null ? {} : { emptyQueueReason }),
            isSkillEligible: (skill: Skill) => {
              if (
                !isPracticeCategoryEnabled(skill, excludedPracticeCategories)
              ) {
                return false;
              }
              if (graph?.has(skill)) {
                return true;
              }
              if (reviewQueue.items.some((item) => item.skill === skill)) {
                return true;
              }
              if (listId == null && includeOtherDueReviews) {
                return effectiveSkillSrsStates?.has(skill) === true;
              }
              return false;
            },
          },
    [
      reviewQueue,
      graph,
      listId,
      otherDueReviewCount,
      emptyQueueReason,
      excludedPracticeCategories,
      includeOtherDueReviews,
      effectiveSkillSrsStates,
    ],
  );

  return (
    <SkillQueueContext.Provider value={skillQueue}>
      {children}
    </SkillQueueContext.Provider>
  );
}

SkillQueueProvider.Context = SkillQueueContext;
SkillQueueProvider.mockable = mockable;

export { SkillQueueProvider };
