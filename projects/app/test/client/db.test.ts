import * as dbModule from "#client/db.js";
import { seedSkillReviews, 汉 } from "#test/data/helpers.ts";
import { formatTimeOffset, ratingToEmoji } from "#test/helpers.ts";
import { matchAllHanziCharacters } from "#data/hanzi.ts";
import {
  customStudyListSetting,
  customStudyListWordSetting,
  getCustomStudyListKeyParams,
  getCustomStudyListWordKeyParams,
  getStudyCustomListToggleKeyParams,
  getStudyWordKeyParams,
  studyCustomListUserToggleSetting,
  studyWordItemSetting,
} from "#data/userSettings.ts";
import type { CustomStudyListId, HanziWord } from "#data/model.ts";
import { loadDictionary } from "#dictionary.js";
import { testWithDb, testWithRizzle } from "#test/util/rizzleHelpers.ts";
import { nonNullable } from "@pinyinly/lib/invariant";
import { afterEach, beforeAll, beforeEach, describe, expect, vi } from "vitest";

beforeAll(async () => {
  await loadDictionary();
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: [`Date`] });
});

afterEach(() => {
  vi.useRealTimers();
});

testWithRizzle(
  `passkey collection exposes load errors and can retry`,
  async ({ rizzle }) => {
    const failure = new Error(`Passkeys unavailable`);
    let shouldFail = true;
    const db = dbModule.makeDb(rizzle, {
      listPasskeys: async () => {
        if (shouldFail) {
          throw failure;
        }
        return [
          {
            id: `credential`,
            name: `Keychain`,
            createdAt: `2025-01-02T03:04:05.000Z`,
            lastUsedAt: `2025-02-03T04:05:06.000Z`,
          },
        ];
      },
    });

    try {
      await expect(db.passkeyCollection.preload()).rejects.toBe(failure);
      expect(db.passkeyCollection.status).toBe(`error`);

      shouldFail = false;
      await db.passkeyCollection.utils.retry();
      expect(db.passkeyCollection.status).toBe(`ready`);
      expect(
        db.passkeyCollection.toArray.map(
          ({ id, name, createdAt, lastUsedAt }) => ({
            id,
            name,
            createdAt,
            lastUsedAt,
          }),
        ),
      ).toEqual([
        {
          id: `credential`,
          name: `Keychain`,
          createdAt: new Date(`2025-01-02T03:04:05.000Z`),
          lastUsedAt: new Date(`2025-02-03T04:05:06.000Z`),
        },
      ]);
    } finally {
      await db.passkeyCollection.cleanup();
    }
  },
);

