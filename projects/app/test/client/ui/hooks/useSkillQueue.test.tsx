// @vitest-environment happy-dom

import { DbProvider } from "#client/ui/DbProvider.tsx";
import { useNewQueryClient } from "#client/ui/hooks/useNewQueryClient.js";
import { useSkillQueue } from "#client/ui/hooks/useSkillQueue.ts";
import { useBookmarkToggle } from "#client/ui/hooks/useBookmarkToggle.ts";
import { RizzleProvider } from "#client/ui/RizzleProvider.tsx";
import { TrpcProvider } from "#client/ui/TrpcProvider.tsx";
import { SkillQueueProvider } from "#client/ui/SkillQueueProvider.tsx";
import { QuestionFlagKind } from "#data/model.js";
import type {
  CustomStudyListId,
  HanziCharacter,
  HanziWord,
} from "#data/model.js";
import {
  hanziCharacterToWriting,
  hanziWordToGloss,
  hanziWordToGlossTyped,
  hanziWordToPinyinTone,
  hanziWordToPinyinTyped,
  skillKindFromSkill,
  skillPracticeCategoryFromSkillKind,
} from "#data/skills.ts";
import type { StudyListId } from "#data/studyLists.ts";
import { loadDictionary } from "#dictionary.ts";
import {
  customStudyListSetting,
  customStudyListWordSetting,
  getCustomStudyListKeyParams,
  getCustomStudyListWordKeyParams,
  getStudyCustomListToggleKeyParams,
  practiceMeaningUserToggleSetting,
  practicePronunciationUserToggleSetting,
  practiceWritingUserToggleSetting,
  studyBookmarksUserToggleSetting,
  studyCustomListUserToggleSetting,
  studyIncludeOtherDueReviewsUserToggleSetting,
  studyWordItemSetting,
} from "#data/userSettings.ts";
import { Rating } from "#util/fsrs.ts";
import type { Rizzle } from "#data/rizzleSchema.ts";
import { prettyQueue } from "#test/data/helpers.ts";
import { testWithRizzle } from "#test/util/rizzleHelpers.ts";
import { invariant } from "@pinyinly/lib/invariant";
import { sleep } from "@pinyinly/lib/sleep";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { act } from "react";
import { afterEach, expect, vi } from "vitest";

const test = testWithRizzle;

afterEach(() => {
  vi.resetAllMocks();
});

test(`throws when used outside of SkillQueueProvider`, () => {
  expect(() => renderHook(useSkillQueue)).toThrow(
    `useSkillQueue must be used within a SkillQueueProvider`,
  );
});

const testContextProviders = (opts: { rizzle: Rizzle; listId?: StudyListId }) =>
  function TestWrapper({ children }: PropsWithChildren) {
    const queryClient = useNewQueryClient();

    return (
      <TrpcProvider
        queryClient={queryClient}
        getServerSessionId={async () => null}
      >
        <QueryClientProvider client={queryClient}>
          <RizzleProvider.Context.Provider value={opts.rizzle}>
            <DbProvider>
              <SkillQueueProvider listId={opts.listId}>
                {children}
              </SkillQueueProvider>
            </DbProvider>
          </RizzleProvider.Context.Provider>
        </QueryClientProvider>
      </TrpcProvider>
    );
  };

test(`returns loading state from context`, async ({ rizzle }) => {
  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle }),
  });

  expect(result.current).toEqual({ loading: true });

  await waitFor(
    () => {
      expect(result.current.loading).toBe(false);
    },
    { timeout: 5000 },
  );

  unmount();
});

test(`Study becomes ready when empty and tracks live membership`, async ({
  rizzle,
}) => {
  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle, listId: `study` }),
  });
  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.reviewQueue.items).toEqual([]);
  });

  const key = studyWordItemSetting.entity.marshalKey({
    hanziWord: `你好:hello`,
  });
  await act(async () => {
    await rizzle.mutate.setSetting({
      key,
      value: studyWordItemSetting.entity.marshalValue({
        hanziWord: `你好:hello`,
        createdAt: new Date(),
      }),
      now: new Date(),
      skipHistory: false,
      historyId: undefined,
    });
  });
  await waitFor(() => {
    invariant(!result.current.loading);
    expect([...(result.current.targetSkills ?? [])]).toEqual([
      hanziWordToGlossTyped(`你好:hello` as HanziWord),
      hanziWordToPinyinTyped(`你好:hello` as HanziWord),
    ]);
    expect(result.current.reviewQueue.items.length).toBeGreaterThan(0);
    expect(
      result.current.reviewQueue.items.every(
        ({ skill }) =>
          result.current.loading === false &&
          result.current.targetSkills?.has(skill),
      ),
    ).toBe(true);
  });
  await act(async () => {
    await rizzle.mutate.setSetting({
      key,
      value: null,
      now: new Date(),
      skipHistory: false,
      historyId: undefined,
    });
  });
  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.reviewQueue.items).toEqual([]);
  });
  unmount();
});

