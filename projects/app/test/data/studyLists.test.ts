import type { CustomStudyListId, HanziWord } from "#data/model.ts";
import {
  buildStudyListTree,
  defaultStudyListWordSortOrder,
  findStudyListNode,
  flattenStudyListTree,
  formatStudyListSummary,
  formatWordsSectionHeading,
  getNextSubtreeToggleEnabled,
  getRecursiveListWords,
  getSubtreeListIds,
  getSubtreeToggleState,
  getUniqueImportedListName,
  groupBookmarkedWordsByAddedDate,
  hasNestedStudyLists,
  hskListHanziWords,
  hskStudyListIds,
  parseStudyListId,
  parseStudyListWordSortOrder,
  studyListHanziWords,
  studyListTitle,
  summarizeActiveStudyLists,
} from "#data/studyLists.ts";
import { loadDictionary } from "#dictionary.ts";
import { describe, expect, test } from "vitest";

describe(`parseStudyListId()`, () => {
  test(`validates supported route IDs`, () => {
    expect(parseStudyListId(`study`)).toBe(`study`);
    for (const listId of hskStudyListIds) {
      expect(parseStudyListId(listId)).toBe(listId);
    }
    for (const invalid of [undefined, ``, `hsk-5`, `bookmarks`]) {
      expect(parseStudyListId(invalid)).toBeNull();
    }
  });
});

describe(`studyListTitle()`, () => {
  test(`returns the title for each supported list`, () => {
    for (const listId of hskStudyListIds) {
      expect(studyListTitle(listId)).toBe(`HSK ${listId.slice(4)}`);
    }
    expect(studyListTitle(`study`)).toBe(`Bookmarks`);
  });
});

describe(`studyListHanziWords()`, () => {
  test(`resolves HSK lists independently of personal selections`, async () => {
    const dictionary = await loadDictionary();
    for (const [index, listId] of hskStudyListIds.entries()) {
      expect(studyListHanziWords(dictionary, listId, [`你好:hello`])).toEqual(
        [
          dictionary.hsk1HanziWords,
          dictionary.hsk2HanziWords,
          dictionary.hsk3HanziWords,
          dictionary.hsk4HanziWords,
        ][index],
      );
    }
  });

  test(`deduplicates typed words without dictionary validation`, async () => {
    const dictionary = {
      ...(await loadDictionary()),
      lookupHanziWord: () => {
        throw new Error(`Study words should not require dictionary lookup`);
      },
    };
    expect(
      studyListHanziWords(dictionary, `study`, [
        `你好:hello`,
        `你好:hello`,
        `不存在:missing`,
      ]),
    ).toEqual([`你好:hello`, `不存在:missing`]);
    expect(studyListHanziWords(dictionary, `study`)).toEqual([]);
  });
});

describe(`groupBookmarkedWordsByAddedDate()`, () => {
  test(`groups local calendar days newest first across year boundaries`, () => {
    expect(
      groupBookmarkedWordsByAddedDate([
        { hanziWord: `你好:hello`, createdAt: new Date(2025, 11, 31, 23, 59) },
        { hanziWord: `好:good`, createdAt: new Date(2026, 0, 1, 0, 1) },
        { hanziWord: `好:like`, createdAt: new Date(2026, 0, 1, 12) },
      ]),
    ).toEqual([
      { date: new Date(2026, 0, 1), hanziWords: [`好:like`, `好:good`] },
      { date: new Date(2025, 11, 31), hanziWords: [`你好:hello`] },
    ]);
  });

  test(`uses the newest date once per meaning and limits before grouping`, () => {
    expect(
      groupBookmarkedWordsByAddedDate(
        [
          { hanziWord: `你好:hello`, createdAt: new Date(2026, 8, 30) },
          { hanziWord: `好:good`, createdAt: new Date(2026, 9, 1, 10) },
          { hanziWord: `你好:hello`, createdAt: new Date(2026, 9, 2, 10) },
          { hanziWord: `好:like`, createdAt: new Date(2026, 9, 1, 12) },
        ],
        2,
      ),
    ).toEqual([
      { date: new Date(2026, 9, 2), hanziWords: [`你好:hello`] },
      { date: new Date(2026, 9, 1), hanziWords: [`好:like`] },
    ]);
  });

  test(`handles empty lists and zero preview limits`, () => {
    expect(groupBookmarkedWordsByAddedDate([])).toEqual([]);
    expect(
      groupBookmarkedWordsByAddedDate(
        [{ hanziWord: `你好:hello`, createdAt: new Date(2026, 9, 3) }],
        0,
      ),
    ).toEqual([]);
  });

  test(`groups oldest first when direction is asc while deduplicating to newest timestamp`, () => {
    expect(
      groupBookmarkedWordsByAddedDate(
        [
          { hanziWord: `好:like`, createdAt: new Date(2026, 0, 2, 12) },
          {
            hanziWord: `你好:hello`,
            createdAt: new Date(2025, 11, 31, 23, 59),
          },
          { hanziWord: `好:good`, createdAt: new Date(2026, 0, 2, 8) },
          { hanziWord: `你好:hello`, createdAt: new Date(2026, 0, 1, 9) },
        ],
        undefined,
        `asc`,
      ),
    ).toEqual([
      { date: new Date(2026, 0, 1), hanziWords: [`你好:hello`] },
      { date: new Date(2026, 0, 2), hanziWords: [`好:good`, `好:like`] },
    ]);
  });
});