describe(`bookmarkedWordsCollection`, () => {
  const test = testWithDb;

  test(`hanziWord field retains existing storage keys and aliases`, () => {
    const createdAt = new Date();
    const keyParams = getStudyWordKeyParams(`你好:hello`);
    expect(studyWordItemSetting.entity.marshalKey(keyParams)).toBe(
      `pwi/你好:hello`,
    );
    expect(studyWordItemSetting.entity.unmarshalKey(`pwi/你好:hello`)).toEqual({
      hanziWord: `你好:hello`,
    });
    expect(
      studyWordItemSetting.decode(keyParams, {
        w: `你好:hello`,
        c: createdAt.toISOString(),
      }),
    ).toEqual({ hanziWord: `你好:hello`, createdAt });
    expect(
      studyWordItemSetting.encodeStoredValue(keyParams, {
        ...keyParams,
        createdAt,
      }),
    ).toEqual({ c: createdAt.toISOString() });
  });

  test(`decodes stripped settings and tracks removal`, async ({
    db,
    rizzle,
  }) => {
    const keyParams = getStudyWordKeyParams(`你好:hello`);
    const key = studyWordItemSetting.entity.marshalKey(keyParams);
    const createdAt = new Date();
    await rizzle.mutate.setSetting({
      key,
      value: studyWordItemSetting.encodeStoredValue(keyParams, {
        ...keyParams,
        createdAt,
      }),
      now: new Date(),
      skipHistory: true,
    });
    await db.bookmarkedWordsCollection.preload();
    await vi.waitFor(() => {
      expect(db.bookmarkedWordsCollection.toArray).toEqual([
        expect.objectContaining({ ...keyParams, createdAt }),
      ]);
    });
    await rizzle.mutate.setSetting({
      key,
      value: null,
      now: new Date(),
      skipHistory: true,
    });
    await vi.waitFor(() => {
      expect(db.bookmarkedWordsCollection.toArray).toEqual([]);
    });
  });

  test(`decodes legacy full payloads and tracks added-date updates`, async ({
    db,
    rizzle,
  }) => {
    const keyParams = getStudyWordKeyParams(`你好:hello`);
    const key = studyWordItemSetting.entity.marshalKey(keyParams);
    const createdAt = new Date();
    await rizzle.mutate.setSetting({
      key,
      value: studyWordItemSetting.entity.marshalValue({
        ...keyParams,
        createdAt,
      }),
      now: new Date(),
      skipHistory: true,
    });
    await db.bookmarkedWordsCollection.preload();
    await vi.waitFor(() => {
      expect(db.bookmarkedWordsCollection.toArray).toEqual([
        expect.objectContaining({ ...keyParams, createdAt }),
      ]);
    });
    await rizzle.mutate.setSetting({
      key,
      value: studyWordItemSetting.encodeStoredValue(keyParams, {
        ...keyParams,
        createdAt: new Date(createdAt.getTime() + 1000),
      }),
      now: new Date(),
      skipHistory: true,
    });
    await vi.waitFor(() => {
      expect(db.bookmarkedWordsCollection.toArray).toEqual([
        expect.objectContaining({
          ...keyParams,
          createdAt: new Date(createdAt.getTime() + 1000),
        }),
      ]);
    });
  });

  test(`ignores unrelated and invalid settings`, async ({ db, rizzle }) => {
    for (const key of [
      `userName`,
      studyWordItemSetting.entity.marshalKey({ hanziWord: `你好:hello` }),
      studyWordItemSetting.entity.keyPrefix,
    ]) {
      await rizzle.mutate.setSetting({
        key,
        value: {},
        now: new Date(),
        skipHistory: true,
      });
    }
    await db.bookmarkedWordsCollection.preload();
    expect(db.bookmarkedWordsCollection.toArray).toEqual([]);
  });

  test(`joins exact meanings with dates and excludes legacy character selections`, async ({
    db,
    rizzle,
  }) => {
    const dictionary = await loadDictionary();
    const expected = dictionary.lookupHanzi(汉`好`).map(([word]) => word);
    expect(expected.length).toBeGreaterThan(1);
    const exactWord = nonNullable(expected[0]);
    const createdAt = new Date();
    for (const word of [exactWord, `missing:meaning`] as const) {
      const keyParams = getStudyWordKeyParams(word);
      await rizzle.mutate.setSetting({
        key: studyWordItemSetting.entity.marshalKey(keyParams),
        value: studyWordItemSetting.encodeStoredValue(keyParams, {
          ...keyParams,
          createdAt,
        }),
        now: new Date(),
        skipHistory: true,
      });
    }
    await rizzle.mutate.setSetting({
      key: `${studyWordItemSetting.entity.keyPrefix}好`,
      value: studyWordItemSetting.entity.marshalValue({
        hanziWord: exactWord,
        createdAt: new Date(),
      }),
      now: new Date(),
      skipHistory: true,
    });
    await db.bookmarkedHanziWordsCollection.preload();
    await vi.waitFor(() => {
      expect(
        db.bookmarkedHanziWordsCollection.toArray
          .map(({ hanziWord }) => hanziWord)
          .sort(),
      ).toEqual([exactWord]);
      expect(db.bookmarkedHanziWordsCollection.toArray[0]?.createdAt).toEqual(
        createdAt,
      );
    });
    await rizzle.mutate.setSetting({
      key: studyWordItemSetting.entity.marshalKey({ hanziWord: exactWord }),
      value: null,
      now: new Date(),
      skipHistory: true,
    });
    await vi.waitFor(() => {
      expect(
        db.bookmarkedHanziWordsCollection.toArray.map(
          ({ hanziWord }) => hanziWord,
        ),
      ).toEqual([]);
    });
  });
});