test(`scoped practice excludes unrelated retries and practices not-due targets`, async ({
  rizzle,
}) => {
  const hanziWord = `你好:hello`;
  await rizzle.mutate.setSetting({
    key: studyWordItemSetting.entity.marshalKey({ hanziWord }),
    value: studyWordItemSetting.entity.marshalValue({
      hanziWord,
      createdAt: new Date(),
    }),
    now: new Date(),
    skipHistory: false,
    historyId: undefined,
  });
  const targetSkills = [
    hanziWordToGlossTyped(hanziWord),
    hanziWordToPinyinTyped(hanziWord),
  ];
  for (const [index, skill] of [
    ...targetSkills,
    hanziWordToGlossTyped(`好:good`),
  ].entries()) {
    await rizzle.mutate.rateSkill({
      id: `scoped-rating-${index}`,
      reviewId: `scoped-review-${index}`,
      skill,
      rating: index === 2 ? Rating.Again : Rating.Good,
      now: Date.now(),
      durationMs: 1000,
    });
  }
  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle, listId: `study` }),
  });
  await waitFor(() => {
    invariant(!result.current.loading);
    const queue = result.current.reviewQueue;
    expect(queue.items).toHaveLength(2);
    expect(new Set(queue.items.map(({ skill }) => skill))).toEqual(
      new Set(targetSkills),
    );
    expect(queue.retryCount).toBe(0);
    expect(queue.dueCount).toBe(0);
    expect(queue.overDueCount).toBe(0);
    expect(queue.newContentCount + queue.newDifficultyCount).toBe(0);
  });
  unmount();
});

test(`practice settings filter disabled categories from the queue`, async ({
  rizzle,
}) => {
  const now = new Date();
  await Promise.all([
    rizzle.mutate.setSetting({
      key: practiceMeaningUserToggleSetting.entity.marshalKey({}),
      value: practiceMeaningUserToggleSetting.entity.marshalValue({
        enabled: false,
      }),
      now,
      skipHistory: false,
      historyId: undefined,
    }),
    rizzle.mutate.setSetting({
      key: practicePronunciationUserToggleSetting.entity.marshalKey({}),
      value: practicePronunciationUserToggleSetting.entity.marshalValue({
        enabled: true,
      }),
      now,
      skipHistory: false,
      historyId: undefined,
    }),
    rizzle.mutate.setSetting({
      key: practiceWritingUserToggleSetting.entity.marshalKey({}),
      value: practiceWritingUserToggleSetting.entity.marshalValue({
        enabled: false,
      }),
      now,
      skipHistory: false,
      historyId: undefined,
    }),
  ]);

  const hanziWord = `你好:hello`;
  await rizzle.mutate.setSetting({
    key: studyWordItemSetting.entity.marshalKey({ hanziWord }),
    value: studyWordItemSetting.entity.marshalValue({
      hanziWord,
      createdAt: now,
    }),
    now,
    skipHistory: false,
    historyId: undefined,
  });

  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle, listId: `study` }),
  });
  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.targetSkills?.size).toBeGreaterThan(0);
    expect(
      new Set(
        [...(result.current.targetSkills ?? [])].map((skill) =>
          skillPracticeCategoryFromSkillKind(skillKindFromSkill(skill)),
        ),
      ),
    ).toEqual(new Set([`pronunciation`]));
    expect(result.current.reviewQueue.items.length).toBeGreaterThan(0);
  });
  unmount();
});