describe(`study list word sort orders`, () => {
  test(`parses supported sort orders and rejects invalid values`, () => {
    expect(parseStudyListWordSortOrder(`added-asc`)).toBe(`added-asc`);
    expect(parseStudyListWordSortOrder(`added-desc`)).toBe(`added-desc`);
    expect(parseStudyListWordSortOrder(`proficiency-desc`)).toBe(
      `proficiency-desc`,
    );
    expect(parseStudyListWordSortOrder(`proficiency-asc`)).toBe(
      `proficiency-asc`,
    );
    expect(parseStudyListWordSortOrder(`invalid`)).toBeNull();
    expect(parseStudyListWordSortOrder(null)).toBeNull();
    expect(parseStudyListWordSortOrder(undefined)).toBeNull();
  });

  test(`defaults custom lists to oldest-first and bookmarks to newest-first`, () => {
    expect(defaultStudyListWordSortOrder(`custom`)).toBe(`added-asc`);
    expect(defaultStudyListWordSortOrder(`bookmarks`)).toBe(`added-desc`);
  });
});

describe(`custom study list tree helpers`, () => {
  const id = (value: string) => value as CustomStudyListId;
  const word = (value: string) => value as HanziWord;

  test(`builds tree with natural numeric sort, counts, orphan promotion, and cycle safety`, () => {
    const lists = [
      {
        listId: id(`ch10`),
        name: `Chapter 10`,
        parentId: id(`textbook`),
        createdAt: new Date(2026, 0, 3),
      },
      {
        listId: id(`ch2`),
        name: `Chapter 2`,
        parentId: id(`textbook`),
        createdAt: new Date(2026, 0, 2),
      },
      {
        listId: id(`textbook`),
        name: `Textbook`,
        parentId: null,
        createdAt: new Date(2026, 0, 1),
      },
      {
        listId: id(`orphan`),
        name: `Orphan`,
        parentId: id(`missing`),
        createdAt: new Date(2026, 0, 4),
      },
      {
        listId: id(`cycleA`),
        name: `Cycle A`,
        parentId: id(`cycleB`),
        createdAt: new Date(2026, 0, 5),
      },
      {
        listId: id(`cycleB`),
        name: `Cycle B`,
        parentId: id(`cycleA`),
        createdAt: new Date(2026, 0, 6),
      },
    ];
    const memberships = [
      { listId: id(`ch2`), hanziWord: word(`好:good`) },
      { listId: id(`ch10`), hanziWord: word(`好:good`) },
      { listId: id(`ch10`), hanziWord: word(`人:person`) },
      { listId: id(`textbook`), hanziWord: word(`大:big`) },
    ];

    const tree = buildStudyListTree(lists, memberships);
    const flat = flattenStudyListTree(tree);
    expect(flat.map((n) => `${`  `.repeat(n.depth)}${n.list.name}`)).toEqual([
      `Cycle A`,
      `  Cycle B`,
      `Orphan`,
      `Textbook`,
      `  Chapter 2`,
      `  Chapter 10`,
    ]);

    const textbookNode = findStudyListNode(tree, id(`textbook`));
    expect(textbookNode?.directWordCount).toBe(1);
    expect(textbookNode?.recursiveWordCount).toBe(3);

    const ch10Node = findStudyListNode(tree, id(`ch10`));
    expect(ch10Node?.path).toBe(`Textbook / Chapter 10`);
    expect(ch10Node?.ancestors.map((a) => a.listId)).toEqual([id(`textbook`)]);
  });

  test(`computes subtree IDs and deduplicates recursive words keeping newest date`, () => {
    const lists = [
      {
        listId: id(`root`),
        name: `Root`,
        parentId: null,
        createdAt: new Date(2026, 0, 1),
      },
      {
        listId: id(`child`),
        name: `Child`,
        parentId: id(`root`),
        createdAt: new Date(2026, 0, 2),
      },
      {
        listId: id(`grandchild`),
        name: `Grandchild`,
        parentId: id(`child`),
        createdAt: new Date(2026, 0, 3),
      },
    ];
    expect(getSubtreeListIds(id(`root`), lists)).toEqual([
      id(`root`),
      id(`child`),
      id(`grandchild`),
    ]);

    const d1 = new Date(2026, 0, 1);
    const d2 = new Date(2026, 0, 5);
    const recursive = getRecursiveListWords(id(`root`), lists, [
      { listId: id(`root`), hanziWord: word(`好:good`), createdAt: d1 },
      { listId: id(`grandchild`), hanziWord: word(`好:good`), createdAt: d2 },
      { listId: id(`child`), hanziWord: word(`人:person`), createdAt: d1 },
    ]);
    expect(recursive).toEqual([
      { hanziWord: word(`好:good`), createdAt: d2 },
      { hanziWord: word(`人:person`), createdAt: d1 },
    ]);
  });

  test(`computes tri-state subtree toggles and active source summaries`, () => {
    const lists = [
      {
        listId: id(`book`),
        name: `Textbook`,
        parentId: null,
        createdAt: new Date(2026, 0, 1),
      },
      {
        listId: id(`ch1`),
        name: `Chapter 1`,
        parentId: id(`book`),
        createdAt: new Date(2026, 0, 2),
      },
      {
        listId: id(`ch2`),
        name: `Chapter 2`,
        parentId: id(`book`),
        createdAt: new Date(2026, 0, 3),
      },
    ];
    const tree = buildStudyListTree(lists, []);

    const allEnabled = new Map<CustomStudyListId, boolean>([
      [id(`book`), true],
      [id(`ch1`), true],
      [id(`ch2`), true],
    ]);
    expect(getSubtreeToggleState(id(`book`), lists, allEnabled)).toEqual({
      state: `all`,
      enabledCount: 3,
      totalCount: 3,
    });
    expect(getNextSubtreeToggleEnabled(`all`)).toBe(false);

    const partial = new Map<CustomStudyListId, boolean>([
      [id(`book`), false],
      [id(`ch1`), true],
      [id(`ch2`), false],
    ]);
    expect(getSubtreeToggleState(id(`book`), lists, partial)).toEqual({
      state: `some`,
      enabledCount: 1,
      totalCount: 3,
    });
    expect(getNextSubtreeToggleEnabled(`some`)).toBe(true);

    expect(
      summarizeActiveStudyLists({
        bookmarksEnabled: true,
        tree,
        lists,
        enabledByListId: allEnabled,
      }),
    ).toBe(`All`);

    expect(
      summarizeActiveStudyLists({
        bookmarksEnabled: false,
        tree,
        lists,
        enabledByListId: new Map([
          [id(`book`), false],
          [id(`ch1`), false],
          [id(`ch2`), false],
        ]),
      }),
    ).toBe(`None`);

    expect(
      summarizeActiveStudyLists({
        bookmarksEnabled: true,
        tree,
        lists,
        enabledByListId: new Map([
          [id(`book`), false],
          [id(`ch1`), false],
          [id(`ch2`), false],
        ]),
      }),
    ).toBe(`Bookmarks`);

    expect(
      summarizeActiveStudyLists({
        bookmarksEnabled: false,
        tree,
        lists,
        enabledByListId: partial,
      }),
    ).toBe(`Chapter 1`);

    expect(
      summarizeActiveStudyLists({
        bookmarksEnabled: false,
        tree,
        lists,
        enabledByListId: allEnabled,
      }),
    ).toBe(`Textbook`);

    expect(
      summarizeActiveStudyLists({
        bookmarksEnabled: true,
        tree,
        lists,
        enabledByListId: partial,
      }),
    ).toBe(`2 lists`);
  });

  test(`detects nested study lists and computes unique imported names`, async () => {
    expect(
      hasNestedStudyLists([
        { listId: id(`a`), parentId: null },
        { listId: id(`b`), parentId: id(`missing`) },
      ]),
    ).toBe(false);
    expect(
      hasNestedStudyLists([
        { listId: id(`a`), parentId: null },
        { listId: id(`b`), parentId: id(`a`) },
      ]),
    ).toBe(true);

    expect(getUniqueImportedListName(`HSK 1`, [])).toBe(`HSK 1`);
    expect(getUniqueImportedListName(`HSK 1`, [{ name: `hsk 1` }])).toBe(
      `HSK 1 (2)`,
    );
    expect(
      getUniqueImportedListName(`HSK 1`, [
        { name: `HSK 1` },
        { name: `HSK 1 (2)` },
      ]),
    ).toBe(`HSK 1 (3)`);

    const dictionary = await loadDictionary();
    expect(hskListHanziWords(dictionary, `1`)).toEqual(
      dictionary.hsk1HanziWords,
    );
  });
});

describe(`study list formatting helpers`, () => {
  test(`formats study list summary`, () => {
    expect(formatStudyListSummary(0, 0)).toBe(`0 words`);
    expect(formatStudyListSummary(0, 1)).toBe(`1 word`);
    expect(formatStudyListSummary(0, 7)).toBe(`7 words`);
    expect(formatStudyListSummary(1, 1)).toBe(`1 sublist · 1 word`);
    expect(formatStudyListSummary(2, 15)).toBe(`2 sublists · 15 words`);
  });

  test(`formats words section heading without duplicating leaf count`, () => {
    expect(formatWordsSectionHeading(0, 7, 7)).toBe(`Words`);
    expect(formatWordsSectionHeading(1, 7, 7)).toBe(`Words`);
    expect(formatWordsSectionHeading(2, 3, 10)).toBe(`Words (3)`);
    expect(formatWordsSectionHeading(2, 0, 5)).toBe(`Words (0)`);
  });
});