describe(`customStudyLists collections`, () => {
  const test = testWithDb;

  test(`decodes custom study lists, word memberships across multiple lists, and toggles`, async ({
    db,
    rizzle,
  }) => {
    const now = new Date();
    const list1 = `list_1` as CustomStudyListId;
    const list2 = `list_2` as CustomStudyListId;
    const word = `你好:hello` as HanziWord;

    for (const [listId, name, parentId] of [
      [list1, `Textbook`, null],
      [list2, `Chapter 1`, list1],
    ] as const) {
      const keyParams = getCustomStudyListKeyParams(listId);
      await rizzle.mutate.setSetting({
        key: customStudyListSetting.entity.marshalKey(keyParams),
        value: customStudyListSetting.encodeStoredValue(keyParams, {
          ...keyParams,
          name,
          parentId,
          createdAt: now,
        }),
        now,
        skipHistory: true,
      });
    }

    for (const listId of [list1, list2]) {
      const keyParams = getCustomStudyListWordKeyParams(listId, word);
      await rizzle.mutate.setSetting({
        key: customStudyListWordSetting.entity.marshalKey(keyParams),
        value: customStudyListWordSetting.encodeStoredValue(keyParams, {
          ...keyParams,
          createdAt: now,
        }),
        now,
        skipHistory: true,
      });
    }

    const toggleKeyParams = getStudyCustomListToggleKeyParams(list2);
    await rizzle.mutate.setSetting({
      key: studyCustomListUserToggleSetting.entity.marshalKey(toggleKeyParams),
      value: studyCustomListUserToggleSetting.encodeStoredValue(
        toggleKeyParams,
        {
          ...toggleKeyParams,
          enabled: false,
        },
      ),
      now,
      skipHistory: true,
    });

    await db.customStudyListsCollection.preload();
    await db.customStudyListWordsCollection.preload();
    await db.customStudyListHanziWordsCollection.preload();
    await db.customStudyListToggleSettingsCollection.preload();

    await vi.waitFor(() => {
      expect(db.customStudyListsCollection.toArray).toHaveLength(2);
      expect(db.customStudyListHanziWordsCollection.toArray).toHaveLength(2);
      expect(db.customStudyListToggleSettingsCollection.toArray).toEqual([
        expect.objectContaining({ listId: list2, enabled: false }),
      ]);
    });

    await rizzle.mutate.setSetting({
      key: customStudyListSetting.entity.marshalKey(
        getCustomStudyListKeyParams(list2),
      ),
      value: null,
      now,
      skipHistory: true,
    });

    await vi.waitFor(() => {
      expect(
        db.customStudyListsCollection.toArray.map((l) => l.listId),
      ).toEqual([list1]);
    });
  });

  test(`ignores invalid keys for sl/ and sli/ prefixes`, async ({
    db,
    rizzle,
  }) => {
    for (const key of [
      `sl/`,
      `sl/bad:id`,
      `sli/bad:id/你好:hello`,
      `sli/list1/你好`,
      `studyList/bad:id`,
    ]) {
      await rizzle.mutate.setSetting({
        key,
        value: {},
        now: new Date(),
        skipHistory: true,
      });
    }

    await db.customStudyListsCollection.preload();
    await db.customStudyListWordsCollection.preload();
    await db.customStudyListToggleSettingsCollection.preload();

    expect(db.customStudyListsCollection.toArray).toEqual([]);
    expect(db.customStudyListWordsCollection.toArray).toEqual([]);
    expect(db.customStudyListToggleSettingsCollection.toArray).toEqual([]);
  });
});