async function seedListWords(
  rizzle: Rizzle,
  listId: CustomStudyListId,
  name: string,
  hanziWords: readonly HanziWord[],
  now = new Date(),
) {
  const listKeyParams = getCustomStudyListKeyParams(listId);
  const entries: { key: string; value: Record<string, unknown> | null }[] = [
    {
      key: customStudyListSetting.entity.marshalKey(listKeyParams),
      value: customStudyListSetting.encodeStoredValue(listKeyParams, {
        ...listKeyParams,
        name,
        parentId: null,
        createdAt: now,
      }),
    },
  ];
  for (const [index, hanziWord] of hanziWords.entries()) {
    const wordKeyParams = getCustomStudyListWordKeyParams(listId, hanziWord);
    entries.push({
      key: customStudyListWordSetting.entity.marshalKey(wordKeyParams),
      value: customStudyListWordSetting.encodeStoredValue(wordKeyParams, {
        ...wordKeyParams,
        createdAt: new Date(now.getTime() + index),
      }),
    });
  }
  await rizzle.mutate.setSettings({ entries, now });
}

test(`global queue uses selected Lists and Bookmarks`, async ({ rizzle }) => {
  vi.spyOn(SkillQueueProvider.mockable, `getMaxQueueItems`).mockReturnValue(
    Infinity,
  );
  const now = new Date();
  await rizzle.mutate.setSetting({
    key: studyBookmarksUserToggleSetting.entity.marshalKey({}),
    value: studyBookmarksUserToggleSetting.entity.marshalValue({
      enabled: false,
    }),
    now,
    skipHistory: false,
    historyId: undefined,
  });

  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle }),
  });
  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.reviewQueue.items).toEqual([]);
    expect(result.current.emptyQueueReason).toBe(`noListsSelected`);
  });

  const hsk1Id = `hsk1_imported` as CustomStudyListId;
  await seedListWords(rizzle, hsk1Id, `HSK 1`, [`人:person`], now);
  await waitFor(() => {
    invariant(!result.current.loading);
    expect(
      result.current.reviewQueue.items.map(({ skill }) => skill),
    ).toContain(hanziWordToGloss(`人:person`));
  });

  const toggleParams = getStudyCustomListToggleKeyParams(hsk1Id);
  await rizzle.mutate.setSetting({
    key: studyCustomListUserToggleSetting.entity.marshalKey(toggleParams),
    value: studyCustomListUserToggleSetting.entity.marshalValue({
      ...toggleParams,
      enabled: false,
    }),
    now,
    skipHistory: true,
  });

  const hanziWord = `好:good`;
  await rizzle.mutate.setSetting({
    key: studyBookmarksUserToggleSetting.entity.marshalKey({}),
    value: studyBookmarksUserToggleSetting.entity.marshalValue({
      enabled: true,
    }),
    now,
    skipHistory: false,
    historyId: undefined,
  });
  await rizzle.mutate.setSetting({
    key: studyWordItemSetting.entity.marshalKey({ hanziWord }),
    value: studyWordItemSetting.entity.marshalValue({
      hanziWord,
      createdAt: now,
    }),
    now,
    skipHistory: false,
    historyId: undefined,
  });

  await waitFor(() => {
    invariant(!result.current.loading);
    expect(
      result.current.reviewQueue.items.map(({ skill }) => skill),
    ).toContain(hanziWordToGlossTyped(hanziWord));
  });
  unmount();
});

test(`Study buttons toggle meanings independently`, async ({ rizzle }) => {
  const { result, unmount } = renderHook(
    () => ({
      first: useBookmarkToggle(`好:good`),
      second: useBookmarkToggle(`好:like`),
    }),
    { wrapper: testContextProviders({ rizzle }) },
  );
  await waitFor(() => {
    expect(result.current.first.isLoading).toBe(false);
  });
  act(() => {
    result.current.first.toggle();
  });
  await waitFor(() => {
    expect(result.current.first.isBookmarked).toBe(true);
  });
  expect(result.current.second.isBookmarked).toBe(false);
  act(() => {
    result.current.second.toggle();
  });
  await waitFor(() => {
    expect(result.current.second.isBookmarked).toBe(true);
  });
  act(() => {
    result.current.first.toggle();
  });
  await waitFor(() => {
    expect(result.current.first.isBookmarked).toBe(false);
  });
  expect(result.current.second.isBookmarked).toBe(true);
  act(() => {
    result.current.first.toggle();
  });
  await waitFor(() => {
    expect(result.current.first.isBookmarked).toBe(true);
  });
  unmount();
});

