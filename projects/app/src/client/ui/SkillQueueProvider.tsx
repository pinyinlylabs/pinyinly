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
import { hskStudyListIds, studyListHanziWords } from "@/data/studyLists";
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
  studyHsk1UserToggleSetting,
  studyHsk2UserToggleSetting,
  studyHsk3UserToggleSetting,
  studyHsk4UserToggleSetting,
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
  const hsk1StudySetting = useUserSetting({
    setting: studyHsk1UserToggleSetting,
  });
  const hsk2StudySetting = useUserSetting({
    setting: studyHsk2UserToggleSetting,
  });
  const hsk3StudySetting = useUserSetting({
    setting: studyHsk3UserToggleSetting,
  });
  const hsk4StudySetting = useUserSetting({
    setting: studyHsk4UserToggleSetting,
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
  const studySourceSettingsLoading =
    bookmarksStudySetting.isLoading ||
    hsk1StudySetting.isLoading ||
    hsk2StudySetting.isLoading ||
    hsk3StudySetting.isLoading ||
    hsk4StudySetting.isLoading ||
    includeOtherDueReviewsSetting.isLoading ||
    isCustomListsLoading ||
    isCustomListWordsLoading ||
    isCustomListTogglesLoading;
  const bookmarksEnabled = bookmarksStudySetting.value?.enabled ?? true;
  const hsk1Enabled = hsk1StudySetting.value?.enabled ?? true;
  const hsk2Enabled = hsk2StudySetting.value?.enabled ?? true;
  const hsk3Enabled = hsk3StudySetting.value?.enabled ?? true;
  const hsk4Enabled = hsk4StudySetting.value?.enabled ?? true;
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
  const allCustomListsEnabled = customLists.every((list) =>
    enabledCustomListIds.has(list.listId),
  );
  const anyCustomListEnabled = enabledCustomListIds.size > 0;
  const allStudySourcesEnabled =
    bookmarksEnabled &&
    hsk1Enabled &&
    hsk2Enabled &&
    hsk3Enabled &&
    hsk4Enabled &&
    allCustomListsEnabled;
  const meaningEnabled = meaningPracticeSetting.value?.enabled ?? true;
  const pronunciationEnabled =
    pronunciationPracticeSetting.value?.enabled ?? true;
  const writingEnabled = writingPracticeSetting.value?.enabled ?? true;
  const allPracticeCategoriesDisabled =
    !meaningEnabled && !pronunciationEnabled && !writingEnabled;
  const allStudySourcesDisabled =
    listId == null &&
    !bookmarksEnabled &&
    !hsk1Enabled &&
    !hsk2Enabled &&
    !hsk3Enabled &&
    !hsk4Enabled &&
    !anyCustomListEnabled;
  const emptyQueueReason: EmptySkillQueueReason | undefined =
    allPracticeCategoriesDisabled
      ? `noPracticeCategories`
      : allStudySourcesDisabled && !includeOtherDueReviews
        ? `noStudySources`
        : undefined;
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

  // Combine selected dictionary lists with Bookmarks and custom study lists
  const allTargetSkills = useMemo(() => {
    if (dictionary == null || studySkills == null || customListSkills == null) {
      return null;
    }
    const hskSkills = hskStudyListIds
      .filter((listId) => {
        switch (listId) {
          case `hsk-1`:
            return hsk1Enabled;
          case `hsk-2`:
            return hsk2Enabled;
          case `hsk-3`:
            return hsk3Enabled;
          case `hsk-4`:
            return hsk4Enabled;
        }
      })
      .flatMap((listId) =>
        studyListHanziWords(dictionary, listId).flatMap((word) =>
          hanziWordToTargetSkills(word, dictionary, Platform.OS === `web`),
        ),
      );
    return [
      ...hskSkills,
      ...(bookmarksEnabled ? studySkills : []),
      ...customListSkills,
    ].filter(arrayFilterUnique());
  }, [
    dictionary,
    studySkills,
    customListSkills,
    bookmarksEnabled,
    hsk1Enabled,
    hsk2Enabled,
    hsk3Enabled,
    hsk4Enabled,
  ]);

  const graph = useMemo(
    () =>
      dictionary == null ||
      charactersJson == null ||
      allTargetSkills == null ||
      practiceSettingsLoading ||
      studySourceSettingsLoading ||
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
      studySourceSettingsLoading,
      excludedPracticeCategories,
      isCharacterDecompositionLoading,
      listId,
      studyWordsData,
    ],
  );

  const effectiveSkillSrsStates = useMemo(() => {
    if (graph == null || skillSrsStates == null) {
      return null;
    }
    if (listId == null && allStudySourcesEnabled) {
      return skillSrsStates;
    }
    if (listId == null && includeOtherDueReviews) {
      // oxlint-disable-next-line react/purity
      const now = new Date();
      return new Map(
        [...skillSrsStates].filter(
          ([skill, srs]) =>
            graph.has(skill) ||
            (!needsToBeIntroduced(srs, now) && srs.nextReviewAt <= now),
        ),
      );
    }
    return new Map([...skillSrsStates].filter(([skill]) => graph.has(skill)));
  }, [
    graph,
    skillSrsStates,
    listId,
    allStudySourcesEnabled,
    includeOtherDueReviews,
  ]);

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
                isPracticeCategoryEnabled(skill, excludedPracticeCategories) &&
                (listId != null ||
                  allStudySourcesEnabled ||
                  includeOtherDueReviews ||
                  graph.has(skill)),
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
      allStudySourcesEnabled,
      includeOtherDueReviews,
      excludedPracticeCategories,
    ],
  );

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
              ? {}
              : { listId, targetSkills: new Set(graph?.keys()) }),
            ...(emptyQueueReason == null ? {} : { emptyQueueReason }),
            isSkillEligible: (skill: Skill) => {
              if (
                !isPracticeCategoryEnabled(skill, excludedPracticeCategories)
              ) {
                return false;
              }
              if (listId == null && allStudySourcesEnabled) {
                return true;
              }
              if (graph?.has(skill)) {
                return true;
              }
              if (listId == null && includeOtherDueReviews) {
                return (
                  effectiveSkillSrsStates?.has(skill) === true ||
                  reviewQueue.items.some((item) => item.skill === skill)
                );
              }
              return false;
            },
          },
    [
      reviewQueue,
      graph,
      listId,
      emptyQueueReason,
      excludedPracticeCategories,
      allStudySourcesEnabled,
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