describe(`dictionaryCollection hanziCharacterCount`, () => {
  const test = testWithDb;

  test(`computes hanziCharacterCount for single character entries`, async ({
    db,
  }) => {
    await db.dictionaryCollection.preload();
    const entries = db.dictionaryCollection.toArray;

    // Find entries with single characters
    const singleCharEntries = entries.filter(
      (e: dbModule.DictionaryCollectionEntry) =>
        matchAllHanziCharacters(e.hanzi).length === 1,
    );
    expect(singleCharEntries.length).toBeGreaterThan(0);

    // All single character entries should have hanziCharacterCount of 1
    for (const entry of singleCharEntries) {
      expect(entry.hanziCharacterCount).toBe(1);
    }
  });

  test(`computes hanziCharacterCount for multi-character entries`, async ({
    db,
  }) => {
    await db.dictionaryCollection.preload();
    const entries = db.dictionaryCollection.toArray;

    // Find entries with multi-character words
    const multiCharEntries = entries.filter(
      (e: dbModule.DictionaryCollectionEntry) =>
        matchAllHanziCharacters(e.hanzi).length > 1,
    );
    expect(multiCharEntries.length).toBeGreaterThan(0);

    // Multi-character entries should have hanziCharacterCount matching the number of hanzi characters
    for (const entry of multiCharEntries) {
      expect(entry.hanziCharacterCount).toBe(
        matchAllHanziCharacters(entry.hanzi).length,
      );
    }
  });

  test(`includes hskSortKey for built-in entries`, async ({ db }) => {
    await db.dictionaryCollection.preload();
    const builtInEntry = db.dictionaryCollection.toArray.find(
      (e: dbModule.DictionaryCollectionEntry) => e.hsk != null,
    );

    expect(builtInEntry).toBeDefined();
    expect(builtInEntry?.hskSortKey).toBeGreaterThan(0);
  });

  test(`includes glossCount for built-in entries`, async ({ db }) => {
    await db.dictionaryCollection.preload();
    const entries = db.dictionaryCollection.toArray;

    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(entry.glossCount).toBe(entry.gloss.length);
      expect(entry.glossCount).toBeGreaterThan(0);
    }
  });
});

describe(`dictionaryCollection hskFirstAppearance`, () => {
  const test = testWithDb;

  test(`is defined for single-char entries that have an hsk level`, async ({
    db,
  }) => {
    await db.dictionaryCollection.preload();
    const entries = db.dictionaryCollection.toArray;

    const singleCharWithHsk = entries.filter(
      (e: dbModule.DictionaryCollectionEntry) =>
        e.hanziCharacterCount === 1 && e.hsk != null,
    );
    expect(singleCharWithHsk.length).toBeGreaterThan(0);

    for (const entry of singleCharWithHsk) {
      expect(entry.hskFirstAppearance).toBeDefined();
    }
  });

  test(`is lower than hsk when character appears in an earlier-level word`, async ({
    db,
  }) => {
    await db.dictionaryCollection.preload();
    const entries = db.dictionaryCollection.toArray;

    // 立 is HSK5 as a standalone word, but appears in 成立 (HSK3), so
    // hskFirstAppearance should be lower than hsk.
    const liEntry = entries.find(
      (e: dbModule.DictionaryCollectionEntry) =>
        e.hanzi === `立` && e.hsk === `5`,
    );
    expect(liEntry).toBeDefined();
    expect(liEntry?.hskFirstAppearance).toBeDefined();
    expect(Number(liEntry?.hskFirstAppearance)).toBeLessThan(
      Number(liEntry?.hsk),
    );
  });

  test(`equals hsk for multi-character entries`, async ({ db }) => {
    await db.dictionaryCollection.preload();
    const entries = db.dictionaryCollection.toArray;

    const multiCharWithHsk = entries.filter(
      (e: dbModule.DictionaryCollectionEntry) =>
        e.hanziCharacterCount > 1 && e.hsk != null,
    );
    expect(multiCharWithHsk.length).toBeGreaterThan(0);

    for (const entry of multiCharWithHsk) {
      expect(entry.hskFirstAppearance).toBe(entry.hsk);
    }
  });

  test(`is undefined for multi-character entries without hsk`, async ({
    db,
  }) => {
    await db.dictionaryCollection.preload();
    const entries = db.dictionaryCollection.toArray;

    const noHskEntries = entries.filter(
      (e: dbModule.DictionaryCollectionEntry) =>
        e.hsk == null && e.hanziCharacterCount > 1,
    );

    for (const entry of noHskEntries) {
      expect(entry.hskFirstAppearance, entry.hanzi).toBeUndefined();
    }
  });
});