test(`new users are taught the simplest words first`, async ({ rizzle }) => {
  // Increase the number of queue items to 10 so we can check more than one.
  vi.spyOn(SkillQueueProvider.mockable, `getMaxQueueItems`).mockReturnValue(
    Infinity,
  );

  const dictionary = await loadDictionary();
  await seedListWords(
    rizzle,
    `hsk-1-seed` as CustomStudyListId,
    `HSK 1`,
    dictionary.hsk1HanziWords,
  );
  await seedListWords(
    rizzle,
    `hsk-2-seed` as CustomStudyListId,
    `HSK 2`,
    dictionary.hsk2HanziWords,
  );
  await seedListWords(
    rizzle,
    `hsk-3-seed` as CustomStudyListId,
    `HSK 3`,
    dictionary.hsk3HanziWords,
  );
  await seedListWords(
    rizzle,
    `hsk-4-seed` as CustomStudyListId,
    `HSK 4`,
    dictionary.hsk4HanziWords,
  );

  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle }),
  });

  // Wait a little bit so to skip past initial "loading false" state.
  await act(async () => sleep(5));
  await waitFor(
    () => {
      expect(result.current.loading).toBe(false);
    },
    { timeout: 5000 },
  );

  invariant(!result.current.loading, `expected skill queue to be loaded`);

  const queue = result.current.reviewQueue;
  expect(prettyQueue(queue).slice(0, 10)).toMatchInlineSnapshot(`
    [
      "he:一:one (🌱 NEW SKILL)",
      "he:人:person (🌱 NEW SKILL)",
      "he:八:eight (🌱 NEW SKILL)",
      "he:乙:second (🌱 NEW SKILL)",
      "he:又:again (🌱 NEW SKILL)",
      "he:厂:cliff (🌱 NEW SKILL)",
      "he:凵:box (🌱 NEW SKILL)",
      "he:亻:person (🌱 NEW SKILL)",
      "he:氏:clanName (🌱 NEW SKILL)",
      "he:厶:private (🌱 NEW SKILL)",
    ]
  `);

  const blockedQueue = {
    items: queue.items.filter(
      ({ flag }) => flag?.kind === QuestionFlagKind.Blocked,
    ),
  };

  expect(prettyQueue(blockedQueue).slice(0, 10)).toMatchInlineSnapshot(`
    [
      "he:𠂆:slope (🟥 BLOCKED)",
      "he:𠂇:hand (🟥 BLOCKED)",
      "he:𠂉:knife (🟥 BLOCKED)",
      "he:冖:cover (🟥 BLOCKED)",
      "he:𭕄:radical (🟥 BLOCKED)",
      "he:𠂊:hands (🟥 BLOCKED)",
      "he:亅:hook (🟥 BLOCKED)",
      "he:丶:dot (🟥 BLOCKED)",
      "he:丿:slash (🟥 BLOCKED)",
      "he:乚:hidden (🟥 BLOCKED)",
    ]
  `);

  unmount();
});

test(`keeps two review items ready for the quiz`, async ({ rizzle }) => {
  vi.spyOn(SkillQueueProvider.mockable, `getMaxQueueItems`).mockReturnValue(2);

  const dictionary = await loadDictionary();
  await seedListWords(
    rizzle,
    `hsk-1-seed` as CustomStudyListId,
    `HSK 1`,
    dictionary.hsk1HanziWords,
  );

  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle }),
  });

  await waitFor(
    () => {
      expect(result.current.loading).toBe(false);
    },
    { timeout: 5000 },
  );

  invariant(!result.current.loading, `expected skill queue to be loaded`);
  expect(result.current.reviewQueue.items).toHaveLength(2);

  unmount();
});

test(`queuedHanziWords reflects enabled Lists and Bookmark sources across the learning graph`, async ({
  rizzle,
}) => {
  const now = new Date();
  await rizzle.mutate.setSetting({
    key: studyBookmarksUserToggleSetting.entity.marshalKey({}),
    value: studyBookmarksUserToggleSetting.entity.marshalValue({
      enabled: false,
    }),
    now,
    skipHistory: false,
    historyId: undefined,
  });

  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle }),
  });
  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.queuedHanziWords?.size).toBe(0);
  });

  const listId = `hsk1_imported` as CustomStudyListId;
  await seedListWords(
    rizzle,
    listId,
    `HSK 1`,
    [`人:person`, `一起:together`],
    now,
  );
  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.reviewQueue.items).toHaveLength(2);
    expect(result.current.queuedHanziWords?.has(`人:person`)).toBe(true);
    expect(result.current.queuedHanziWords?.has(`一起:together`)).toBe(true);
  });

  const toggleParams = getStudyCustomListToggleKeyParams(listId);
  await rizzle.mutate.setSetting({
    key: studyCustomListUserToggleSetting.entity.marshalKey(toggleParams),
    value: studyCustomListUserToggleSetting.entity.marshalValue({
      ...toggleParams,
      enabled: false,
    }),
    now,
    skipHistory: true,
  });

  const bookmarkedWord = `好:good` as HanziWord;
  await rizzle.mutate.setSetting({
    key: studyWordItemSetting.entity.marshalKey({ hanziWord: bookmarkedWord }),
    value: studyWordItemSetting.entity.marshalValue({
      hanziWord: bookmarkedWord,
      createdAt: now,
    }),
    now,
    skipHistory: false,
    historyId: undefined,
  });
  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.queuedHanziWords?.has(bookmarkedWord)).toBe(false);
  });

  await rizzle.mutate.setSetting({
    key: studyBookmarksUserToggleSetting.entity.marshalKey({}),
    value: studyBookmarksUserToggleSetting.entity.marshalValue({
      enabled: true,
    }),
    now,
    skipHistory: false,
    historyId: undefined,
  });
  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.queuedHanziWords?.has(bookmarkedWord)).toBe(true);
  });

  unmount();
});

test(`exposes listId, isSkillEligible, and emptyQueueReason`, async ({
  rizzle,
}) => {
  const now = new Date();
  for (const setting of [
    practiceMeaningUserToggleSetting,
    practicePronunciationUserToggleSetting,
    practiceWritingUserToggleSetting,
  ]) {
    await rizzle.mutate.setSetting({
      key: setting.entity.marshalKey({}),
      value: setting.entity.marshalValue({ enabled: false }),
      now,
      skipHistory: false,
      historyId: undefined,
    });
  }

  const { result: scopedResult, unmount: unmountScoped } = renderHook(
    useSkillQueue,
    {
      wrapper: testContextProviders({ rizzle, listId: `hsk-1` }),
    },
  );
  expect(scopedResult.current.listId).toBe(`hsk-1`);

  await waitFor(() => {
    invariant(!scopedResult.current.loading);
    expect(scopedResult.current.listId).toBe(`hsk-1`);
    expect(scopedResult.current.emptyQueueReason).toBe(`noPracticeCategories`);
    expect(scopedResult.current.reviewQueue.items).toEqual([]);
    expect(
      scopedResult.current.isSkillEligible?.(hanziWordToGloss(`人:person`)),
    ).toBe(false);
  });

  await rizzle.mutate.setSetting({
    key: practiceMeaningUserToggleSetting.entity.marshalKey({}),
    value: practiceMeaningUserToggleSetting.entity.marshalValue({
      enabled: true,
    }),
    now,
    skipHistory: false,
    historyId: undefined,
  });

  await waitFor(() => {
    invariant(!scopedResult.current.loading);
    expect(scopedResult.current.emptyQueueReason).toBeUndefined();
    expect(
      scopedResult.current.isSkillEligible?.(
        hanziWordToGlossTyped(`人:person`),
      ),
    ).toBe(true);
    expect(
      scopedResult.current.isSkillEligible?.(
        hanziCharacterToWriting(`人` as HanziCharacter),
      ),
    ).toBe(false);
  });

  unmountScoped();

  const { result: globalResult, unmount: unmountGlobal } = renderHook(
    useSkillQueue,
    {
      wrapper: testContextProviders({ rizzle }),
    },
  );

  await waitFor(() => {
    invariant(!globalResult.current.loading);
    expect(globalResult.current.listId).toBeUndefined();
    expect(globalResult.current.emptyQueueReason).toBe(`noWordsToStudy`);
    expect(globalResult.current.reviewQueue.items).toEqual([]);
  });

  await rizzle.mutate.setSetting({
    key: studyBookmarksUserToggleSetting.entity.marshalKey({}),
    value: studyBookmarksUserToggleSetting.entity.marshalValue({
      enabled: false,
    }),
    now,
    skipHistory: false,
    historyId: undefined,
  });

  await waitFor(() => {
    invariant(!globalResult.current.loading);
    expect(globalResult.current.listId).toBeUndefined();
    expect(globalResult.current.emptyQueueReason).toBe(`noListsSelected`);
    expect(globalResult.current.reviewQueue.items).toEqual([]);
    expect(
      globalResult.current.isSkillEligible?.(hanziWordToGloss(`人:person`)),
    ).toBe(false);
  });

  unmountGlobal();
});