describe(`characterCollection hskFirstAppearance`, () => {
  const test = testWithDb;

  test(`matches standalone HSK level when no earlier word appears`, async ({
    db,
  }) => {
    await db.characterCollection.preload();
    const shu = db.characterCollection.get(`束`);

    expect(shu?.hskFirstAppearance).toBe(`3`);
  });

  test(`uses minimum HSK level across all words containing the character`, async ({
    db,
  }) => {
    await db.characterCollection.preload();
    // 立 is HSK 5 standalone, but appears in 成立 (HSK 3).
    const li = db.characterCollection.get(`立`);

    expect(li?.hskFirstAppearance).toBe(`3`);
  });

  test(`is populated for characters appearing in HSK words without standalone dictionary entries`, async ({
    db,
  }) => {
    await db.characterCollection.preload();
    const zhang = db.characterCollection.get(`丈`);
    const shu = db.characterCollection.get(`叔`);

    expect(zhang?.hskFirstAppearance).toBe(`4`);
    expect(shu?.hskFirstAppearance).toBe(`4`);
  });

  test(`is undefined for characters not appearing in any HSK word`, async ({
    db,
  }) => {
    await db.characterCollection.preload();
    const ding = db.characterCollection.get(`丁`);

    expect(ding).toBeDefined();
    expect(ding?.hskFirstAppearance).toBeUndefined();
  });
});