test(`custom study lists and includeOtherDueReviews toggle control global queue`, async ({
  rizzle,
}) => {
  const now = new Date();
  await rizzle.mutate.setSetting({
    key: studyBookmarksUserToggleSetting.entity.marshalKey({}),
    value: studyBookmarksUserToggleSetting.entity.marshalValue({
      enabled: false,
    }),
    now,
    skipHistory: true,
  });

  const listId = `chapter1` as CustomStudyListId;
  const listKeyParams = getCustomStudyListKeyParams(listId);
  await rizzle.mutate.setSetting({
    key: customStudyListSetting.entity.marshalKey(listKeyParams),
    value: customStudyListSetting.encodeStoredValue(listKeyParams, {
      ...listKeyParams,
      name: `Chapter 1`,
      parentId: null,
      createdAt: now,
    }),
    now,
    skipHistory: true,
  });

  const listWord = `你好:hello` as HanziWord;
  const wordKeyParams = getCustomStudyListWordKeyParams(listId, listWord);
  await rizzle.mutate.setSetting({
    key: customStudyListWordSetting.entity.marshalKey(wordKeyParams),
    value: customStudyListWordSetting.encodeStoredValue(wordKeyParams, {
      ...wordKeyParams,
      createdAt: now,
    }),
    now,
    skipHistory: true,
  });

  // Rate an off-list skill 10 days ago with Again so it is due now (not forgotten, not in Chapter 1)
  const offListDueSkill = hanziWordToGlossTyped(`人:person`);
  await rizzle.mutate.rateSkill({
    id: `off-list-due`,
    reviewId: `off-list-review`,
    skill: offListDueSkill,
    rating: Rating.Again,
    now: now.getTime() - 2 * 60 * 60 * 1000,
    durationMs: 1000,
  });

  // Rate an off-list skill Easy so it is not due
  const offListNotDueSkill = hanziWordToGlossTyped(`大:big`);
  await rizzle.mutate.rateSkill({
    id: `off-list-not-due`,
    reviewId: `off-list-review-2`,
    skill: offListNotDueSkill,
    rating: Rating.Easy,
    now: now.getTime() - 1000,
    durationMs: 1000,
  });

  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle }),
  });

  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.emptyQueueReason).toBeUndefined();
    expect(result.current.otherDueReviewCount).toBe(1);
    expect(
      result.current.isSkillEligible?.(hanziWordToGlossTyped(listWord)),
    ).toBe(true);
    expect(result.current.isSkillEligible?.(offListDueSkill)).toBe(false);
    expect(result.current.isSkillEligible?.(offListNotDueSkill)).toBe(false);
  });

  // Enable includeOtherDueReviews -> due off-list skill is eligible, not-due stays excluded
  await act(async () => {
    await rizzle.mutate.setSetting({
      key: studyIncludeOtherDueReviewsUserToggleSetting.entity.marshalKey({}),
      value: studyIncludeOtherDueReviewsUserToggleSetting.encodeStoredValue(
        {},
        { enabled: true },
      ),
      now: new Date(),
      skipHistory: true,
    });
  });

  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.otherDueReviewCount).toBe(1);
    expect(result.current.isSkillEligible?.(offListDueSkill)).toBe(true);
    expect(result.current.isSkillEligible?.(offListNotDueSkill)).toBe(false);
  });

  // Disable Chapter 1 while includeOtherDueReviews is ON -> no noStudySources empty reason
  const toggleParams = getStudyCustomListToggleKeyParams(listId);
  await act(async () => {
    await rizzle.mutate.setSetting({
      key: studyCustomListUserToggleSetting.entity.marshalKey(toggleParams),
      value: studyCustomListUserToggleSetting.encodeStoredValue(toggleParams, {
        ...toggleParams,
        enabled: false,
      }),
      now: new Date(),
      skipHistory: true,
    });
  });

  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.emptyQueueReason).toBeUndefined();
    expect(result.current.isSkillEligible?.(offListDueSkill)).toBe(true);
    expect(
      result.current.isSkillEligible?.(hanziWordToGlossTyped(listWord)),
    ).toBe(false);
  });

  unmount();
});

test(`tone remediation stays eligible and advances when not all lists are enabled`, async ({
  rizzle,
}) => {
  const now = new Date();
  await rizzle.mutate.setSetting({
    key: studyBookmarksUserToggleSetting.entity.marshalKey({}),
    value: studyBookmarksUserToggleSetting.entity.marshalValue({
      enabled: false,
    }),
    now,
    skipHistory: true,
  });
  await seedListWords(
    rizzle,
    `list-person` as CustomStudyListId,
    `HSK 1`,
    [`人:person`],
    now,
  );

  const hanziWord = `人:person` as HanziWord;
  const typedSkill = hanziWordToPinyinTyped(hanziWord);
  const toneSkill = hanziWordToPinyinTone(hanziWord);

  // Introduce the typed pinyin skill first so failure triggers remediation.
  await rizzle.mutate.rateSkill({
    id: `intro-typed`,
    reviewId: `intro-review`,
    skill: typedSkill,
    rating: Rating.Good,
    now: now.getTime() - 10 * 60 * 1000,
    durationMs: 1000,
  });

  // Fail with a wrong-tone mistake (rèn instead of rén).
  await rizzle.mutate.rateSkill({
    id: `fail-typed`,
    reviewId: `fail-review`,
    skill: typedSkill,
    rating: Rating.Again,
    now: now.getTime() - 5 * 60 * 1000,
    durationMs: 1000,
  });
  await rizzle.mutate.saveHanziPinyinMistake({
    id: `mistake-tone`,
    reviewId: `fail-review`,
    hanziOrHanziWord: hanziWord,
    pinyin: `rèn`,
    now: now.getTime() - 5 * 60 * 1000,
  });

  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle }),
  });

  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.reviewQueue.items[0]?.skill).toBe(toneSkill);
    expect(result.current.isSkillEligible?.(toneSkill)).toBe(true);
  });

  // Complete the 3 required tone remediation attempts.
  for (let i = 1; i <= 3; i++) {
    await act(async () => {
      await rizzle.mutate.rateSkill({
        id: `tone-pass-${i}`,
        reviewId: `tone-review-${i}`,
        skill: toneSkill,
        rating: Rating.Good,
        now: now.getTime() - (4 - i) * 60 * 1000,
        durationMs: 1000,
      });
    });
  }

  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.reviewQueue.items[0]?.skill).toBe(typedSkill);
    expect(result.current.isSkillEligible?.(typedSkill)).toBe(true);
  });

  unmount();
});

test(`list-scoped queue marks queued pronunciation remediation skills as eligible`, async ({
  rizzle,
}) => {
  const now = new Date();
  const hanziWord = `人:person` as HanziWord;
  const typedSkill = hanziWordToPinyinTyped(hanziWord);
  const toneSkill = hanziWordToPinyinTone(hanziWord);

  await rizzle.mutate.rateSkill({
    id: `list-intro-typed`,
    reviewId: `list-intro-review`,
    skill: typedSkill,
    rating: Rating.Good,
    now: now.getTime() - 10 * 60 * 1000,
    durationMs: 1000,
  });
  await rizzle.mutate.rateSkill({
    id: `list-fail-typed`,
    reviewId: `list-fail-review`,
    skill: typedSkill,
    rating: Rating.Again,
    now: now.getTime() - 5 * 60 * 1000,
    durationMs: 1000,
  });
  await rizzle.mutate.saveHanziPinyinMistake({
    id: `list-mistake-tone`,
    reviewId: `list-fail-review`,
    hanziOrHanziWord: hanziWord,
    pinyin: `rèn`,
    now: now.getTime() - 5 * 60 * 1000,
  });

  const { result, unmount } = renderHook(useSkillQueue, {
    wrapper: testContextProviders({ rizzle, listId: `hsk-1` }),
  });

  await waitFor(() => {
    invariant(!result.current.loading);
    expect(result.current.reviewQueue.items[0]?.skill).toBe(toneSkill);
    expect(result.current.isSkillEligible?.(toneSkill)).toBe(true);
  });

  unmount();
});