describe(`historyPageCollection suite`, () => {
  const test = testWithDb.extend<{
    collection: ReturnType<typeof dbModule.historyPageCollection>;
  }>({
    collection: [
      async ({ db }, use) => {
        const collection = dbModule.historyPageCollection(
          db.skillRatingCollection,
          db.hanziGlossMistakeCollection,
          db.hanziPinyinMistakeCollection,
        );
        await use(collection);
      },
      { scope: `test` },
    ],
  });

  test(`groups together sequential ratings for the same skill`, async ({
    collection,
    rizzle,
  }) => {
    await seedSkillReviews(rizzle, [
      `❌ he:刀:knife (legs)`,
      `💤 5s`,
      `🟢 he:刀:knife`,
      `💤 5s`,
      `❌ hp:刀:knife (bí)`,
      `💤 10s`,
      `🟡 he:丿:slash`,
      `💤 15s`,
      `🟢 he:刀:knife`, // Different group since it's not sequential
      `💤 6m`,
      `🟡 he:𠃌:radical`,
    ]);

    await collection.preload();

    const result = dbModule.historyPageData(collection.toArray);

    expect(prettyData(result)).toMatchInlineSnapshot(`
        "Session 00:06:35-00:06:35:
        he:𠃌:radical: 🟡 00:06:35
        ---
        Session 00:00:00-00:00:35:
        he:刀:knife: 🟢 00:00:35
        he:丿:slash: 🟡 00:00:20
        hp:刀:knife: ❌(bí) 00:00:10
        he:刀:knife: 🟢 00:00:05, ❌(legs) 00:00:00"
      `);
  });

  test(`uses mistakes at the same time and skill`, async ({
    collection,
    rizzle,
  }) => {
    await seedSkillReviews(rizzle, [
      `❌ he:刀:knife`,
      `❌hanziGloss 刀:knife foo`,
      `💤 5s`,
      `❌hanziGloss 我:i baz`,
      `💤 1m`,
      `❌ hpi:刀:knife`,
      `❌hanziPinyin 刀:knife pié`,
      `💤 5s`,
      `❌hanziPinyin 我:i bǎo`,
    ]);

    await collection.preload();

    const result = dbModule.historyPageData(collection.toArray);

    expect(prettyData(result)).toMatchInlineSnapshot(`
        "Session 00:00:00-00:01:05:
        hpi:刀:knife: ❌(pié) 00:01:05
        he:刀:knife: ❌(foo) 00:00:00"
      `);
  });

  test(`supports "hanzi" values in hanziOrHanziWord mistakes`, async ({
    collection,
    rizzle,
  }) => {
    await seedSkillReviews(rizzle, [
      // Different ordering of rows doesn't matter
      `❌ he:刀:knife`,
      `❌hanziGloss 刀 foo`,
      `💤 5s`,
      `❌hanziGloss 刀狗 baz`,
      `❌hanziGloss 我 baz`,
      `💤 1m`,
      `❌ he:刀:knife`,
      `❌hanziGloss 刀 foo`,
      `💤 5s`,
      `❌hanziGloss 刀狗 baz`,
      `❌hanziGloss 我 baz`,
      `💤 1m`,
      `❌ hpi:刀:knife`,
      `❌hanziPinyin 刀 pié`,
      `💤 5s`,
      `❌hanziPinyin 我 bǎo`,
      `❌hanziPinyin 刀狗 wǒ`,
      `💤 1m`,
      `❌ hpi:刀:knife`,
      `❌hanziPinyin 刀 pié`,
      `💤 5s`,
      `❌hanziPinyin 刀狗 wǒ`,
      `❌hanziPinyin 我 bǎo`,
      `💤 1m`,
      // Supports two-character words
      `❌ he:里边:inside`,
      `❌hanziGloss 里边 foo`,
      `💤 5s`,
      `❌hanziGloss 我 baz`,
      `❌hanziGloss 里边狗 baz`,
    ]);

    await collection.preload();

    const result = dbModule.historyPageData(collection.toArray);

    expect(prettyData(result)).toMatchInlineSnapshot(`
        "Session 00:00:00-00:04:20:
        he:里边:inside: ❌(foo) 00:04:20
        hpi:刀:knife: ❌(pié) 00:03:15, ❌(pié) 00:02:10
        he:刀:knife: ❌(foo) 00:01:05, ❌(foo) 00:00:00"
      `);
  });
});

describe(`skillReviewQueueHistoryCollection suite`, () => {
  const test = testWithDb.extend<{
    collection: ReturnType<typeof dbModule.skillReviewQueueHistoryCollection>;
  }>({
    collection: [
      async ({ db }, use) => {
        const collection = dbModule.skillReviewQueueHistoryCollection(
          db.skillRatingCollection,
          db.hanziPinyinMistakeCollection,
        );
        await use(collection);
      },
      { scope: `test` },
    ],
  });

  test(`projects rating events and typed-pinyin mistakes`, async ({
    collection,
    rizzle,
  }) => {
    await seedSkillReviews(rizzle, [`❌ hp:刀:knife (bí)`]);
    await collection.preload();

    expect(collection.toArray).toMatchObject([
      {
        skill: `hp:刀:knife`,
        pinyinMistake: `bí`,
      },
    ]);
  });
});

function prettyData(data: ReturnType<typeof dbModule.historyPageData>): string {
  return data
    .map(
      (session) =>
        `Session ${formatTimeOffset(session.startTime)}-${formatTimeOffset(session.endTime)}:\n${session.groups
          .map(
            (skillGroup) =>
              `${skillGroup.skill}: ${skillGroup.ratings
                .map(
                  (rating) =>
                    `${ratingToEmoji(rating.rating)}${rating.answer == null ? `` : `(${rating.answer})`} ${formatTimeOffset(rating.createdAt)}`,
                )
                .join(`, `)}`,
          )
          .join(`\n`)}`,
    )
    .join(`\n---\n`);
}
