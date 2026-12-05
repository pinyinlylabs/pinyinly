import {
  readDictionaryJson,
  unparseDictionaryJson,
  upsertHanziWordMeaning,
  writeDictionaryJson,
} from "#bin/util/dictionary.ts";
import {
  dataDir,
  dictionaryFilePath,
  projectRoot,
  wikiDir,
} from "#bin/util/paths.ts";
import {
  characterStrokeCount,
  idsApplyTransforms,
  idsNodeToString,
  isHanziCharacter,
  makeVerticalMergeCharacterIdsTransform,
  parseIds,
  parseIdsLeafs,
  walkIdsNodeLeafs,
} from "#data/hanzi.js";
import { splitHanziText } from "#data/hanzi.ts";
import type {
  CharacterCurriculumMeaning,
  CharacterJson,
  CharactersJsonKey,
  CharactersJsonValue,
  HanziCharacter,
  HanziText,
  IdsNode,
  WordCurriculumMeaning,
  WordJson,
} from "#data/model.js";
import {
  characterJsonPuaSourceRegex,
  characterJsonSchema,
  IdsOperator,
  isPuaCharacter,
  wordJsonSchema,
} from "#data/model.js";
import type {
  Dictionary,
  DictionaryJson,
  DictionaryJsonMutable,
  HanziIds,
  HanziWord,
  HanziWordMeaning,
  PinyinText,
  PinyinUnit,
  StrokeSpecString,
} from "#data/model.ts";
import {
  hanziWordMeaningSchema,
  parsePartOfSpeech,
  PartOfSpeech,
} from "#data/model.ts";
import {
  matchAllPinyinUnits,
  pinyinNumericToDiacritic,
  pinyinUnitCount,
} from "#data/pinyin.js";
import { rPartOfSpeech } from "#data/rizzleSchema.js";
import {
  buildHanziWord,
  getIsComponentFormHanzi,
  getIsStructuralHanzi,
  hanziFromHanziWord,
  loadDictionary,
} from "#dictionary.js";
import {
  buildDictionary,
  deepDecomposeHanzi,
  deepDecomposeHanziWithStrokeSpecs,
  hanziFromHanziOrHanziWord,
  loadBuiltinCharacterDecompositionEntries,
  loadCharactersJson,
  loadHanziWordMigrations,
  loadKangXiRadicalsStrokes,
  loadPinyinSoundNameSuggestions,
  loadPinyinSoundThemeDetails,
  loadPinyinWords,
  meaningKeyFromHanziWord,
  oneUnitPinyinListOrNull,
  oneUnitPinyinOrNull,
  shallowDecomposeHanziCharacter,
  shallowDecomposeHanziWord,
} from "#dictionary.ts";
import type { CedictDictionary } from "#test/data/cedict.ts";
import { loadCedictDictionary } from "#test/data/cedict.ts";
import { loadCncharStrokeOrderJian } from "#test/data/cncharOrder.ts";
import { buildCharactersToCheck } from "#test/data/helpers.ts";
import { getFonts } from "#test/helpers.ts";
import {
  detectLeafStrokeVariance,
  mergeDecompositionStrokeVariance,
} from "#util/decompositionVariance.ts";
import { isCi } from "#util/env.js";
import {
  extractReferenceStrokeSegment,
  gradeCharacterShape,
} from "#util/shapeContextGrader.js";
import type { StrokeSpecAtom } from "#util/strokeSpec.js";
import {
  flattenStrokeSpecRanges,
  isStrokeSpecSubset,
  normalizeStrokeSpec,
  parseStrokeSpec,
} from "#util/strokeSpec.js";
import { buildStrokeSpecSegmentPaths } from "#util/strokeSpecSvgProcessor.js";
import {
  formatHanziStrokeTypes,
  hanziStrokeTypeDetails,
  parseHanziStrokeTypes,
  parseMedianPolyline,
  resolveAndVerifyCharacterStrokeTypes,
  verifyStrokeTypeAgainstMedian,
} from "#util/strokeType.ts";
import {
  arrayFilterUnique,
  mapSetAdd,
  memoize1,
  mergeSortComparators,
  sortComparatorNumber,
  sortComparatorString,
} from "@pinyinly/lib/collections";
import {
  existsSync,
  glob,
  mkdir,
  readdir,
  readFileSync,
  rm,
} from "@pinyinly/lib/fs";
import {
  invariant,
  nonNullable,
  uniqueInvariant,
} from "@pinyinly/lib/invariant";
import { jsonCodec } from "@pinyinly/lib/zod";
import isEqual from "lodash/isEqual";
import path from "node:path";
import SVGPathCommander from "svg-path-commander";
import { describe, expect, test } from "vitest";
import {
  buildCedictSenseId,
  extractDictionaryPinyinFromCedictEntry,
  extractDictionaryPinyinFromCedictSense,
  findCedictSenseById,
  loadCedictV2Ids,
} from "./data/cedict.ts";
import { loadCompleteHskVocabulary } from "./data/completeHskVocabulary.ts";
import { loadHsk2026 } from "./data/hsk.ts";
import { buildHanziWordsToCheck, 拼音, 汉, 汉字 } from "./data/helpers.ts";
import { buildCharacterCoreMeaningsSpecPrompt } from "#util/prompts/characterCoreMeanings.js";
import { buildWordCurriculumMeaningsPrompt } from "#util/prompts/wordCurriculumMeanings.ts";
import { requestOpenAiResponseJson } from "#server/lib/ai.js";
import ms from "ms";
import {
  buildCharacterCoreMeaningsUsages,
  buildWordCurriculumMeaningsInput,
} from "./util/prompts/helpers.ts";

test(`radical groups have the right number of elements`, async () => {
  // Data integrity test to ensure that the number of characters in each group
  // matches the expected range.
  const radicalsByStrokes = await loadKangXiRadicalsStrokes();
  for (const [, group] of radicalsByStrokes.entries()) {
    expect(
      group.characters.length === group.range[1] - group.range[0] + 1,
    ).toBe(true);
  }
});

test(`json data can be loaded and passes the schema validation`, async () => {
  await loadCharactersJson();
  await loadPinyinSoundNameSuggestions();
  await loadPinyinSoundThemeDetails();
  await loadPinyinWords();
  await loadDictionary();
});

test(`hanzi word meaning schema accepts optional freq`, () => {
  const parsed = hanziWordMeaningSchema.parse({
    gloss: [`long`],
    pinyin: [`cháng`],
    freq: 0.8,
  });

  expect(parsed.freq).toBe(0.8);
});

test(`hanzi word meaning schema allows missing freq`, () => {
  const parsed = hanziWordMeaningSchema.parse({
    gloss: [`long`],
    pinyin: [`cháng`],
  });

  expect(parsed.freq).toBeUndefined();
});

test(`hanzi word meaning schema accepts optional cedict reference`, () => {
  const parsed = hanziWordMeaningSchema.parse({
    gloss: [`one`],
    pinyin: [`yī`],
    cedict: `一 一 [[yi1]] KmCz3`,
  });

  expect(parsed.cedict).toBe(`一 一 [[yi1]] KmCz3`);
});

test(`hanzi word meaning schema accepts cedict reference when gloss contains a pipe`, () => {
  const parsed = hanziWordMeaningSchema.parse({
    gloss: [`variant`],
    pinyin: [`xuán`],
    cedict: `㻽 㻽 [[xuan2]] yz3yp`,
  });

  expect(parsed.cedict).toBe(`㻽 㻽 [[xuan2]] yz3yp`);
});

test(`dictionary CE-DICT references resolve to existing CE-DICT senses`, async () => {
  const dict = await readDictionaryJson();
  const migratedHanziWords: string[] = [];

  for (const [hanziWord, meaning] of dict.entries()) {
    if (meaning.cedict == null) {
      continue;
    }

    const resolvedSense = await findCedictSenseById(meaning.cedict);
    expect
      .soft(
        resolvedSense,
        `hanziWord: ${hanziWord}, senseId: ${meaning.cedict}`,
      )
      .not.toBeNull();

    if (resolvedSense == null) {
      continue;
    }

    const canonicalSenseId = buildCedictSenseId(
      resolvedSense.traditional,
      resolvedSense.simplified,
      resolvedSense.pinyin,
      resolvedSense.id,
    );

    if (meaning.cedict !== canonicalSenseId) {
      meaning.cedict = canonicalSenseId;
      migratedHanziWords.push(hanziWord);
    }
  }

  if (migratedHanziWords.length > 0) {
    await expect(unparseDictionaryJson(dict)).toMatchJsonFileSnapshot(
      dictionaryFilePath,
    );
  }
});

test(`hanzi word meaning schema enforces normalized freq bounds`, () => {
  expect(() =>
    hanziWordMeaningSchema.parse({
      gloss: [`long`],
      pinyin: [`cháng`],
      freq: -0.1,
    }),
  ).toThrow();

  expect(() =>
    hanziWordMeaningSchema.parse({
      gloss: [`long`],
      pinyin: [`cháng`],
      freq: 1.1,
    }),
  ).toThrow();
});

test(`hanzi word meaning-keys are not too similar`, async () => {
  const dict = await loadDictionary();

  const hanziToMeaningKey = new Map<string, string[]>();

  // Group by hanzi, and keep a sorted array of meaning-keys.
  for (const hanziWord of dict.allHanziWords) {
    const hanzi = hanziFromHanziWord(hanziWord);
    const meaningKey = meaningKeyFromHanziWord(hanziWord);

    const meaningKeys = hanziToMeaningKey.get(hanzi) ?? [];
    meaningKeys.push(meaningKey);
    meaningKeys.sort(
      mergeSortComparators(
        sortComparatorNumber((x) => x.length),
        sortComparatorString(),
      ),
    );
    hanziToMeaningKey.set(hanzi, meaningKeys);
  }

  const violations: string[] = [];

  // no meaning-key is just a prefix of a sibling meaning-key
  for (const [hanzi, meaningKeys] of hanziToMeaningKey) {
    for (let i = 0; i < meaningKeys.length - 1; i++) {
      for (let j = i + 1; j < meaningKeys.length; j++) {
        const a = meaningKeys[i];
        const b = meaningKeys[j];
        invariant(a != null && b != null);

        if (b.startsWith(a)) {
          violations.push(`${hanzi}:${a} + ${hanzi}:${b}`);
        }
      }
    }
  }

  expect(violations, `meanings that are too similar`).toMatchInlineSnapshot(`
    [
      "松:loose + 松:loosen",
      "治疗:treat + 治疗:treatment",
    ]
  `);
});

test(`hanzi word meaning-key lint`, async () => {
  const dict = await loadDictionary();

  const isViolating = (x: string) =>
    // no "measure word" or "radical"
    /measure ?word| radical/iu.exec(x) != null ||
    // only nanoid characters
    !/^[a-zA-Z0-9]+$/u.test(x);

  const violations = new Set(
    dict.allHanziWords.filter((hanziWord) =>
      isViolating(meaningKeyFromHanziWord(hanziWord)),
    ),
  );

  expect(violations).toEqual(new Set());
});

test(`hanzi word meaning pinyin lint`, async () => {
  const dict = await loadDictionary();
  const multiplePinyin = [];

  for (const [hanziWord, meaning] of dict.allEntries) {
    if (meaning.pinyin != null && meaning.pinyin.length > 1) {
      multiplePinyin.push(hanziWord);
    }
  }

  expect(multiplePinyin, `hanzi words with multiple pinyin`)
    .toMatchInlineSnapshot(`
      [
        "一:one",
        "外面:outside",
        "夭:dieYoung",
        "花:flower",
        "谁:who",
      ]
    `);
});

test.skip(`testing prompt`, async () => {
  const completeHskVocabulary = await loadCompleteHskVocabulary();

  const result = [];
  for (const vendorItem of completeHskVocabulary) {
    if (vendorItem.simplified.includes(`行`)) {
      for (const form of vendorItem.forms) {
        result.push({
          hanzi: vendorItem.simplified,
          pinyin: form.transcriptions.pinyin,
        });
      }
    }
  }

  expect(
    JSON.stringify(result.filter(arrayFilterUnique())),
  ).toMatchInlineSnapshot(
    `"[{"hanzi":"并行","pinyin":"bìng xíng"},{"hanzi":"不行","pinyin":"bù xíng"},{"hanzi":"步行","pinyin":"bù xíng"},{"hanzi":"出行","pinyin":"chū xíng"},{"hanzi":"发行","pinyin":"fā xíng"},{"hanzi":"飞行","pinyin":"fēi xíng"},{"hanzi":"飞行员","pinyin":"fēi xíng yuán"},{"hanzi":"航行","pinyin":"háng xíng"},{"hanzi":"进行","pinyin":"jìn xíng"},{"hanzi":"举行","pinyin":"jǔ xíng"},{"hanzi":"可行","pinyin":"kě xíng"},{"hanzi":"流行","pinyin":"liú xíng"},{"hanzi":"旅行","pinyin":"lǚ xíng"},{"hanzi":"旅行社","pinyin":"lǚ xíng shè"},{"hanzi":"履行","pinyin":"lǚ xíng"},{"hanzi":"内行","pinyin":"nèi háng"},{"hanzi":"排行榜","pinyin":"pái háng bǎng"},{"hanzi":"品行","pinyin":"pǐn xíng"},{"hanzi":"平行","pinyin":"píng xíng"},{"hanzi":"强行","pinyin":"qiáng xíng"},{"hanzi":"绕行","pinyin":"rào xíng"},{"hanzi":"人行道","pinyin":"rén xíng dào"},{"hanzi":"盛行","pinyin":"shèng xíng"},{"hanzi":"施行","pinyin":"shī xíng"},{"hanzi":"实行","pinyin":"shí xíng"},{"hanzi":"试行","pinyin":"shì xíng"},{"hanzi":"送行","pinyin":"sòng xíng"},{"hanzi":"通行","pinyin":"tōng xíng"},{"hanzi":"通行证","pinyin":"tōng xíng zhèng"},{"hanzi":"同行","pinyin":"tóng háng"},{"hanzi":"同行","pinyin":"tóng xíng"},{"hanzi":"推行","pinyin":"tuī xíng"},{"hanzi":"外行","pinyin":"wài háng"},{"hanzi":"现行","pinyin":"xiàn xíng"},{"hanzi":"行","pinyin":"háng"},{"hanzi":"行","pinyin":"xíng"},{"hanzi":"行程","pinyin":"xíng chéng"},{"hanzi":"行动","pinyin":"xíng dòng"},{"hanzi":"行家","pinyin":"háng jiā"},{"hanzi":"行李","pinyin":"xíng li"},{"hanzi":"行李箱","pinyin":"xíng li xiāng"},{"hanzi":"行列","pinyin":"háng liè"},{"hanzi":"行情","pinyin":"háng qíng"},{"hanzi":"行人","pinyin":"xíng rén"},{"hanzi":"行使","pinyin":"xíng shǐ"},{"hanzi":"行驶","pinyin":"xíng shǐ"},{"hanzi":"行为","pinyin":"xíng wéi"},{"hanzi":"行业","pinyin":"háng yè"},{"hanzi":"行政","pinyin":"xíng zhèng"},{"hanzi":"行走","pinyin":"xíng zǒu"},{"hanzi":"言行","pinyin":"yán xíng"},{"hanzi":"一行","pinyin":"yī xíng"},{"hanzi":"一言一行","pinyin":"yī yán yī xíng"},{"hanzi":"衣食住行","pinyin":"yī shí zhù xíng"},{"hanzi":"银行","pinyin":"yín háng"},{"hanzi":"银行卡","pinyin":"yín háng kǎ"},{"hanzi":"游行","pinyin":"yóu xíng"},{"hanzi":"运行","pinyin":"yùn xíng"},{"hanzi":"执行","pinyin":"zhí xíng"},{"hanzi":"自行","pinyin":"zì xíng"},{"hanzi":"自行车","pinyin":"zì xíng chē"}]"`,
  );
});

test.skip(`hanzi words to check entries can be fully decomposed`, async () => {
  const dict = await loadDictionary();
  const hanziWords = await buildHanziWordsToCheck();

  for (const hanziWord of hanziWords) {
    expect
      .soft(
        () =>
          shallowDecomposeHanziWord(hanziWord, dict, { throwIfPartial: true }),
        `decomposing ${hanziWord}`,
      )
      .not.toThrow();
  }
});

test(`hanzi word meaning gloss lint`, async () => {
  const dict = await loadDictionary();

  for (const [hanziWord, meaning] of dict.allEntries) {
    // Rules for all glosses
    for (const gloss of meaning.gloss) {
      const label = `${hanziWord} gloss "${gloss}"`;

      // Symbols
      expect.soft(gloss, `${label} commas`).not.toMatch(/,/u);
      expect.soft(gloss, `${label} semicolons`).not.toMatch(/;/u);
      // TODO: re-enable these later
      // expect.soft(gloss, `${label} parenthesis`).not.toMatch(/\(/);

      // No banned words
      expect
        .soft(gloss, `${label} banned words`)
        .not.toMatch(/measure ?word|radical|particle/iu);
    }

    // Rules for the primary gloss
    {
      const gloss = nonNullable(meaning.gloss[0]);
      const label = `${hanziWord} gloss "${gloss}"`;

      const maxWords = 5;
      expect
        .soft(gloss.match(/[^\s]+/gu)?.length ?? 0, `${label} word count`)
        .toBeLessThanOrEqual(maxWords);
    }

    // Glosses are unique
    expect
      .soft(() => {
        uniqueInvariant(meaning.gloss);
      }, hanziWord)
      .not.toThrow();
  }
});

test(`hanzi meaning canonicalForm`, async () => {
  const charactersJson = await loadCharactersJson();
  const dictionary = await loadDictionary();

  for (const [hanzi, data] of charactersJson) {
    if (data.canonicalForm != null) {
      // A character with a `canonicalForm` shouldn't exist in the dictionary.
      expect
        .soft(
          dictionary.lookupHanzi(hanzi),
          `${hanzi} is not the canonical form and shouldn't have a dictionary entry`,
        )
        .toEqual([]);

      // The character pointed to by `canonicalForm` *SHOULD* be in the dictionary.
      expect
        .soft(
          dictionary.lookupHanzi(data.canonicalForm),
          `${hanzi} canonical form should exist`,
        )
        .not.toEqual([]);
    }
  }
});

test(`hanzi word meaning pinyin lint`, async () => {
  const dict = await loadDictionary();

  // `pinyin` key should be omitted rather than an empty
  for (const [hanziWord, { pinyin }] of dict.allEntries) {
    expect
      .soft(
        pinyin?.length,
        `${hanziWord} pinyin key should be omitted rather than an empty array;`,
      )
      .not.toBe(0);
  }

  // Multiple pinyin entries should have the same number of units
  for (const [hanziWord, { pinyin }] of dict.allEntries) {
    const unitCounts = pinyin?.map((p) => pinyinUnitCount(p)) ?? [];
    expect.soft(new Set(unitCounts).size, hanziWord).not.toBeGreaterThan(1);
  }
});

test(
  `dictionary pinyin matches CE-DICT pinyin usage`,
  { retry: isCi ? 0 : 1 },
  async () => {
    const dict = await readDictionaryJson();

    const mismatches: string[] = [];

    for (const [hanziWord, meaning] of dict.entries()) {
      if (meaning.cedict == null) {
        continue;
      }

      const expectedPinyin = await extractDictionaryPinyinFromCedictSense(
        meaning.cedict,
      );
      if (expectedPinyin == null) {
        // assertion thrown in another test, so just skip this case here to avoid noise
        continue;
      }

      const pinyinMatches = isEqual(meaning.pinyin, expectedPinyin);

      if (!pinyinMatches) {
        mismatches.push(hanziWord);
        meaning.pinyin = expectedPinyin;
      }
    }

    if (mismatches.length > 0 && !isCi) {
      await writeDictionaryJson(dict);
    }

    expect(mismatches).toEqual([]);
  },
);

test(`hanzi words are unique on (primary gloss, primary pinyin)`, async () => {
  const dict = await loadDictionary();
  const isComponentFormHanzi = await getIsComponentFormHanzi();

  const byGlossAndPinyin = new Map<string, Set<HanziWord>>();
  for (const [hanziWord, { gloss, pinyin }] of dict.allEntries) {
    const primaryGloss = nonNullable(gloss[0]);
    const meaningKey = meaningKeyFromHanziWord(hanziWord);
    // special case allow "radical" to have overlaps
    if (meaningKey === `radical`) {
      // TODO: delete this, instead delete the item from the dictionary.
      continue;
    }
    // allow component-form of hanzi to have overlaps
    const hanzi = hanziFromHanziWord(hanziWord);
    if (isHanziCharacter(hanzi) && isComponentFormHanzi(hanzi)) {
      // TODO: delete this, instead delete the item from the dictionary.
      continue;
    }
    const primaryPinyin = pinyin?.[0];
    const key = `${primaryGloss}:${primaryPinyin ?? `<nullish>`}`;
    mapSetAdd(byGlossAndPinyin, key, hanziWord);
  }

  // Make sure that there is only one hanzi word for each meaning key and
  // pinyin, but do it in a way to give a helpful error message.
  const duplicates = [...byGlossAndPinyin.values()].filter((x) => x.size > 1);

  // Check that there are no duplicates (except for the exceptions).
  expect(duplicates).toMatchInlineSnapshot(`
    [
      Set {
        "㐅:five",
        "五:five",
      },
      Set {
        "他们:they",
        "她们:they",
        "它们:they",
      },
      Set {
        "冫:ice",
        "冰:ice",
      },
      Set {
        "底:bottom",
        "氐:bottom",
      },
      Set {
        "斗:fight",
        "鬥:struggle",
      },
    ]
  `);
});

test(`hanzi words are unique on (hanzi, part-of-speech, pinyin)`, async () => {
  const dict = await loadDictionary();

  const byHanziAndPinyin = new Map<string, Set<string>>();
  for (const [hanziWord, { pos, pinyin }] of dict.allEntries) {
    const hanzi = hanziFromHanziWord(hanziWord);
    const key = `${hanzi}:${pos}:${pinyin}`;
    const set = byHanziAndPinyin.get(key) ?? new Set();
    set.add(hanziWord);
    byHanziAndPinyin.set(key, set);
  }

  // Make sure that there is only one hanzi word for each hanzi and
  // pinyin, but do it in a way to give a helpful error message.
  const duplicates = [...byHanziAndPinyin.values()].filter((x) => x.size > 1);

  // Check that there are no duplicates (except for the exceptions).
  expect(duplicates).toMatchInlineSnapshot(`
    [
      Set {
        "乚:hidden",
        "乚:second",
      },
      Set {
        "从来:always",
        "从来:never",
      },
      Set {
        "块:currency",
        "块:pieces",
      },
      Set {
        "天:day",
        "天:sky",
      },
      Set {
        "家:family",
        "家:home",
      },
      Set {
        "局:game",
        "局:office",
      },
      Set {
        "折:discount",
        "折:fold",
      },
      Set {
        "提:carry",
        "提:mention",
      },
      Set {
        "究竟:exactly",
        "究竟:ultimately",
      },
      Set {
        "米:meter",
        "米:rice",
      },
      Set {
        "菜:dish",
        "菜:vegetable",
      },
      Set {
        "表:surface",
        "表:watch",
      },
      Set {
        "要:must",
        "要:want",
      },
      Set {
        "面:face",
        "面:surface",
      },
      Set {
        "高潮:climax",
        "高潮:tide",
      },
    ]
  `);
});

test(`all word lists only reference valid hanzi words`, async () => {
  const dict = await loadDictionary();

  const wordList = [
    ...dict.hsk1HanziWords,
    ...dict.hsk2HanziWords,
    ...dict.hsk3HanziWords,
    ...dict.hsk4HanziWords,
    ...dict.hsk5HanziWords,
    ...dict.hsk6HanziWords,
    ...dict.hsk7To9HanziWords,
  ];

  for (const hanziWord of wordList) {
    if (dict.lookupHanziWord(hanziWord) === null) {
      throw new Error(
        `missing hanzi word lookup for ${hanziWord} in word list`,
      );
    }
  }
});

test(`hanzi uses consistent unicode characters`, async () => {
  const debugNonCjkUnifiedIdeograph = await loadDebugNonCjkUnifiedIdeograph();
  const dict = await loadDictionary();
  const charactersJson = await loadCharactersJson();

  const violations = dict.allHanziWords
    .map((x) => hanziFromHanziWord(x))
    .flatMap((x) => splitHanziText(x))
    .filter((x) => charactersJson.get(x)?.isStructural !== true)
    .filter((x) => isNotCjkUnifiedIdeograph(x))
    .map((x) => debugNonCjkUnifiedIdeograph(x));

  expect(violations, `found non-CJK unified ideographs`).toMatchInlineSnapshot(
    `[]`,
  );
});

describe(`loadHanziWordMigrations suite`, async () => {
  test(`no "from" keys are in the dictionary`, async () => {
    const hanziWordRenames = await loadHanziWordMigrations();
    const dictionary = await loadDictionary();
    for (const [oldHanziWord] of hanziWordRenames) {
      expect
        .soft(
          dictionary.lookupHanziWord(oldHanziWord),
          `${oldHanziWord} should not be in the dictionary`,
        )
        .toBeNull();
    }
  });

  test(`all "to" keys are in the dictionary`, async () => {
    const hanziWordRenames = await loadHanziWordMigrations();
    const dictionary = await loadDictionary();
    for (const [, newHanziWord] of hanziWordRenames) {
      if (newHanziWord != null) {
        expect
          .soft(
            dictionary.lookupHanziWord(newHanziWord),
            `${newHanziWord} should be in the dictionary`,
          )
          .not.toBeNull();
      }
    }
  });

  test(`no "to" keys are also "from" keys (could cause loops)`, async () => {
    const hanziWordRenames = await loadHanziWordMigrations();
    expect
      .soft(
        [...hanziWordRenames].filter(
          ([, newHanziWord]) =>
            newHanziWord != null && hanziWordRenames.has(newHanziWord),
        ),
      )
      .toEqual([]);
  });
});

test(`dictionary contains entries for decomposition`, async () => {
  const unknownCharacters = new Map<
    HanziCharacter,
    /* sources */ Set<HanziCharacter>
  >();
  const unknownComponents = new Map<
    HanziCharacter,
    /* sources */ Set<HanziCharacter>
  >();
  const dictionary = await loadDictionary();
  const charactersJson = await loadCharactersJson();
  const decompositionData = await loadBuiltinCharacterDecompositionEntries();

  const allHanzi = dictionary.allHanziWords.map((hanziWord) =>
    hanziFromHanziWord(hanziWord),
  );

  for (const hanzi of allHanzi) {
    for (const character of splitHanziText(hanzi)) {
      const meanings = dictionary.lookupHanzi(character);
      if (meanings.length === 0) {
        mapSetAdd(unknownCharacters, character, hanzi);
      }

      for (const component of deepDecomposeHanzi(
        character,
        decompositionData,
        isHanziCharacter,
      )) {
        if (charactersJson.get(component)?.canonicalForm != null) {
          // The character is a pointer to another character, so it itself
          // doesn't need a dictionary entry.
          continue;
        }

        const lookup = dictionary.lookupHanzi(component);
        if (lookup.length === 0) {
          mapSetAdd(unknownComponents, component, character);
        }
      }
    }
  }

  // There's not much value in learning components that are only used once, so
  // we only test that there are dictionary entries for components that are used
  // multiple times.
  const actualMissing = new Map<
    HanziCharacter,
    /* sources */ Set<HanziCharacter>
  >();

  for (const [character, sources] of unknownCharacters) {
    for (const source of sources) {
      mapSetAdd(actualMissing, character, source);
    }
  }
  for (const [component, sources] of unknownComponents) {
    for (const source of sources) {
      mapSetAdd(actualMissing, component, source);
    }
  }

  const hsk1Hanzi = new Set(
    dictionary.hsk1HanziWords.map((hanziWord) => hanziFromHanziWord(hanziWord)),
  );
  const hsk2Hanzi = new Set(
    dictionary.hsk2HanziWords.map((hanziWord) => hanziFromHanziWord(hanziWord)),
  );
  const hsk3Hanzi = new Set(
    dictionary.hsk3HanziWords.map((hanziWord) => hanziFromHanziWord(hanziWord)),
  );
  const hsk4Hanzi = new Set(
    dictionary.hsk4HanziWords.map((hanziWord) => hanziFromHanziWord(hanziWord)),
  );
  const hsk5Hanzi = new Set(
    dictionary.hsk5HanziWords.map((hanziWord) => hanziFromHanziWord(hanziWord)),
  );
  const hsk6Hanzi = new Set(
    dictionary.hsk6HanziWords.map((hanziWord) => hanziFromHanziWord(hanziWord)),
  );
  const hsk7To9Hanzi = new Set(
    dictionary.hsk7To9HanziWords.map((hanziWord) =>
      hanziFromHanziWord(hanziWord),
    ),
  );

  function hskLabel(hanzi: HanziText): string {
    return hsk1Hanzi.has(hanzi)
      ? `[HSK1]`
      : hsk2Hanzi.has(hanzi)
        ? `[HSK2]`
        : hsk3Hanzi.has(hanzi)
          ? `[HSK3]`
          : hsk4Hanzi.has(hanzi)
            ? `[HSK4]`
            : hsk5Hanzi.has(hanzi)
              ? `[HSK5]`
              : hsk6Hanzi.has(hanzi)
                ? `[HSK6]`
                : hsk7To9Hanzi.has(hanzi)
                  ? `[HSK7-9]`
                  : ``;
  }

  function prettify(map: typeof unknownCharacters): string[] {
    return [...map]
      .map(
        ([char, sources]) =>
          `${char} via ${[...sources]
            .sort()
            .map((char) => char + hskLabel(char))
            .join(`, `)}`,
      )
      .sort();
  }

  expect(prettify(actualMissing)).toMatchInlineSnapshot(`
    [
      "⺀ via 买[HSK1], 冬, 卖[HSK2], 图[HSK3], 头[HSK2], 实, 尽, 疼[HSK2], 终, 续, 读[HSK1]",
      "⺄ via 九[HSK1], 势, 杂, 热[HSK1], 熟[HSK2], 究",
      "⺆ via 周[HSK2], 察, 擦[HSK4], 然, 肚, 调[HSK3]",
      "⺈ via 争[HSK3], 你[HSK1], 像[HSK2], 免, 净, 危, 吹[HSK2], 嘴[HSK2], 急[HSK2], 您[HSK1], 换[HSK2], 晚[HSK1], 欠, 次[HSK2], 欢, 歌[HSK1], 确, 称[HSK2], 竹, 笨[HSK4], 绝, 色[HSK4], 角[HSK2], 解, 象, 负, 资, 静[HSK3], 饣, 饭[HSK1], 饱[HSK2], 饺, 饼, 饿[HSK1], 馆, 鱼[HSK2], 鲜[HSK4]",
      "⺧ via 先[HSK1], 告, 洗[HSK1], 选[HSK2], 造[HSK3], 靠[HSK2]",
      "⺮ via 符",
      "⺳ via 深[HSK3]",
      "⺶ via 养[HSK2]",
      "⺺ via 康, 隶",
      "⺼ via 察, 擦[HSK4], 然, 肚",
      "〢 via 坚, 篮, 紧[HSK3], 蓝[HSK2]",
      "コ via 争[HSK3], 事[HSK1], 假[HSK2], 健, 净, 妻, 官[HSK4], 建[HSK3], 彐, 当[HSK2], 录[HSK3], 律, 急[HSK2], 扫[HSK4], 管[HSK3], 糖[HSK3], 绿[HSK2], 群[HSK3], 聿, 臼, 裙, 追[HSK3], 雪[HSK2], 静[HSK3], 馆, 鼠",
      "ス via 经, 轻[HSK2]",
      "ュ via 候, 决, 块[HSK1], 夬, 年[HSK1], 快[HSK1], 敢[HSK3], 筷, 缺[HSK3]",
      "㇀ via 七[HSK1], 东[HSK1], 切[HSK4], 毛[HSK1], 炼, 笔[HSK2], 虍, 虑, 裤, 车[HSK1], 转[HSK3], 轻[HSK2], 较[HSK3], 辆[HSK2], 输[HSK3], 连[HSK3]",
      "㇂ via 民",
      "㇇ via 今, 冰[HSK4], 原, 念[HSK3], 愿, 水[HSK1], 永, 泉, 泳",
      "㇉ via 丂, 号[HSK1], 巧[HSK3], 考[HSK1]",
      "㇏ via 乂, 义, 交[HSK2], 使[HSK3], 便, 做[HSK1], 冰[HSK4], 原, 史, 微, 愿, 攵, 收[HSK2], 改[HSK2], 放[HSK1], 故, 效, 救[HSK3], 教[HSK2], 敢[HSK3], 散[HSK4], 数[HSK2], 整[HSK3], 文, 更[HSK3], 校, 水[HSK1], 永, 泉, 泳, 济, 父, 爷, 爸[HSK1], 爻, 警, 议, 败[HSK4], 较[HSK3], 这[HSK1], 饺, 齐[HSK3]",
      "㇒ via 乎, 乐[HSK3], 乱[HSK3], 些[HSK4], 亥, 任[HSK3], 修[HSK3], 冰[HSK4], 减[HSK4], 划[HSK4], 利, 刻[HSK2], 匕, 北[HSK1], 千[HSK2], 原, 参, 受[HSK3], 吵[HSK3], 呢[HSK1], 呼, 和[HSK1], 咸[HSK4], 喊[HSK2], 嘴[HSK2], 团[HSK3], 城[HSK3], 堵[HSK4], 夭, 季[HSK4], 孩, 它[HSK2], 少[HSK1], 属[HSK3], 币, 庭, 弟[HSK1], 彡, 形, 彩, 影, 感, 愿, 懂[HSK2], 戈, 戋, 戏, 成[HSK2], 我[HSK1], 或[HSK2], 戴[HSK4], 所[HSK3], 才[HSK3], 批[HSK4], 找[HSK1], 指[HSK3], 挺[HSK2], 授, 播, 教[HSK2], 暑, 暖, 材, 桥[HSK3], 梯, 此[HSK4], 死[HSK3], 比[HSK1], 毕, 毛[HSK1], 水[HSK1], 永, 沙, 泉, 泳, 活[HSK3], 烦[HSK4], 爫, 爱[HSK1], 猪[HSK3], 甜[HSK3], 疑, 省[HSK2], 矛, 矮[HSK4], 石, 矿, 码, 研, 破[HSK3], 础, 确, 碗[HSK2], 碰[HSK2], 禾, 秀, 秋, 种[HSK3], 科[HSK2], 租[HSK2], 积, 称[HSK2], 程, 笑[HSK1], 笔[HSK2], 第[HSK1], 系[HSK3], 线[HSK3], 翻[HSK4], 老[HSK1], 耂, 考[HSK1], 者[HSK3], 聚[HSK4], 背[HSK2], 能[HSK1], 舌, 舍, 舒, 获[HSK4], 菜[HSK1], 著, 衫, 论, 诚, 话[HSK1], 该[HSK2], 谢, 豸, 越[HSK2], 身, 躺[HSK4], 适, 递, 都[HSK1], 釆, 采, 释, 重[HSK1], 钱[HSK1], 面[HSK2], 页[HSK1], 项[HSK4], 顺, 须, 顾, 顿[HSK3], 预, 领[HSK3], 题[HSK2], 颜, 饿[HSK1], 香[HSK3], 髟, 鬯, 鹿, 黍",
      "㇖ via 楚, 疋, 疑, 蛋[HSK2]",
      "㐄 via 舛, 舞",
      "㐫 via 离[HSK2], 脑",
      "㐬 via 流[HSK2]",
      "㔾 via 创, 危, 碗[HSK2], 范, 顾",
      "㕣 via 商",
      "㝵 via 得[HSK2]",
      "㠯 via 官[HSK4], 管[HSK3], 追[HSK3], 馆",
      "㡀 via 黹",
      "䏍 via 能[HSK1]",
      "䖝 via 属[HSK3]",
      "丄 via 些[HSK4], 功, 嘴[HSK2], 址, 工, 左[HSK1], 巧[HSK3], 差[HSK1], 式, 恐, 整[HSK3], 止, 正[HSK1], 此[HSK4], 步[HSK3], 武, 江[HSK4], 空[HSK3], 红[HSK2], 经, 证[HSK3], 试[HSK1], 跑[HSK1], 跟[HSK1], 路[HSK1], 跳[HSK3], 轻[HSK2], 靑, 项[HSK4], 齒, 𧾷",
      "丅 via 功, 听[HSK1], 工, 左[HSK1], 巧[HSK3], 差[HSK1], 式, 恐, 所[HSK3], 折[HSK4], 斤[HSK2], 断[HSK3], 新[HSK1], 江[HSK4], 空[HSK3], 红[HSK2], 经, 诉, 试[HSK1], 轻[HSK2], 近[HSK2], 项[HSK4], 鬲",
      "丆 via 团[HSK3], 才[HSK3], 材, 烦[HSK4], 石, 矿, 码, 研, 破[HSK3], 础, 确, 碗[HSK2], 碰[HSK2], 面[HSK2], 页[HSK1], 项[HSK4], 顺, 须, 顾, 顿[HSK3], 预, 领[HSK3], 题[HSK2], 颜",
      "丈 via 丈, 丈夫[HSK4]",
      "丌 via 鼻",
      "专 via 专, 专业[HSK3], 专家[HSK3], 专心[HSK4], 专门[HSK3], 专题[HSK3], 传[HSK3], 转[HSK3]",
      "丘 via 乒, 乓",
      "丙 via 病[HSK1]",
      "並 via 普, 碰[HSK2]",
      "丩 via 叫[HSK1], 收[HSK2]",
      "丬 via 奖[HSK4], 将, 状, 装[HSK2]",
      "临 via 临, 临时[HSK4], 光临[HSK4], 面临[HSK4]",
      "丷 via 䒑, 乎, 产, 亲[HSK3], 伙[HSK4], 伞[HSK4], 位[HSK2], 倍[HSK4], 关[HSK1], 养[HSK2], 判, 前[HSK1], 半[HSK1], 单[HSK4], 呼, 商, 善, 喜, 垃, 境, 墙[HSK2], 增, 差[HSK1], 平[HSK2], 并[HSK3], 康, 弟[HSK1], 录[HSK3], 总[HSK3], 意, 拉[HSK2], 接[HSK2], 播, 救[HSK3], 数[HSK2], 料, 断[HSK3], 新[HSK1], 旁, 普, 曾[HSK4], 来[HSK1], 样, 梯, 楼[HSK1], 氺, 求[HSK2], 洋, 火[HSK3], 灯[HSK2], 炼, 烟[HSK3], 烦[HSK4], 烧[HSK4], 球[HSK1], 瓶[HSK2], 登[HSK4], 着[HSK1], 短[HSK2], 碰[HSK2], 秋, 立[HSK5], 站[HSK1], 竟, 章, 童, 米[HSK2], 类[HSK3], 粗[HSK4], 精, 糕, 糖[HSK3], 继, 绿[HSK2], 羊[HSK3], 美[HSK3], 群[HSK3], 翻[HSK4], 联, 胖[HSK3], 脱[HSK4], 苹, 评, 说[HSK1], 谈[HSK3], 豆, 辛, 辣[HSK4], 迷[HSK3], 送[HSK1], 递, 道[HSK2], 部[HSK3], 釆, 释, 金[HSK3], 镜, 阅, 隶, 音, 颜, 饼, 首[HSK4], 鬲, 鲜[HSK4], 黍, 黹, 鼓",
      "丸 via 势, 热[HSK1], 熟[HSK2]",
      "乁 via 气[HSK2], 汽",
      "乇 via 毛[HSK1], 笔[HSK2]",
      "之 via 之, 之一[HSK4], 之前[HSK4], 之后[HSK4], 之间[HSK4], 分之[HSK4], 总之[HSK4]",
      "乎 via 不在乎[HSK4], 乎, 似乎[HSK4], 几乎[HSK4], 呼, 在乎[HSK4]",
      "乑 via 聚[HSK4]",
      "乔 via 桥[HSK3]",
      "乛 via 买[HSK1], 了[HSK1], 卖[HSK2], 厚[HSK4], 好[HSK1], 子[HSK1], 字[HSK1], 存[HSK3], 孙, 季[HSK4], 学[HSK1], 孩, 序[HSK7-9], 教[HSK2], 李, 游[HSK3], 熟[HSK2], 矛, 续, 舒, 读[HSK1], 预",
      "乞 via 吃[HSK1]",
      "亇 via 竹, 笨[HSK4]",
      "予 via 序[HSK7-9], 舒, 预",
      "亍 via 行[HSK3], 街[HSK2]",
      "亘 via 宣",
      "亚 via 严[HSK4], 亚, 亚运会[HSK4], 普, 碰[HSK2]",
      "亢 via 航",
      "亦 via 变[HSK2]",
      "享 via 熟[HSK2]",
      "亭 via 停[HSK2]",
      "亽 via 今, 令, 冷[HSK1], 念[HSK3], 邻, 零[HSK1], 领[HSK3]",
      "亾 via 喝[HSK1], 渴[HSK1]",
      "仌 via 肉[HSK1]",
      "仑 via 论",
      "仓 via 创",
      "企 via 企, 企业[HSK4]",
      "伴 via 伙伴[HSK4], 伴",
      "余 via 业余[HSK4], 余, 其余[HSK4], 除",
      "供 via 供, 供应[HSK4], 提供[HSK4]",
      "依 via 依, 依然[HSK4], 依靠[HSK4]",
      "促 via 促, 促使[HSK4], 促进[HSK4], 促销[HSK4]",
      "俗 via 俗, 风俗[HSK4]",
      "俞 via 输[HSK3]",
      "偿 via 偿, 补偿",
      "允 via 充",
      "兆 via 跳[HSK3]",
      "兑 via 脱[HSK4], 说[HSK1], 阅",
      "兰 via 善, 差[HSK1], 样, 洋, 着[HSK1], 羊[HSK3], 群[HSK3], 鲜[HSK4]",
      "冃 via 冒, 帽",
      "円 via 靑",
      "冈 via 刚[HSK2]",
      "冉 via 再[HSK1]",
      "冋 via 向[HSK2], 响[HSK2], 高[HSK1]",
      "冏 via 商",
      "凡 via 恐, 赢[HSK3]",
      "凶 via 离[HSK2], 脑, 鬯",
      "刍 via 急[HSK2]",
      "刖 via 前[HSK1], 输[HSK3]",
      "则 via 则, 原则[HSK4], 否则[HSK4], 规则[HSK4]",
      "劲 via 使劲[HSK4], 劲, 有劲儿[HSK4]",
      "勇 via 勇, 勇敢[HSK4], 勇气[HSK4], 英勇[HSK4]",
      "勺 via 的[HSK1], 约[HSK3], 药[HSK2]",
      "勾 via 购",
      "匃 via 喝[HSK1], 渴[HSK1]",
      "匋 via 萄",
      "匍 via 葡",
      "匹 via 甚",
      "卄 via 供, 借[HSK2], 共[HSK4], 其, 基, 媒, 展, 戴[HSK4], 散[HSK4], 昔, 期[HSK3], 某[HSK3], 甘, 甚, 甜[HSK3], 睡[HSK1], 错[HSK1], 黄[HSK2], 龷",
      "卅 via 带[HSK2]",
      "卌 via 舞",
      "卑 via 啤, 牌[HSK4]",
      "博 via 博, 博士, 博客, 博物馆, 博览会",
      "卬 via 迎",
      "卯 via 聊",
      "即 via 即, 即将[HSK4], 立即[HSK4]",
      "厃 via 危",
      "厄 via 顾",
      "厘 via 厘, 厘米[HSK4]",
      "叔 via 叔, 叔叔[HSK4]",
      "叚 via 假[HSK2]",
      "叩 via 命",
      "召 via 召, 召开[HSK4], 招, 照[HSK3], 绍, 超",
      "史 via 使[HSK3], 历史[HSK4], 史",
      "叶 via 叶, 叶子[HSK4], 树叶[HSK4], 茶叶[HSK4]",
      "吉 via 结[HSK4]",
      "吏 via 使[HSK3]",
      "吕 via 营",
      "君 via 群[HSK3], 裙",
      "吴 via 误",
      "吾 via 语",
      "呆 via 保[HSK3]",
      "呈 via 程",
      "呼 via 呼, 呼吸[HSK4], 招呼[HSK4]",
      "咅 via 倍[HSK4], 部[HSK3]",
      "唐 via 糖[HSK3]",
      "售 via 出售[HSK4], 售, 售货员[HSK4], 销售[HSK4]",
      "啬 via 墙[HSK2]",
      "喿 via 操, 澡",
      "囬 via 面[HSK2]",
      "囱 via 窗",
      "固 via 固, 固定[HSK4], 坚固[HSK4]",
      "圡 via 压[HSK3]",
      "圣 via 怪[HSK4]",
      "圾 via 圾, 垃圾[HSK4]",
      "址 via 地址[HSK4], 址, 网址[HSK4]",
      "均 via 均, 平均[HSK4]",
      "垂 via 睡[HSK1]",
      "垃 via 垃, 垃圾[HSK4]",
      "培 via 培, 培养[HSK4], 培育[HSK4], 培训[HSK4], 培训班[HSK4]",
      "塑 via 塑, 塑料[HSK4], 塑料袋[HSK4]",
      "壬 via 任[HSK3], 庭, 挺[HSK2]",
      "壮 via 装[HSK2]",
      "壴 via 喜, 鼓",
      "夅 via 降[HSK4]",
      "夋 via 酸[HSK4]",
      "夗 via 碗[HSK2]",
      "央 via 换[HSK2], 英",
      "夷 via 姨",
      "奂 via 换[HSK2]",
      "奉 via 棒",
      "奋 via 兴奋[HSK4], 奋, 奋斗[HSK4]",
      "奴 via 努",
      "妇 via 夫妇[HSK4], 妇",
      "妻 via 夫妻[HSK4], 妻, 妻子[HSK4]",
      "妾 via 接[HSK2]",
      "委 via 矮[HSK4]",
      "姨 via 姨, 阿姨[HSK4]",
      "娄 via 数[HSK2], 楼[HSK1]",
      "婆 via 婆, 老婆[HSK4]",
      "孙 via 孙, 孙女[HSK4], 孙子[HSK4]",
      "孝 via 教[HSK2]",
      "孰 via 熟[HSK2]",
      "宁 via 宁, 宁静[HSK4]",
      "宓 via 密[HSK4]",
      "宛 via 碗[HSK2]",
      "宾 via 宾, 宾馆",
      "寅 via 演[HSK3]",
      "寒 via 寒, 寒假[HSK4], 寒冷[HSK4]",
      "寻 via 寻, 寻找[HSK4]",
      "尃 via 博",
      "射 via 谢",
      "尔 via 你[HSK1], 您[HSK1], 称[HSK2]",
      "尚 via 尚, 躺[HSK4], 高尚[HSK4]",
      "尧 via 烧[HSK4]",
      "尹 via 群[HSK3], 裙",
      "尼 via 呢[HSK1]",
      "尾 via 尾, 尾巴[HSK4]",
      "屯 via 顿[HSK3]",
      "岸 via 岸, 岸上",
      "川 via 带[HSK2], 训, 顺",
      "巨 via 巨, 巨大[HSK4], 距",
      "巩 via 恐",
      "帀 via 师",
      "席 via 主席[HSK4], 出席[HSK4], 席",
      "帽 via 帽, 帽子[HSK4]",
      "幕 via 幕, 闭幕, 闭幕式",
      "幼 via 幼, 幼儿园[HSK4]",
      "庄 via 脏[HSK2]",
      "库 via 裤",
      "府 via 府, 政府[HSK4]",
      "延 via 延, 延期[HSK4], 延续[HSK4], 延长[HSK4]",
      "廷 via 庭, 挺[HSK2]",
      "廿 via 世, 度[HSK2], 革, 鞋[HSK2]",
      "弔 via 弟[HSK1], 梯, 第[HSK1], 递",
      "弗 via 费[HSK3]",
      "彑 via 互",
      "彦 via 颜",
      "彻 via 彻, 彻底[HSK4]",
      "彼 via 彼, 彼此",
      "征 via 征, 征服[HSK4], 征求[HSK4], 特征[HSK4]",
      "律 via 一律[HSK4], 律, 律师[HSK4], 法律[HSK4], 纪律[HSK4], 规律[HSK4]",
      "微 via 微, 微信[HSK4], 微笑[HSK4]",
      "怀 via 怀, 怀念[HSK4], 怀疑[HSK4]",
      "怨 via 怨, 抱怨",
      "恶 via 恶, 恶心[HSK4]",
      "悲 via 悲, 悲伤, 悲剧",
      "惊 via 吃惊[HSK4], 惊",
      "慰 via 安慰, 慰",
      "戉 via 越[HSK2]",
      "戊 via 减[HSK4], 咸[HSK4], 喊[HSK2], 城[HSK3], 感, 成[HSK2], 诚",
      "战 via 战, 战争[HSK4], 战士[HSK4], 战斗[HSK4], 战胜[HSK4], 挑战[HSK4]",
      "戶 via 所[HSK3]",
      "扁 via 篇[HSK2], 遍[HSK2]",
      "执 via 势, 热[HSK1]",
      "扩 via 扩, 扩大[HSK4], 扩展[HSK4]",
      "扬 via 扬, 表扬[HSK4]",
      "扮 via 扮, 扮演",
      "承 via 承, 承受[HSK4], 承担[HSK4], 承认[HSK4]",
      "担 via 承担[HSK4], 担, 担任[HSK4], 担保[HSK4], 担心[HSK4], 负担[HSK4]",
      "招 via 招, 招呼[HSK4]",
      "拜 via 拜, 拜访",
      "择 via 择, 选择[HSK4]",
      "括 via 包括[HSK4], 括, 括号[HSK4], 概括[HSK4]",
      "挥 via 发挥[HSK4], 指挥[HSK4], 挥",
      "捡 via 捡, 捡便宜",
      "授 via 授, 教授[HSK4]",
      "措 via 措, 措施[HSK4]",
      "描 via 描, 描写[HSK4], 描述[HSK4]",
      "摩 via 按摩, 摩",
      "操 via 体操[HSK4], 操, 操作[HSK4], 操场[HSK4]",
      "政 via 政, 政府[HSK4], 政治[HSK4]",
      "敌 via 敌, 敌人[HSK4]",
      "敕 via 整[HSK3]",
      "敫 via 激",
      "敬 via 警",
      "料 via 原料[HSK4], 塑料[HSK4], 塑料袋[HSK4], 料, 材料[HSK4], 燃料[HSK4], 资料[HSK4]",
      "斥 via 诉",
      "施 via 实施[HSK4], 措施[HSK4], 施, 设施[HSK4]",
      "斿 via 游[HSK3]",
      "旡 via 既[HSK4], 概",
      "旨 via 指[HSK3]",
      "昌 via 唱[HSK1]",
      "昏 via 婚",
      "映 via 反映[HSK4], 映",
      "昭 via 照[HSK3]",
      "昷 via 温",
      "智 via 智, 智力[HSK4], 智能[HSK4]",
      "暑 via 暑, 暑假[HSK4]",
      "曷 via 喝[HSK1], 渴[HSK1]",
      "朔 via 塑",
      "权 via 权, 权利[HSK4]",
      "杲 via 桌",
      "构 via 机构[HSK4], 构, 构成[HSK4], 构造[HSK4], 结构[HSK4]",
      "林 via 林, 树林[HSK4], 梦[HSK4], 楚, 禁, 麻",
      "案 via 图案[HSK4], 方案[HSK4], 案, 答案[HSK4]",
      "梯 via 梯, 楼梯[HSK4], 电梯[HSK4]",
      "植 via 植, 植物[HSK4], 种植[HSK4]",
      "椰 via 椰, 椰子",
      "模 via 大规模[HSK4], 模, 模型[HSK4], 模特儿[HSK4], 规模[HSK4]",
      "歺 via 餐",
      "殊 via 殊, 特殊[HSK4]",
      "毌 via 惯",
      "毒 via 毒, 病毒",
      "毕 via 毕, 毕业[HSK4], 毕业生[HSK4], 毕竟",
      "毫 via 毫, 毫升[HSK4], 毫米[HSK4]",
      "氾 via 范",
      "泉 via 原, 愿, 泉, 矿泉水[HSK4]",
      "洛 via 落[HSK4]",
      "渐 via 渐, 渐渐[HSK4], 逐渐[HSK4]",
      "源 via 来源[HSK4], 源, 电源[HSK4], 资源[HSK4]",
      "激 via 刺激[HSK4], 激, 激动[HSK4], 激烈[HSK4]",
      "炎 via 谈[HSK3]",
      "炼 via 炼, 锻炼[HSK4]",
      "焦 via 蕉",
      "燃 via 燃, 燃料[HSK4], 燃烧[HSK4]",
      "爰 via 暖",
      "爷 via 大爷[HSK4], 爷, 爷爷[HSK1]",
      "狂 via 逛[HSK4]",
      "独 via 单独[HSK4], 独, 独特[HSK4], 独立[HSK4], 独自[HSK4]",
      "率 via 效率[HSK4], 汇率[HSK4], 率, 率先[HSK4]",
      "玨 via 班[HSK1]",
      "玻 via 玻, 玻璃",
      "璃 via 玻璃, 璃",
      "甚 via 甚, 甚至[HSK4]",
      "甬 via 勇, 痛[HSK3], 通[HSK2]",
      "甲 via 单[HSK4], 懂[HSK2], 理, 童, 里[HSK1], 重[HSK1], 量[HSK4]",
      "申 via 申, 申请[HSK4], 神",
      "甶 via 鬼",
      "畀 via 鼻",
      "番 via 播, 翻[HSK4]",
      "異 via 戴[HSK4]",
      "疑 via 怀疑[HSK4], 疑, 疑问[HSK4]",
      "疗 via 医疗[HSK4], 治疗[HSK4], 疗, 疗养[HSK4]",
      "益 via 利益[HSK4], 收益[HSK4], 益",
      "监 via 篮, 蓝[HSK2]",
      "矿 via 矿, 矿泉水[HSK4]",
      "码 via 号码[HSK4], 密码[HSK4], 数码[HSK4], 码",
      "研 via 研, 研制[HSK4], 研究[HSK4], 研究生[HSK4]",
      "祭 via 察, 擦[HSK4]",
      "禁 via 禁, 禁止[HSK4]",
      "禹 via 属[HSK3]",
      "禺 via 遇[HSK4]",
      "秀 via 优秀[HSK4], 秀",
      "秘 via 神秘[HSK4], 秘, 秘书[HSK4], 秘密[HSK4]",
      "究 via 研究[HSK4], 研究生[HSK4], 究, 究竟[HSK4], 讲究[HSK4]",
      "窗 via 窗, 窗台[HSK4], 窗子[HSK4], 窗户[HSK4]",
      "竟 via 境, 毕竟, 究竟[HSK4], 竟, 竟然[HSK4], 镜",
      "童 via 儿童[HSK4], 童, 童年[HSK4], 童话[HSK4]",
      "符 via 符, 符号[HSK4], 符合[HSK4]",
      "粮 via 粮, 粮食[HSK4]",
      "纷 via 纷, 纷纷[HSK4]",
      "络 via 络, 网络[HSK4]",
      "统 via 传统[HSK4], 总统[HSK4], 系统[HSK4], 统, 统一[HSK4], 统计[HSK4]",
      "维 via 维, 维修[HSK4], 维护[HSK4], 维持[HSK4]",
      "综 via 综, 综合[HSK4]",
      "缓 via 缓, 缓解[HSK4]",
      "缩 via 缩, 缩小[HSK4], 缩短[HSK4]",
      "罒 via 慢[HSK1], 曼",
      "罙 via 深[HSK3]",
      "置 via 位置[HSK4], 安置[HSK4], 布置[HSK4], 置, 装置[HSK4], 设置[HSK4]",
      "羔 via 糕",
      "聊 via 无聊[HSK4], 聊",
      "肀 via 健, 建[HSK3], 律, 糖[HSK3], 聿",
      "肖 via 消",
      "肚 via 肚, 肚子[HSK4]",
      "肰 via 然",
      "胡 via 湖[HSK2]",
      "胸 via 胸, 胸部[HSK4]",
      "腐 via 腐, 豆腐[HSK4]",
      "致 via 一致[HSK4], 导致[HSK4], 细致[HSK4], 致",
      "航 via 航, 航班[HSK4], 航空[HSK4]",
      "苗 via 猫[HSK2]",
      "苟 via 警",
      "苹 via 苹, 苹果[HSK3]",
      "著 via 显著[HSK4], 著, 著作[HSK4], 著名[HSK4]",
      "董 via 懂[HSK2]",
      "虑 via 考虑[HSK4], 虑",
      "袜 via 袜, 袜子[HSK4]",
      "裹 via 包裹[HSK4], 裹",
      "覀 via 漂, 票[HSK1], 要[HSK1], 鹿",
      "览 via 博览会, 览",
      "觜 via 嘴[HSK2]",
      "译 via 翻译[HSK4], 译",
      "诚 via 诚, 诚信[HSK4], 诚实[HSK4]",
      "谓 via 无所谓[HSK4], 谓",
      "财 via 财, 财产[HSK4], 财富[HSK4]",
      "质 via 品质[HSK4], 性质[HSK4], 质, 质量[HSK4]",
      "购 via 购, 购买[HSK4], 购物[HSK4]",
      "贯 via 惯",
      "赞 via 称赞[HSK4], 赞, 赞助[HSK4], 赞成[HSK4], 赞赏[HSK4]",
      "趋 via 趋, 趋势[HSK4]",
      "趣 via 乐趣[HSK4], 兴趣[HSK4], 感兴趣[HSK4], 有趣[HSK4], 趣",
      "距 via 距, 距离[HSK4]",
      "载 via 下载[HSK4], 记载[HSK4], 载",
      "辑 via 编辑, 辑",
      "辩 via 辩, 辩论[HSK4]",
      "迅 via 迅, 迅速[HSK4]",
      "迟 via 推迟[HSK4], 迟, 迟到[HSK4]",
      "迫 via 被迫[HSK4], 迫, 迫切[HSK4]",
      "述 via 描述[HSK4], 述",
      "迶 via 随[HSK3]",
      "逐 via 逐, 逐步[HSK4], 逐渐[HSK4]",
      "递 via 快递[HSK4], 递",
      "途 via 前途[HSK4], 用途[HSK4], 途, 途中[HSK4], 长途[HSK4]",
      "遗 via 遗, 遗产[HSK4], 遗传[HSK4]",
      "邦 via 帮[HSK1]",
      "郎 via 新郎[HSK4], 郎",
      "释 via 解释[HSK4], 释",
      "销 via 促销[HSK4], 推销[HSK4], 销, 销售[HSK4]",
      "锻 via 锻, 锻炼[HSK4]",
      "镜 via 眼镜[HSK4], 镜, 镜头[HSK4], 镜子[HSK4]",
      "镸 via 套[HSK2], 髟",
      "闭 via 倒闭[HSK4], 关闭[HSK4], 封闭[HSK4], 闭, 闭幕, 闭幕式",
      "阅 via 阅, 阅读[HSK4]",
      "阶 via 台阶[HSK4], 阶, 阶段[HSK4]",
      "阻 via 阻, 阻止[HSK4]",
      "阿 via 啊[HSK2], 阿, 阿姨[HSK4]",
      "附 via 附, 附近[HSK4]",
      "陆 via 大陆[HSK4], 陆, 陆地[HSK4], 陆续[HSK4]",
      "限 via 无限[HSK4], 有限[HSK4], 期限[HSK4], 限, 限制[HSK4]",
      "雷 via 打雷[HSK4], 雷",
      "默 via 沉默[HSK4], 默, 默默[HSK4]",
      "龱 via 卤",
      "龴 via 令, 冷[HSK1], 勇, 序[HSK7-9], 痛[HSK3], 矛, 舒, 通[HSK2], 邻, 零[HSK1], 预, 领[HSK3]",
      "龵 via 看[HSK1]",
      "𠀎 via 赛",
      "𠀐 via 贵[HSK1]",
      "𠁤 via 西[HSK1]",
      "𠂈 via 亥, 刻[HSK2], 孩, 该[HSK2]",
      "𠂋 via 后[HSK1]",
      "𠂢 via 派[HSK3]",
      "𠂤 via 追[HSK3]",
      "𠂭 via 鬯",
      "𠃊 via 亡, 喝[HSK1], 忘[HSK1], 忙[HSK1], 断[HSK3], 望, 渴[HSK1], 继, 赢[HSK3]",
      "𠃋 via 亥, 刻[HSK2], 孩, 该[HSK2]",
      "𠃓 via 场[HSK2], 扬, 汤[HSK3]",
      "𠃜 via 声",
      "𠄎 via 乃, 仍[HSK3], 奶[HSK1], 秀",
      "𠄐 via 序[HSK7-9], 矛, 舒, 预",
      "𠕁 via 篇[HSK2], 遍[HSK2], 龠",
      "𠕒 via 雨[HSK1], 雪[HSK2], 零[HSK1], 需",
      "𠚍 via 鬯",
      "𠚕 via 齒",
      "𠤎 via 化[HSK3], 华, 花[HSK1], 货[HSK4]",
      "𠦝 via 朝[HSK3]",
      "𠫓 via 流[HSK2], 育",
      "𠫔 via 倒[HSK2], 到[HSK1], 套[HSK2], 室[HSK3], 屋, 握, 至, 髟",
      "𠬝 via 报[HSK3], 服",
      "𠮛 via 减[HSK4], 司, 同, 咸[HSK4], 喊[HSK2], 喜, 富[HSK3], 感, 畐, 登[HSK4], 短[HSK2], 福[HSK3], 词[HSK2], 豆, 鬲, 鼓",
      "𠮦 via 总[HSK3]",
      "𠮷 via 周[HSK2], 调[HSK3]",
      "𠱠 via 龠",
      "𡨄 via 赛",
      "𡳾 via 顿[HSK3]",
      "𡿨 via 巛",
      "𢀖 via 经, 轻[HSK2]",
      "𢆉 via 南[HSK1], 幸",
      "𢎨 via 弟[HSK1], 梯, 第[HSK1], 递",
      "𣥂 via 步[HSK3]",
      "𣦼 via 餐",
      "𤴓 via 定[HSK4], 提[HSK2], 是[HSK1], 题[HSK2]",
      "𦉫 via 而[HSK4], 需",
      "𦍌 via 养[HSK2], 美[HSK3]",
      "𦓐 via 而[HSK4], 需",
      "𦣻 via 夏",
      "𧰨 via 像[HSK2], 家[HSK1], 豕, 象",
      "𨈑 via 谢, 身, 躺[HSK4]",
      "𪧷 via 将",
      "𫝀 via 五[HSK1], 语",
      "𫠠 via 代[HSK3], 减[HSK4], 划[HSK4], 咸[HSK4], 喊[HSK2], 城[HSK3], 弋, 式, 感, 戈, 戋, 戏, 成[HSK2], 我[HSK1], 或[HSK2], 戴[HSK4], 找[HSK1], 武, 线[HSK3], 袋[HSK4], 试[HSK1], 诚, 越[HSK2], 钱[HSK1], 饿[HSK1]",
      "𫠣 via 练[HSK2]",
      "𫧇 via 能[HSK1]",
      "𫩠 via 堂, 常[HSK1]",
      "𫲸 via 害",
      "𫶧 via 流[HSK2]",
      "𬜯 via 满[HSK2]",
      "𭠍 via 烧[HSK4]",
      "𭥴 via 增, 曾[HSK4]",
      "𭷔 via 解",
      "𰃮 via 学[HSK1], 觉",
      " via 夜[HSK2]",
      " via 属[HSK3], 强[HSK3], 虫, 虽, 蛋[HSK2], 遇[HSK4]",
    ]
  `);
});

test(`dictionary structural components list`, async () => {
  const dictionary = await loadDictionary();
  const isStructuralHanzi = await getIsStructuralHanzi();

  const structural = dictionary.allHanziWords
    .filter((hanziWord) => {
      const hanzi = hanziFromHanziWord(hanziWord);
      return isHanziCharacter(hanzi) && isStructuralHanzi(hanzi);
    })
    .sort();

  expect(structural).toMatchInlineSnapshot(`
    [
      "丨:line",
      "丶:dot",
      "丿:slash",
      "乚:hidden",
      "乚:second",
      "亅:hook",
      "冖:cover",
      "忄:heart",
      "龸:exoticHat",
      "𠂆:slope",
      "𠂇:hand",
      "𠂉:knife",
      "𠂊:hands",
      "𠃌:radical",
      "𡗗:openHands",
      "𭕄:radical",
    ]
  `);
});

async function loadDebugNonCjkUnifiedIdeograph(): Promise<
  (char: string) => string
> {
  const kangxiRadicalToCjkRadical = await loadKangxiRadicalToCjkRadical();
  return (char: string) => {
    const unified = kangxiRadicalToCjkRadical(char);
    return unified == null
      ? `${char} -> ???`
      : `${char} (${char.codePointAt(0)?.toString(16)}) -> ${unified} (${unified.codePointAt(0)?.toString(16)})`;
  };
}

function isCjkUnifiedIdeograph(char: string): boolean {
  const codePoint = char.codePointAt(0);

  return (
    codePoint != null &&
    // CJK Unified Ideographs U+4E00 to U+9FFF
    ((codePoint >= 0x4e_00 && codePoint <= 0x9f_ff) ||
      // CJK Unified Ideographs Extension A U+3400 to U+4DBF
      (codePoint >= 0x34_00 && codePoint <= 0x4d_bf) ||
      // CJK Unified Ideographs Extension B U+20000 to U+2A6DF
      (codePoint >= 0x2_00_00 && codePoint <= 0x2_a6_df) ||
      // CJK Unified Ideographs Extension F U+2CEB0 to U+2EBEF
      (codePoint >= 0x2_ce_b0 && codePoint <= 0x2_eb_ef))
  );
}

function isNotCjkUnifiedIdeograph(char: string): boolean {
  return !isCjkUnifiedIdeograph(char);
}

async function loadKangxiRadicalToCjkRadical(): Promise<
  (kangxi: string) => string | undefined
> {
  const { EquivalentUnifiedIdeograph } = await import(
    `ucd-full/EquivalentUnifiedIdeograph.json`
  );
  return (kangxi: string): string | undefined => {
    const xCodePoint = kangxi.codePointAt(0)!;

    const newCodePoint = EquivalentUnifiedIdeograph.find((rule) => {
      const minHex = rule.range[0]!;
      const maxHex = rule.range[1] ?? rule.range[0]!;

      const min = Number.parseInt(minHex, 16);
      const max = Number.parseInt(maxHex, 16);

      return xCodePoint >= min && xCodePoint <= max;
    })?.unified;

    if (newCodePoint != null) {
      return String.fromCodePoint(Number.parseInt(newCodePoint, 16));
    }
  };
}

describe(`hanziFromHanziOrHanziWord suite`, async () => {
  test(`supports hanzi word`, () => {
    expect(hanziFromHanziOrHanziWord(`你好:hello`)).toEqual(`你好`);
  });

  test(`supports hanzi`, () => {
    expect(hanziFromHanziOrHanziWord(汉`你好`)).toEqual(`你好`);
  });
});

describe(`upsertHanziWordMeaning suite`, async () => {
  function helloDict(): DictionaryJsonMutable {
    const dict: DictionaryJsonMutable = new Map([
      [
        `你好:hello`,
        {
          gloss: [`hello`],
          pinyin: [拼音`ni hao`],
          pos: PartOfSpeech.Interjection,
        },
      ],
    ]);
    return dict;
  }

  test(`can update pinyin`, async () => {
    const dict = helloDict();

    upsertHanziWordMeaning(dict, `你好:hello`, {
      pinyin: [拼音`nǐ hǎo`],
    });

    expect(dict.get(`你好:hello`)).toEqual({
      gloss: [`hello`],
      pinyin: [拼音`nǐ hǎo`],
      pos: PartOfSpeech.Interjection,
    });
  });
});

describe(`getIsStructuralHanzi suite`, () => {
  test(`fixtures`, async () => {
    const isStructuralHanzi = await getIsStructuralHanzi();

    expect(isStructuralHanzi(汉字`丿`)).toBe(true);
    expect(isStructuralHanzi(汉字`八`)).toBe(false);
  });
});

describe(`oneUnitPinyinListOrNull suite`, () => {
  test.for([
    [undefined, null],
    [null, null],
    [[], null],
    [[`nīhǎo`], null],
    [[拼音`nī hǎo`], null],
    [[拼音`nī`], `nī`],
    [[拼音`hǎo`], `hǎo`],
  ] as [readonly PinyinText[] | null | undefined, string | null][])(
    `%s → %s`,
    ([input, expected]) => {
      expect(oneUnitPinyinListOrNull(input)).toBe(expected);
    },
  );
});

describe(`oneUnitPinyinOrNull suite`, () => {
  const meaning: HanziWordMeaning = {
    gloss: [`test`],
  };

  test.for([
    [meaning, null],
    [{ ...meaning, pinyin: [] }, null],
    [{ ...meaning, pinyin: [`nīhǎo`] }, null],
    [{ ...meaning, pinyin: [`nī hǎo`] }, null],
    [{ ...meaning, pinyin: [`nī hǎo`] }, null],
    [{ ...meaning, pinyin: [`nī`] }, `nī`],
    [{ ...meaning, pinyin: [`hǎo`] }, `hǎo`],
  ] as [HanziWordMeaning, string | null][])(`%s → %s`, ([input, expected]) => {
    expect(oneUnitPinyinOrNull(input)).toBe(expected);
  });
});

describe(`lookupPinyinUnit suite`, async () => {
  test(`returns array of HanziCharacters for a given PinyinUnit`, async () => {
    const dict = await loadDictionary();

    // Common pinyin unit 'ma' should have matches
    const maResults = dict.lookupPinyinUnit(`ma` as PinyinUnit);
    expect(Array.isArray(maResults)).toBe(true);
    expect(maResults.length).toBeGreaterThan(0);
  });

  test(`returns empty array for pinyin units with no matches`, async () => {
    const dict = await loadDictionary();

    // Using a very unlikely pinyin unit combination
    const results = dict.lookupPinyinUnit(`zz` as PinyinUnit);
    expect(results).toEqual([]);
  });

  test(`returns unique HanziCharacters (no duplicates)`, async () => {
    const dict = await loadDictionary();

    const results = dict.lookupPinyinUnit(`ma` as PinyinUnit);
    const uniqueResults = new Set(results);

    // All results should be unique
    expect(uniqueResults.size).toBe(results.length);
  });

  test(`returns valid HanziCharacters from dictionary`, async () => {
    const dict = await loadDictionary();
    const allDictionaryHanzi = new Set(
      dict.allHanziWords.flatMap((hanziWord) =>
        splitHanziText(hanziFromHanziWord(hanziWord)),
      ),
    );

    const results = dict.lookupPinyinUnit(`ma` as PinyinUnit);

    // All results should be valid hanzi characters from the dictionary
    for (const hanziChar of results) {
      expect(allDictionaryHanzi.has(hanziChar)).toBe(true);
    }
  });

  test(`matches pinyin units correctly across multi-character words`, async () => {
    const dict = await loadDictionary();

    // Test with 'ma' which should appear in multi-character words
    const maResults = dict.lookupPinyinUnit(`ma` as PinyinUnit);
    expect(maResults.length).toBeGreaterThan(0);

    // Verify that results contain single characters (not multi-character words)
    for (const char of maResults) {
      expect(char.length).toBe(1);
    }
  });

  test(`different pinyin units return different results`, async () => {
    const dict = await loadDictionary();

    const maResults = dict.lookupPinyinUnit(`ma` as PinyinUnit);
    const niResults = dict.lookupPinyinUnit(`ni` as PinyinUnit);

    // Results should be different sets
    const maSet = new Set(maResults);
    const niSet = new Set(niResults);

    // They should not be identical
    expect(
      maSet.size === niSet.size && maResults.length === niResults.length,
    ).not.toBe(true);
  });
});

describe(`parsePartOfSpeech suite`, () => {
  test.for([
    [`noun,名,N`, PartOfSpeech.Noun],
    [`pronoun,代,Pron,Det`, PartOfSpeech.Pronoun],
    [`numeral,数,Num`, PartOfSpeech.Numeral],
    [`measure word,measureWord,量,M,mw`, PartOfSpeech.MeasureWord],
    [`quantifier,数量词,q`, PartOfSpeech.Quantifier],
    [`verb,动,V`, PartOfSpeech.Verb],
    [`auxiliary,助动词,aux`, PartOfSpeech.Auxiliary],
    [`adjective,形,Adj,Vs`, PartOfSpeech.Adjective],
    [`adverb,副,Adv`, PartOfSpeech.Adverb],
    [`preposition,介,Prep`, PartOfSpeech.Preposition],
    [`conjunction,连,Conj`, PartOfSpeech.Conjunction],
    [`particle,助词,助,part,Ptc`, PartOfSpeech.Particle],
    [`onomatopoeia,拟声词,拟声,onom,pho`, PartOfSpeech.Onomatopoeia],
    [`interjection,叹,Int`, PartOfSpeech.Interjection],
    [`prefix,前缀,Prefix,pref,pre`, PartOfSpeech.Prefix],
    [`suffix,后缀,Suffix`, PartOfSpeech.Suffix],
    [`idiom,成语,Idm`, PartOfSpeech.Idiom],
    [`subject,主语,S`, PartOfSpeech.Subject],
    [`predicate,谓语,P`, PartOfSpeech.Predicate],
    [`object,宾语,O`, PartOfSpeech.Object],
    [`complement,补语,C`, PartOfSpeech.Complement],
    [`verb-object,动宾结构,VO`, PartOfSpeech.VerbObject],
    [`verb-complement,动补结构,VC`, PartOfSpeech.VerbComplement],
    [`verbal phrase,动词短语,VP`, PartOfSpeech.VerbalPhrase],
    [`adjective phrase,形容词短语,AP`, PartOfSpeech.AdjectivePhrase],
    [`radical`, undefined],
  ] as const)(`fixture: %s → %s`, ([input, expected]) => {
    for (const text of input.split(`,`)) {
      expect.soft(parsePartOfSpeech(text), `parsing ${text}`).toBe(expected);
    }
  });

  test(`rPartOfSpeech marshaled values`, () => {
    for (const pos of Object.values(PartOfSpeech)) {
      const marshaled = rPartOfSpeech().marshal(pos);
      expect(parsePartOfSpeech(marshaled), `parsing ${marshaled}`).toBe(pos);
    }
  });
});

describe(`shallowDecomposeHanziWord()`, async () => {
  function buildTestDict(
    dict: Record<HanziWord, HanziWordMeaning>,
  ): Dictionary {
    return buildDictionary(
      new Map(Object.entries(dict)) as DictionaryJson,
      new Map(),
    );
  }

  function withPinyin(
    result: ReturnType<typeof shallowDecomposeHanziWord>,
    dict: Dictionary,
  ): string[] {
    return result.map((x) => `${x} (${dict.lookupHanziWord(x)?.pinyin?.[0]})`);
  }

  test(`single-character words returns empty array`, async () => {
    const dict = await loadDictionary();
    expect(shallowDecomposeHanziWord(`行:walk`, dict)).toEqual([]);
  });

  test(`guesses based on pinyin when there's no explicit mapping 1`, () => {
    const dict = buildTestDict({
      [`人:person`]: { gloss: [`person`], pinyin: [拼音`rén`] },
      [`行:okay`]: { gloss: [`okay`], pinyin: [拼音`xíng`] },
      [`行:industry`]: { gloss: [`industry`], pinyin: [拼音`háng`] },
      [`行人:pedestrian`]: { gloss: [`pedestrian`], pinyin: [拼音`xíngrén`] },
    });

    expect(withPinyin(shallowDecomposeHanziWord(`行人:pedestrian`, dict), dict))
      .toMatchInlineSnapshot(`
        [
          "行:okay (xíng)",
          "人:person (rén)",
        ]
      `);
  });

  test(`guesses based on pinyin when there's no explicit mapping 2`, () => {
    const dict = buildTestDict({
      [`行:okay`]: { gloss: [`okay`], pinyin: [拼音`xíng`] },
      [`行:industry`]: { gloss: [`industry`], pinyin: [拼音`háng`] },
      [`业:profession`]: { gloss: [`profession`], pinyin: [拼音`yè`] },
      [`行业:industry`]: { gloss: [`industry`], pinyin: [拼音`hángyè`] },
    });

    expect(withPinyin(shallowDecomposeHanziWord(`行业:industry`, dict), dict))
      .toMatchInlineSnapshot(`
        [
          "行:industry (háng)",
          "业:profession (yè)",
        ]
      `);
  });

  test(`uses explicit character senses when available`, () => {
    const dict = buildTestDict({
      [`行:industry`]: { gloss: [`industry`], pinyin: [拼音`háng`] },
      [`行:explicit`]: { gloss: [`explicit`], pinyin: [拼音`e`] },
      [`业:profession`]: { gloss: [`profession`], pinyin: [拼音`yè`] },
      [`业:explicit`]: { gloss: [`explicit`], pinyin: [拼音`e`] },
      [`行业:industry`]: {
        gloss: [`industry`],
        pinyin: [拼音`hángyè`],
        charSenses: [`行:explicit`, `业:explicit`],
      },
    });

    expect(withPinyin(shallowDecomposeHanziWord(`行业:industry`, dict), dict))
      .toMatchInlineSnapshot(`
        [
          "行:explicit (e)",
          "业:explicit (e)",
        ]
      `);
  });

  test(`allows null in explicit character senses`, () => {
    const base = {
      [`行:industry`]: { gloss: [`industry`], pinyin: [拼音`háng`] },
      [`行:explicit`]: { gloss: [`explicit`], pinyin: [拼音`e`] },
      [`业:profession`]: { gloss: [`profession`], pinyin: [拼音`yè`] },
      [`业:explicit`]: { gloss: [`explicit`], pinyin: [拼音`e`] },
    };

    {
      const dict = buildTestDict({
        ...base,
        [`行业:industry`]: {
          gloss: [`industry`],
          pinyin: [拼音`hángyè`],
          charSenses: [null, `业:explicit`],
        },
      });

      expect(withPinyin(shallowDecomposeHanziWord(`行业:industry`, dict), dict))
        .toMatchInlineSnapshot(`
        [
          "行:industry (háng)",
          "业:explicit (e)",
        ]
      `);
    }

    {
      const dict = buildTestDict({
        ...base,
        [`行业:industry`]: {
          gloss: [`industry`],
          pinyin: [拼音`hángyè`],
          charSenses: [`行:explicit`, null],
        },
      });

      expect(withPinyin(shallowDecomposeHanziWord(`行业:industry`, dict), dict))
        .toMatchInlineSnapshot(`
        [
          "行:explicit (e)",
          "业:profession (yè)",
        ]
      `);
    }
  });
});

describe(`shallowDecomposeHanziCharacter()`, () => {
  test(`for single-character hanzi, returns the immediate decomposition`, async () => {
    const result = shallowDecomposeHanziCharacter(汉字`说`, [
      { hanzi: 汉字`说`, ids: `⿰言兑` as HanziIds },
      { hanzi: 汉字`兑`, ids: `丷` as HanziIds },
    ]);

    expect(result).toEqual([`言`, `兑`]);
  });
});

describe(`deepDecomposeHanzi() suite`, () => {
  test(`includes each starting character for multi-character input`, async () => {
    const result = deepDecomposeHanzi(汉`说讠`, []);

    expect(result).toEqual([`说`, `讠`]);
  });

  test(`includes the starting character for single-character input`, async () => {
    const result = deepDecomposeHanzi(汉`说`, []);

    expect(result).toEqual([`说`]);
  });

  test(`predicate applies to each starting character`, async () => {
    const result = deepDecomposeHanzi(
      汉`说讠`,
      [],
      (x): x is HanziCharacter => x === 汉`讠`,
    );

    expect(result).toEqual([`讠`]);
  });

  test(`supports multiple decompositions for a single hanzi`, async () => {
    const result = deepDecomposeHanzi(汉`说讠`, [
      { hanzi: 汉字`说`, ids: `⿰言兑` as HanziIds },
    ]);

    expect(result).toEqual([`说`, `讠`, `言`, `兑`]);
  });

  test(`deduplicates leafs`, async () => {
    const result = deepDecomposeHanzi(汉`说讠`, [
      { hanzi: 汉字`说`, ids: `⿰言讠` as HanziIds },
    ]);

    expect(result).toEqual([`说`, `讠`, `言`]);
  });

  test(`supports mapping results`, async () => {
    const result = deepDecomposeHanzi(汉`说讠`, [
      { hanzi: 汉字`说`, ids: `⿰言兑` as HanziIds },
    ]);

    expect(result).toEqual([`说`, `讠`, `言`, `兑`]);
  });
});

describe(`deepDecomposeHanziWithStrokeSpecs() suite`, () => {
  test(`does not include the starting character`, async () => {
    const result = deepDecomposeHanziWithStrokeSpecs(汉字`说`, []);

    expect(result).toEqual([]);
  });

  test(`decomposes one level with two children`, async () => {
    const result = deepDecomposeHanziWithStrokeSpecs(汉字`说`, [
      {
        hanzi: 汉字`说`,
        ids: `⿰言兑` as HanziIds,
        strokeSpecs: [`0,1`, `2,3`] as StrokeSpecString[],
      },
    ]);

    expect(result).toMatchInlineSnapshot(`
      [
        {
          "hanzi": "言",
          "strokeSpec": "0,1",
        },
        {
          "hanzi": "兑",
          "strokeSpec": "2,3",
        },
      ]
    `);
  });

  test(`decomposes two levels`, async () => {
    const result = deepDecomposeHanziWithStrokeSpecs(汉字`说`, [
      {
        hanzi: 汉字`说`,
        ids: `兑` as HanziIds,
        strokeSpecs: [`2-8`] as StrokeSpecString[],
      },
      {
        hanzi: 汉字`兑`,
        ids: `丷` as HanziIds,
        strokeSpecs: [`0-1`] as StrokeSpecString[],
      },
    ]);

    expect(result).toMatchInlineSnapshot(`
      [
        {
          "hanzi": "兑",
          "strokeSpec": "2-8",
        },
        {
          "hanzi": "丷",
          "strokeSpec": "2,3",
        },
      ]
    `);
  });

  test(`skips stroke count placeholder characters at first level`, async () => {
    const result = deepDecomposeHanziWithStrokeSpecs(汉字`说`, [
      {
        hanzi: 汉字`说`,
        ids: `①` as HanziIds,
        strokeSpecs: [`0`] as StrokeSpecString[],
      },
    ]);

    expect(result).toMatchInlineSnapshot(`[]`);
  });

  test(`skips stroke count placeholder characters at second level`, async () => {
    const result = deepDecomposeHanziWithStrokeSpecs(汉字`说`, [
      {
        hanzi: 汉字`说`,
        ids: `兑` as HanziIds,
        strokeSpecs: [`2-8`] as StrokeSpecString[],
      },
      {
        hanzi: 汉字`兑`,
        ids: `①` as HanziIds,
        strokeSpecs: [`0`] as StrokeSpecString[],
      },
    ]);

    expect(result).toMatchInlineSnapshot(`
      [
        {
          "hanzi": "兑",
          "strokeSpec": "2-8",
        },
      ]
    `);
  });

  test(`includes multiple instances of the same component with differing strokeSpec`, async () => {
    const result = deepDecomposeHanziWithStrokeSpecs(汉字`说`, [
      {
        hanzi: 汉字`说`,
        ids: `⿰㇀㇀` as HanziIds,
        strokeSpecs: [`0`, `1`] as StrokeSpecString[],
      },
    ]);

    expect(result).toMatchInlineSnapshot(`
      [
        {
          "hanzi": "㇀",
          "strokeSpec": "0",
        },
        {
          "hanzi": "㇀",
          "strokeSpec": "1",
        },
      ]
    `);
  });

  test(`deduplicates multiple instances of the same component with the same strokeSpec`, async () => {
    const result = deepDecomposeHanziWithStrokeSpecs(汉字`说`, [
      {
        hanzi: 汉字`说`,
        ids: `㇀` as HanziIds,
        strokeSpecs: [`0`] as StrokeSpecString[],
      },
      {
        hanzi: 汉字`说`,
        ids: `㇀` as HanziIds,
        strokeSpecs: [`0`] as StrokeSpecString[],
      },
    ]);

    expect(result).toMatchInlineSnapshot(`
      [
        {
          "hanzi": "㇀",
          "strokeSpec": "0",
        },
      ]
    `);
  });

  test(`supports complex slices only for shallow decomposition`, () => {
    const result = deepDecomposeHanziWithStrokeSpecs(汉字`兑`, [
      {
        hanzi: 汉字`兑`,
        ids: `⿱丷兄` as HanziIds,
        strokeSpecs: [
          `0[:10%],1` as StrokeSpecString,
          `2-6` as StrokeSpecString,
        ],
      },
      {
        hanzi: 汉字`兄`,
        ids: `儿` as HanziIds,
        strokeSpecs: [`0[:20%],1` as StrokeSpecString],
      },
      {
        hanzi: 汉字`丷`,
        ids: `㇀` as HanziIds,
        strokeSpecs: [`0` as StrokeSpecString],
      },
    ]);

    expect(result).toMatchInlineSnapshot(`
      [
        {
          "hanzi": "丷",
          "strokeSpec": "0[:10%],1",
        },
        {
          "hanzi": "兄",
          "strokeSpec": "2-6",
        },
        {
          "hanzi": "㇀",
          "strokeSpec": "0[:10%]",
        },
      ]
    `);
  });

  test(`propagates shallow and recursive decomposition stroke variance`, () => {
    const result = deepDecomposeHanziWithStrokeSpecs(汉字`两`, [
      {
        hanzi: 汉字`两`,
        ids: `⿱一⿻从冂` as HanziIds,
        strokeSpecs: [`0`, `3-6`, `1,2`] as StrokeSpecString[],
        variantStrokeSpecs: [null, `6` as StrokeSpecString, null],
      },
      {
        hanzi: 汉字`从`,
        ids: `⿰人人` as HanziIds,
        strokeSpecs: [`0,1`, `2,3`] as StrokeSpecString[],
        variantStrokeSpecs: [`1` as StrokeSpecString, null],
      },
    ]);

    expect(result).toEqual([
      {
        hanzi: `一`,
        strokeSpec: `0`,
      },
      {
        hanzi: `从`,
        strokeSpec: `3-6`,
        variantStrokeSpec: `6`,
      },
      {
        hanzi: `冂`,
        strokeSpec: `1,2`,
      },
      {
        hanzi: `人`,
        strokeSpec: `3,4`,
        variantStrokeSpec: `4`,
      },
      {
        hanzi: `人`,
        strokeSpec: `5,6`,
        variantStrokeSpec: `6`,
      },
    ]);
  });
});

describe(`character.json files`, async () => {
  const characterStrokeSvgsDir = path.join(
    projectRoot,
    `public`,
    `raw`,
    `svgs`,
  );

  const getCharacterJson = memoize1(
    (character: string): CharacterJson | undefined => {
      const filePath = path.join(wikiDir, character, `character.json`);
      if (existsSync(filePath)) {
        try {
          const json = JSON.parse(readFileSync(filePath, `utf-8`)) as unknown;
          return characterJsonSchema.parse(json);
        } catch (error) {
          throw new Error(`failed to read and parse ${filePath}`, {
            cause: error,
          });
        }
      }
    },
  );
  const characterFiles = await glob(path.join(wikiDir, `*/`)).then((dirPaths) =>
    dirPaths.flatMap((dirPath) => {
      const character = path.basename(dirPath) as HanziText;
      const filePath = path.join(wikiDir, character, `character.json`);
      return isHanziCharacter(character)
        ? ([
            {
              character,
              characterJson: nonNullable(getCharacterJson(character)),
              filePath,
            },
          ] as const)
        : [];
    }),
  );
  expect(characterFiles.length).toBeGreaterThan(0);
  const isComponentFormHanzi = await getIsComponentFormHanzi();

  test(`visually similar characters have median stroke data`, () => {
    for (const { character, characterJson, filePath } of characterFiles) {
      const visuallySimilar = characterJson.visuallySimilar ?? [];
      expect(
        new Set(visuallySimilar).size,
        `${filePath} visuallySimilar should not contain duplicates`,
      ).toBe(visuallySimilar.length);
      expect(
        visuallySimilar,
        `${filePath} should not list itself as visually similar`,
      ).not.toContain(character);

      for (const similarCharacter of visuallySimilar) {
        const similarCharacterJson = getCharacterJson(similarCharacter);
        expect(
          similarCharacterJson?.svg.medians?.length ?? 0,
          `${similarCharacter} needs median stroke data for contrastive grading`,
        ).toBeGreaterThan(0);
      }
    }
  });

  test(`visually similar characters are reciprocally defined`, () => {
    for (const { character, characterJson, filePath } of characterFiles) {
      for (const similarCharacter of characterJson.visuallySimilar ?? []) {
        expect(
          getCharacterJson(similarCharacter)?.visuallySimilar,
          `${filePath} lists ${similarCharacter} as visually similar, so ${similarCharacter}/character.json should list ${character}`,
        ).toContain(character);
      }
    }
  });

  test(`𠮛 is used instead of ⿱一口 in decompositions`, async () => {
    const specs: [pattern: string, replacement: string, ignored: string[]][] = [
      [`⿱一口`, `𠮛`, [`事`]],
    ];

    for (const [pattern, replacement, ignored] of specs) {
      let transform;

      if (pattern.startsWith(`⿱`)) {
        transform = makeVerticalMergeCharacterIdsTransform(
          pattern[1]!,
          pattern[2]!,
          replacement,
        );
      }

      invariant(transform != null, `unable to parse transform for ${pattern}`);

      for (const { character, characterJson } of characterFiles) {
        if (character === replacement || ignored.includes(character)) {
          continue;
        }

        if (characterJson.decompositions != null) {
          for (const ids of Object.keys(characterJson.decompositions)) {
            const x = parseIds(ids);
            const x2 = idsApplyTransforms(x, [transform]);

            const xString = idsNodeToString(x, (x) => x);
            const x2String = idsNodeToString(x2, (x) => x);
            expect
              .soft(x2String, `${character} normalized form`)
              .toEqual(xString);
          }
        }
      }
    }
  });

  test(`characters in the dictionary with 5+ strokes have decompositions`, async () => {
    const atomicCharacters = new Set([
      `非`,
      `臣`,
      `襾`,
      `舟`,
      `母`,
      `𩰋`,
      `𡗗`,
      `年`,
      `耳`,
    ]);
    const dictionary = await loadDictionary();
    const charactersToCheck = await buildCharactersToCheck();

    for (const { character, characterJson, filePath } of characterFiles) {
      if (!charactersToCheck.has(character)) {
        continue;
      }
      const meanings = dictionary.lookupHanzi(character);
      const svgStrokeCount = characterStrokeCount(characterJson);
      if (
        svgStrokeCount <= 4 ||
        meanings.length === 0 ||
        isComponentFormHanzi(character) ||
        characterJson.simplifiedForm != null ||
        atomicCharacters.has(character) ||
        (characterJson.curriculumMeanings == null &&
          characterJson.decompositions == null)
      ) {
        continue;
      }

      expect
        .soft(characterJson, `${filePath} to have mnemonic`)
        .toHaveProperty(`mnemonic`);
      expect
        .soft(characterJson.mnemonic, `${filePath} to have mnemonic`)
        .toBeDefined();

      expect(
        Object.keys(characterJson.decompositions ?? {}).length,
        `${filePath} has at least one decomposition`,
      ).toBeGreaterThan(0);
    }
  });

  test(`decomposition strokes conformance`, async () => {
    for (const { character, characterJson } of characterFiles) {
      if (
        characterJson.decompositions != null &&
        Array.isArray(characterJson.svg.strokes)
      ) {
        for (const [ids, strokeSpecs] of Object.entries(
          characterJson.decompositions,
        )) {
          expect
            .soft(strokeSpecs.length, `${character} IDS: ${ids}`)
            .toBeGreaterThan(0);
        }
      }
    }
  });

  test(`decomposition stroke specs are not empty`, () => {
    for (const { character, characterJson, filePath } of characterFiles) {
      for (const [ids, strokeSpecs] of Object.entries(
        characterJson.decompositions ?? {},
      )) {
        for (const [i, strokeSpec] of strokeSpecs.entries()) {
          expect
            .soft(
              strokeSpec,
              `${filePath} ${character} IDS: ${ids} strokeSpec ${i}`,
            )
            .not.toBe(``);
        }
      }
    }
  });

  test(`.mnemonic.decomposition reference exists in .decompositions`, async () => {
    for (const { characterJson, filePath } of characterFiles) {
      if (characterJson.mnemonic?.decomposition == null) {
        continue;
      }

      expect
        .soft(Object.keys(characterJson.decompositions ?? {}), `${filePath}`)
        .toContain(characterJson.mnemonic.decomposition);
    }
  });

  test(`decompositions don't reference the current character causing infinite loops`, async () => {
    for (const { character, characterJson, filePath } of characterFiles) {
      if (characterJson.decompositions != null) {
        for (const ids of Object.keys(characterJson.decompositions)) {
          const leafs = [...walkIdsNodeLeafs(parseIds(ids))];
          expect
            .soft(leafs, `${filePath} IDS: ${ids}`)
            .not.toContain(character);
        }
      }
    }
  });

  test(`stroke medians conformance`, async () => {
    for (const { character, characterJson } of characterFiles) {
      if (characterJson.svg.medians == null) {
        continue;
      }

      expect
        .soft(
          Array.isArray(characterJson.svg.strokes),
          `${character} medians require SVG strokes`,
        )
        .toBe(true);
      if (!Array.isArray(characterJson.svg.strokes)) {
        continue;
      }

      expect
        .soft(
          characterJson.svg.medians.length,
          `${character} medians length must match strokes length`,
        )
        .toBe(characterJson.svg.strokes.length);

      for (const [i, medianPath] of characterJson.svg.medians.entries()) {
        const totalLength = SVGPathCommander.getTotalLength(medianPath);
        expect
          .soft(
            Number.isFinite(totalLength) && totalLength > 0,
            `${character} median ${i} should be a valid non-empty SVG path`,
          )
          .toBe(true);
      }
    }
  });

  test(`strokeTypes conformance`, () => {
    for (const { character, characterJson } of characterFiles) {
      const strokeTypes = parseHanziStrokeTypes(characterJson.strokeTypes);

      expect
        .soft(
          Array.isArray(characterJson.svg.strokes),
          `${character} strokeTypes require SVG strokes`,
        )
        .toBe(true);
      if (Array.isArray(characterJson.svg.strokes)) {
        expect
          .soft(
            strokeTypes.length,
            `${character} strokeTypes length must match strokes length`,
          )
          .toBe(characterJson.svg.strokes.length);
      }

      expect
        .soft(
          characterJson.svg.medians != null,
          `${character} strokeTypes require SVG medians`,
        )
        .toBe(true);
      if (characterJson.svg.medians != null) {
        expect
          .soft(
            strokeTypes.length,
            `${character} strokeTypes length must match medians length`,
          )
          .toBe(characterJson.svg.medians.length);

        const pairCount = Math.min(
          strokeTypes.length,
          characterJson.svg.medians.length,
        );
        for (let i = 0; i < pairCount; i += 1) {
          const strokeType = strokeTypes[i];
          const medianPath = characterJson.svg.medians[i];
          if (strokeType == null || medianPath == null) {
            continue;
          }
          const verification = verifyStrokeTypeAgainstMedian(
            strokeType,
            parseMedianPolyline(medianPath),
          );
          expect
            .soft(
              verification.ok,
              `${character}[${i}] strokeType "${strokeType}" failed median verification: ${verification.ok ? `` : verification.reason}`,
            )
            .toBe(true);
        }
      }
    }
  });

  test(`strokeTypes is populated from cnchar`, async () => {
    const cncharOrders = loadCncharStrokeOrderJian();

    for (const { character, characterJson, filePath } of characterFiles) {
      if (
        !Array.isArray(characterJson.svg.strokes) ||
        characterJson.svg.medians == null ||
        characterJson.svg.medians.length === 0
      ) {
        continue;
      }

      const cncharOrder = cncharOrders[character];
      if (cncharOrder == null) {
        continue;
      }

      const result = resolveAndVerifyCharacterStrokeTypes(
        cncharOrder,
        characterJson.svg.medians,
      );
      expect
        .soft(
          result.ok,
          `${character} cnchar stroke order failed: ${result.ok ? `` : result.reason}`,
        )
        .toBe(true);
      if (!result.ok) {
        continue;
      }

      const expected: CharacterJson = {
        ...characterJson,
        strokeTypes: formatHanziStrokeTypes(result.strokeTypes),
      };
      await expect.soft(expected).toMatchJsonFileSnapshot(filePath);
    }
  });

  function* walkIdsLeafsWithTransforms(
    node: IdsNode<string>,
    state?: { flipX: boolean; rotate180: boolean },
  ): Generator<{ leaf: string; flipX: boolean; rotate180: boolean }> {
    const resolvedState = state ?? { flipX: false, rotate180: false };
    if (!Array.isArray(node)) {
      yield { leaf: node, ...resolvedState };
      return;
    }

    if (node[0] === IdsOperator.HorizontalReflection) {
      yield* walkIdsLeafsWithTransforms(node[1], {
        ...resolvedState,
        flipX: !resolvedState.flipX,
      });
      return;
    }

    if (node[0] === IdsOperator.Rotation) {
      yield* walkIdsLeafsWithTransforms(node[1], {
        ...resolvedState,
        rotate180: !resolvedState.rotate180,
      });
      return;
    }

    for (let index = 1; index < node.length; index++) {
      const child = node[index];
      if (child != null) {
        yield* walkIdsLeafsWithTransforms(child, resolvedState);
      }
    }
  }

  test.skipIf(isCi)(
    `decomposition stroke specs match component median shapes`,
    { timeout: 120_000 },
    async () => {
      const mismatchThreshold = 0.72;
      const allowedShapeMismatches = new Set([
        // Flat top pie (平撇) compared against steeper ㇒ median
        `系 ⿱㇒糸 ㇒ 0`,
        `禾 ⿱㇒木 ㇒ 0`,
        `戶 ⿱㇒尸 ㇒ 0`,
        `币 ⿱㇒巾 ㇒ 0`,
        `乎 ⿻㇒⿻②丷 ㇒ 0`,
        `釆 ⿱㇒米 ㇒ 0`,
        `乑 ⿱㇒⑤ ㇒ 0`,
        // Calligraphic / positional shape variations
        `页 ⿱丆贝 丆 0,1`,
        `事 ⿻⿳一口彐亅 彐 4-6`,
        `夋 ⿳厶八夂 八 2,3`,
        `办 ⿻力八 八 2,3`,
        `爷 ⿱父卩 卩 4,5`,
        `从 ⿰人人 人 0,1`,
        `桌 ⿱⺊杲 ⺊ 0,1`,
        `豸 ⿱爫犭 爫 0-3`,
        // Structural / stroke-drawing approximations
        `艮 ⿱日③ 日 0-3`,
        `臼 ⿰⿾彐彐 彐 0-2`,
      ]);
      const matchedAllowlistKeys = new Set<string>();
      const mismatches: string[] = [];

      for (const { character, characterJson, filePath } of characterFiles) {
        if (
          !Array.isArray(characterJson.svg.medians) ||
          characterJson.svg.medians.length === 0
        ) {
          continue;
        }

        for (const [ids, strokeSpecs] of Object.entries(
          characterJson.decompositions ?? {},
        )) {
          let leafIndex = -1;
          for (const { leaf, flipX, rotate180 } of walkIdsLeafsWithTransforms(
            parseIds(ids),
          )) {
            leafIndex++;
            if (!isHanziCharacter(leaf as HanziText)) {
              continue;
            }
            const componentJson = getCharacterJson(leaf);
            const strokeSpecText = strokeSpecs[leafIndex];
            if (
              componentJson == null ||
              !Array.isArray(componentJson.svg.medians) ||
              componentJson.svg.medians.length === 0 ||
              strokeSpecText == null ||
              strokeSpecText === ``
            ) {
              continue;
            }

            const flattenedSpec = flattenStrokeSpecRanges(
              parseStrokeSpec(strokeSpecText),
            );
            const targetStrokeIndexes: number[] = [];
            let isWholeStrokeSpec = true;
            for (const atoms of flattenedSpec) {
              for (const atom of atoms) {
                if (
                  atom.kind !== `slice` ||
                  atom.from != null ||
                  atom.to != null
                ) {
                  isWholeStrokeSpec = false;
                  break;
                }
                targetStrokeIndexes.push(atom.stroke);
              }
              if (!isWholeStrokeSpec) {
                break;
              }
            }

            if (!isWholeStrokeSpec) {
              continue;
            }
            const overrideStrokeCount =
              characterJson.strokeCountOverrides?.[ids as HanziIds]?.[
                leafIndex
              ];
            if (overrideStrokeCount != null) {
              if (targetStrokeIndexes.length !== overrideStrokeCount) {
                mismatches.push(
                  `${filePath} IDS ${ids} component ${leaf} strokeSpec ${strokeSpecText}: stroke-count mismatch target=${targetStrokeIndexes.length} override=${overrideStrokeCount}`,
                );
              }
              continue;
            }
            if (
              targetStrokeIndexes.length !== componentJson.svg.medians.length
            ) {
              mismatches.push(
                `${filePath} IDS ${ids} component ${leaf} strokeSpec ${strokeSpecText}: stroke-count mismatch target=${targetStrokeIndexes.length} component=${componentJson.svg.medians.length}`,
              );
              continue;
            }

            const targetMedians = targetStrokeIndexes.map(
              (strokeIndex) => characterJson.svg.medians?.[strokeIndex],
            );
            if (targetMedians.some((median) => median == null)) {
              mismatches.push(
                `${filePath} IDS ${ids} component ${leaf} strokeSpec ${strokeSpecText}: out-of-range stroke index (max=${characterJson.svg.medians.length - 1})`,
              );
              continue;
            }

            const targetStrokes = targetMedians.map((median) =>
              extractReferenceStrokeSegment(median!, 0, 1).map((point) => ({
                x: (flipX ? -point.x : point.x) * (rotate180 ? -1 : 1),
                y: rotate180 ? -point.y : point.y,
              })),
            );
            if (targetStrokes.some((stroke) => stroke.length === 0)) {
              continue;
            }

            const grade = gradeCharacterShape(
              targetStrokes,
              componentJson.svg.medians,
              {},
              32,
            );
            if (grade.shapeSimilarity < mismatchThreshold) {
              const allowlistKey = `${character} ${ids} ${leaf} ${strokeSpecText}`;
              if (allowedShapeMismatches.has(allowlistKey)) {
                matchedAllowlistKeys.add(allowlistKey);
              } else {
                mismatches.push(
                  `${filePath} IDS ${ids} component ${leaf} strokeSpec ${strokeSpecText}: ${grade.shapeSimilarity}`,
                );
              }
            }
          }
        }
      }

      expect(
        mismatches,
        `unexpected decomposition median shape mismatches`,
      ).toEqual([]);
      expect(
        [...allowedShapeMismatches].filter(
          (key) => !matchedAllowlistKeys.has(key),
        ),
        `stale entries in allowedShapeMismatches`,
      ).toEqual([]);
    },
  );

  test(`decomposition stroke specs are normalized`, async () => {
    for (const { characterJson, filePath } of characterFiles) {
      if (characterJson.decompositions) {
        const expected = {
          ...characterJson,
          decompositions: Object.fromEntries(
            Object.entries(characterJson.decompositions).map(
              ([ids, strokeSpecs]) => [
                ids,
                strokeSpecs.map(normalizeStrokeSpec),
              ],
            ),
          ),
        };

        await expect.soft(expected).toMatchJsonFileSnapshot(filePath);
      }
    }
  });

  test.skip(`mnemonic decomposition IDS does not use invalid "hanzi" strings`, async () => {
    const bannedCharacters = new Set();

    // Don't allow IDS combining characters or circled numbers (meaning "unknown N stroke character").
    for (const char of `⿰|⿱|⿲|⿳|⿴|⿵|⿶|⿷|⿼|⿸|⿹|⿺|⿽|⿻|⿾|⿿|①|②|③|④|⑤|⑥|⑦|⑧|⑨|⑩|⑪|⑫|⑬|⑭|⑮|⑯|⑰|⑱|⑲|⑳`.split(
      `|`,
    )) {
      bannedCharacters.add(char);
    }

    // Other characters
    for (const char of [
      `\uD840 \uD841 \uD842 \uD843 \uD845 \uD846 \uD847 \uD848 \uD84E \uD853 \uD856 \uD858 \uD85A \uD85D \uD85F \uD86A`,
      `\uD86C \uD86D \uD86E \uD86F \uD871 \uD875 \uD876 \uD877 \uDC20 \uDC60 \uDC8B \uDCB8 \uDCFB \uDD3C \uDD44 \uDD9D`,
      `\uDDBC \uDDD7 \uDDE6 \uDE04 \uDE27 \uDE60 \uDED3 \uDED4 \uDED7 \uDF4C \uDFA6 \uDFB7 \uDFE8`,
    ].flatMap((x) => x.split(/\s+/gu))) {
      bannedCharacters.add(char);
    }

    const charactersToCheck = await buildCharactersToCheck();
    for (const { character, characterJson, filePath } of characterFiles) {
      if (charactersToCheck.has(character)) {
        const ids = characterJson.mnemonic?.decomposition;
        if (ids) {
          for (const leaf of walkIdsNodeLeafs(
            parseIds(ids) as IdsNode<HanziCharacter>,
          )) {
            if (characterJson.mnemonic?.components?.[leaf]?.label != null) {
              // If there's a label defined for the component, then it's okay to
              // use it in the mnemonic decomposition, even if it's a banned
              // character.
              continue;
            }
            expect
              .soft(bannedCharacters, `${filePath} IDS: ${ids} leaf: ${leaf}`)
              .not.toContain(leaf);
          }
        }
      }
    }
  });

  test(`number of mnemonic hints matches number of meanings for hanzi`, async () => {
    const dictionary = await loadDictionary();

    for (const { character, characterJson } of characterFiles) {
      if (characterJson.mnemonic?.hints) {
        const hanziWordMeanings = dictionary.lookupHanzi(character);

        const hintsCount = characterJson.mnemonic.hints.length;
        const meaningsCount = hanziWordMeanings.length;

        expect
          .soft(
            hintsCount,
            `${character} has ${hintsCount} mnemonic hints but ${meaningsCount} meanings in dictionary`,
          )
          .toBe(meaningsCount);
      }
    }
  });

  test(`all mnemonic hint meaningKeys are valid dictionary entries`, async () => {
    const dictionary = await loadDictionary();

    for (const { character, characterJson } of characterFiles) {
      if (characterJson.mnemonic?.hints) {
        for (const hint of characterJson.mnemonic.hints) {
          const hanziWord = buildHanziWord(character, hint.meaningKey);
          expect
            .soft(
              dictionary.lookupHanziWord(hanziWord),
              `${character} has mnemonic hint with meaningKey "${hint.meaningKey}" but no dictionary entry for ${hanziWord}`,
            )
            .not.toBeNull();
        }
      }
    }
  });

  test(`all strokes are covered by decompositions`, () => {
    for (const { characterJson, filePath } of characterFiles) {
      if (
        characterJson.decompositions == null ||
        Object.keys(characterJson.decompositions).length === 0
      ) {
        continue;
      }

      const decompositionEntries = Object.entries(characterJson.decompositions);
      const totalStrokes = characterStrokeCount(characterJson);

      for (const [ids, strokeSpecs] of decompositionEntries) {
        const coveredStrokes = new Set<number>();
        const processStrokeSpecAtom = (atom: StrokeSpecAtom) => {
          switch (atom.kind) {
            case `range`: {
              for (let i = atom.start; i <= atom.end; i++) {
                coveredStrokes.add(i);
              }
              break;
            }
            case `slice`: {
              coveredStrokes.add(atom.stroke);
              break;
            }
          }
        };

        for (const strokeSpec of strokeSpecs) {
          for (const item of parseStrokeSpec(strokeSpec)) {
            for (const atom of item) {
              processStrokeSpecAtom(atom);
            }
          }
        }

        for (const strokeIndex of coveredStrokes) {
          expect
            .soft(
              strokeIndex >= 0 && strokeIndex < totalStrokes,
              `${filePath} IDS ${ids} references out-of-range stroke ${strokeIndex} (total=${totalStrokes})`,
            )
            .toBe(true);
        }

        const isCompoundIds = Array.isArray(parseIds(ids));
        const isOnlyDecomposition = decompositionEntries.length === 1;
        const isMnemonicDecomposition =
          characterJson.mnemonic?.decomposition === ids;

        if (isCompoundIds || isOnlyDecomposition || isMnemonicDecomposition) {
          for (let strokeIndex = 0; strokeIndex < totalStrokes; strokeIndex++) {
            expect
              .soft(
                coveredStrokes.has(strokeIndex),
                `${filePath} IDS ${ids} does not cover stroke ${strokeIndex}`,
              )
              .toBe(true);
          }
        }
      }
    }
  });

  test(`decomposition strokes match the hanzi stroke count`, async () => {
    for (const { characterJson, filePath } of characterFiles) {
      if (characterJson.strokeCountOverrides != null) {
        for (const [ids, overrides] of Object.entries(
          characterJson.strokeCountOverrides,
        )) {
          expect
            .soft(
              Object.keys(characterJson.decompositions ?? {}),
              `${filePath} strokeCountOverrides key ${ids}`,
            )
            .toContain(ids);
          expect
            .soft(
              overrides.length,
              `${filePath} strokeCountOverrides ${ids} length`,
            )
            .toBe([...walkIdsNodeLeafs(parseIds(ids))].length);
        }
      }

      if (
        characterJson.decompositions &&
        characterJson.isStructural !== true &&
        characterJson.componentFormOf == null
      ) {
        for (const [ids, strokeSpecs] of Object.entries(
          characterJson.decompositions,
        )) {
          let i = -1;
          for (const leaf of walkIdsNodeLeafs(parseIds(ids))) {
            i++;

            const hanziData = getCharacterJson(leaf);
            if (hanziData == null) {
              continue;
            }
            if (Array.isArray(hanziData.svg.strokes)) {
              const strokeSpecText = strokeSpecs[i];
              if (strokeSpecText == null || strokeSpecText === ``) {
                continue;
              }
              const strokeSpec = flattenStrokeSpecRanges(
                parseStrokeSpec(strokeSpecText),
              );

              const explicitOverride =
                characterJson.strokeCountOverrides?.[ids as HanziIds]?.[i];
              const defaultCount = hanziData.svg.strokes.length;
              if (explicitOverride != null) {
                expect
                  .soft(
                    explicitOverride,
                    `${filePath} IDS ${ids} (${leaf}) redundant strokeCountOverrides entry`,
                  )
                  .not.toBe(defaultCount);
              }

              expect
                .soft(
                  strokeSpec.length,
                  `${filePath} IDS ${ids} (${leaf}) stroke count`,
                )
                .toEqual(explicitOverride ?? defaultCount);
            }
          }
        }
      }
    }
  });

  test(`decompositionStrokeVariance conformance`, () => {
    for (const { characterJson, filePath } of characterFiles) {
      if (characterJson.decompositionStrokeVariance != null) {
        const decompositionKeys = Object.keys(
          characterJson.decompositions ?? {},
        );
        for (const [ids, varianceSpecs] of Object.entries(
          characterJson.decompositionStrokeVariance,
        )) {
          expect
            .soft(
              decompositionKeys,
              `${filePath} decompositionStrokeVariance key ${ids}`,
            )
            .toContain(ids);

          const decompositionSpecs =
            characterJson.decompositions?.[ids as HanziIds];
          if (decompositionSpecs == null) {
            continue;
          }

          expect
            .soft(
              varianceSpecs.length,
              `${filePath} decompositionStrokeVariance ${ids} length`,
            )
            .toBe(decompositionSpecs.length);

          expect
            .soft(
              varianceSpecs.some((spec) => spec != null),
              `${filePath} decompositionStrokeVariance ${ids} must have at least one non-null entry`,
            )
            .toBe(true);

          for (const [i, varianceSpec] of varianceSpecs.entries()) {
            if (varianceSpec == null) {
              continue;
            }
            const leafStrokeSpec = decompositionSpecs[i];
            if (leafStrokeSpec == null) {
              continue;
            }

            expect
              .soft(
                normalizeStrokeSpec(varianceSpec),
                `${filePath} decompositionStrokeVariance ${ids}[${i}] normalized`,
              )
              .toBe(varianceSpec);

            expect
              .soft(
                isStrokeSpecSubset(varianceSpec, leafStrokeSpec),
                `${filePath} decompositionStrokeVariance ${ids}[${i}] (${varianceSpec}) must be subset of ${leafStrokeSpec}`,
              )
              .toBe(true);
          }
        }
      }

      if (characterJson.decompositions != null) {
        const parentStrokeTypes = parseHanziStrokeTypes(
          characterJson.strokeTypes,
        );
        const parentTotalStrokes = characterStrokeCount(characterJson);

        for (const [ids, strokeSpecs] of Object.entries(
          characterJson.decompositions,
        )) {
          const leafs = parseIdsLeafs(ids);
          for (const [i, leafStrokeSpec] of strokeSpecs.entries()) {
            const leaf = leafs[i];
            const componentJson =
              leaf != null && isHanziCharacter(leaf as HanziText)
                ? getCharacterJson(leaf)
                : undefined;

            const detected = detectLeafStrokeVariance({
              parentStrokeTypes,
              parentTotalStrokes,
              leafStrokeSpec,
              componentJson,
            });
            if (detected == null) {
              continue;
            }

            const existingVariance =
              characterJson.decompositionStrokeVariance?.[ids as HanziIds]?.[i];
            expect
              .soft(
                existingVariance != null &&
                  isStrokeSpecSubset(detected, existingVariance),
                `${filePath} IDS ${ids}[${i}] (${leaf}) detected stroke variance ${detected} must be recorded in decompositionStrokeVariance (got ${existingVariance ?? `null`})`,
              )
              .toBe(true);
          }
        }
      }
    }
  });

  test(`decompositionStrokeVariance is populated from strokeTypes`, async () => {
    for (const { characterJson, filePath } of characterFiles) {
      const nextVariance = mergeDecompositionStrokeVariance(
        characterJson,
        getCharacterJson,
      );

      if (
        characterJson.decompositionStrokeVariance == null &&
        nextVariance == null
      ) {
        continue;
      }

      let expected: CharacterJson;
      if (nextVariance == null) {
        const { decompositionStrokeVariance: _removed, ...rest } =
          characterJson;
        expected = rest;
      } else {
        expected = {
          ...characterJson,
          decompositionStrokeVariance: nextVariance,
        };
      }

      await expect.soft(expected).toMatchJsonFileSnapshot(filePath);
    }
  });

  test(`.strokes is SVG paths not just a count`, async () => {
    const charactersToCheck = await buildCharactersToCheck();

    for (const { character, characterJson, filePath } of characterFiles) {
      if (charactersToCheck.has(character)) {
        if (
          characterJson.isStructural === true ||
          characterJson.componentFormOf != null
        ) {
          continue;
        }
        expect
          .soft(
            characterJson.svg.strokes,
            `${filePath} .strokes should be an array of SVG paths`,
          )
          .toBeTypeOf(`object`);
      }
    }
  });

  test(`svg.segments is populated from decompositions`, async () => {
    const charactersToCheck = await buildCharactersToCheck();

    for (const { character, characterJson, filePath } of characterFiles) {
      if (charactersToCheck.has(character)) {
        let segments: Record<string, string> | undefined = undefined;

        const strokeSpecTexts = Object.values(
          characterJson.decompositions ?? {},
        ).flat();

        if (strokeSpecTexts.length > 0) {
          if (!Array.isArray(characterJson.svg.strokes)) {
            continue;
          }
          expect
            .soft(
              characterJson.svg.strokes,
              `${filePath} svg.strokes should not be a number`,
            )
            .not.toBeTypeOf(`number`);
          if (!Array.isArray(characterJson.svg.strokes)) {
            continue;
          }

          const result = buildStrokeSpecSegmentPaths(
            characterJson.svg.strokes,
            characterJson.svg.medians,
            strokeSpecTexts,
          );
          if (Object.keys(result).length > 0) {
            segments = result;
          }
        }

        const expected = {
          ...characterJson,
          svg: {
            ...characterJson.svg,
            segments,
          },
        };

        await expect.soft(expected).toMatchJsonFileSnapshot(filePath);
      }
    }
  });

  test(`has font glyph`, async () => {
    const fonts = await getFonts();
    const sourceFontUsage = new Map<(typeof fonts)[number], string[]>();
    const fontsNeedingSubsetUpdate = new Set<(typeof fonts)[number]>();
    const requiredCharacters = [
      ...new Set([
        ...characterFiles.map(({ character }) => character),
        ...Object.values(hanziStrokeTypeDetails).map(
          (detail) => detail.unicode,
        ),
      ]),
    ];

    for (const character of requiredCharacters) {
      const codePoint = nonNullable(character.codePointAt(0));
      const codePointHuman = `${character} (U+${codePoint.toString(16)})`;

      const hasFontGlyph = fonts.some((font) => {
        // Check the source font for the glyph, then ensure it's present in the subset font.
        const isInSource = font.source.hasGlyphForCodePoint(codePoint);
        if (isInSource) {
          const usage = sourceFontUsage.get(font) ?? [];
          usage.push(character);
          sourceFontUsage.set(font, usage);

          const subsetHasGlyph = font.subset?.hasGlyphForCodePoint(codePoint);
          if (subsetHasGlyph !== true) {
            fontsNeedingSubsetUpdate.add(font);
          }

          expect
            .soft(
              subsetHasGlyph,
              `${codePointHuman} should be in ${font.subsetPath}`,
            )
            .toBe(true);
        }

        return isInSource;
      });

      expect.soft(hasFontGlyph, codePointHuman).toBe(true);
    }

    for (const font of fonts) {
      const assignedChars = sourceFontUsage.get(font) ?? [];
      expect(
        assignedChars.length,
        `${font.name} (${font.cssFamily}) should supply at least one wiki character`,
      ).toBeGreaterThan(0);

      const assignedCodePoints = new Set(
        assignedChars.map((char) => nonNullable(char.codePointAt(0))),
      );
      const extraCodePoints = (font.subset?.characterSet ?? []).filter(
        (codePoint) =>
          // cmap format 4 includes a 0xFFFF sentinel mapped to glyph 0 (.notdef).
          font.subset?.hasGlyphForCodePoint(codePoint) === true &&
          !assignedCodePoints.has(codePoint),
      );
      if (extraCodePoints.length > 0) {
        fontsNeedingSubsetUpdate.add(font);
      }

      const sampleExtras = extraCodePoints
        .slice(0, 10)
        .map(
          (codePoint) =>
            `${String.fromCodePoint(codePoint)} (U+${codePoint.toString(16).toUpperCase()})`,
        )
        .join(`, `);

      expect
        .soft(
          extraCodePoints.length,
          `${font.subsetPath} has ${extraCodePoints.length} unexpected extra glyph(s): ${sampleExtras}`,
        )
        .toBe(0);
    }

    const fallbackAssignments = Object.fromEntries(
      fonts
        .filter(
          (font) =>
            font.cssFamily !== `MiSans` && font.cssFamily !== `MiSansL3`,
        )
        .map((font) => [
          font.cssFamily,
          (sourceFontUsage.get(font) ?? [])
            .toSorted(
              sortComparatorNumber((char) => nonNullable(char.codePointAt(0))),
            )
            .map((char) => {
              const codePoint = nonNullable(char.codePointAt(0));
              return `${char} (U+${codePoint.toString(16).toUpperCase()})`;
            }),
        ]),
    );

    expect(fallbackAssignments).toMatchInlineSnapshot(`
      {
        "NotoSansSC": [
          "⺀ (U+2E80)",
          "⺆ (U+2E86)",
          "⺊ (U+2E8A)",
          "⺍ (U+2E8D)",
          "⺺ (U+2EBA)",
          "⺼ (U+2EBC)",
          "㇀ (U+31C0)",
          "㇁ (U+31C1)",
          "㇂ (U+31C2)",
          "㇃ (U+31C3)",
          "㇄ (U+31C4)",
          "㇅ (U+31C5)",
          "㇆ (U+31C6)",
          "㇇ (U+31C7)",
          "㇈ (U+31C8)",
          "㇉ (U+31C9)",
          "㇊ (U+31CA)",
          "㇋ (U+31CB)",
          "㇌ (U+31CC)",
          "㇍ (U+31CD)",
          "㇎ (U+31CE)",
          "㇏ (U+31CF)",
          "㇐ (U+31D0)",
          "㇑ (U+31D1)",
          "㇒ (U+31D2)",
          "㇓ (U+31D3)",
          "㇔ (U+31D4)",
          "㇕ (U+31D5)",
          "㇖ (U+31D6)",
          "㇗ (U+31D7)",
          "㇘ (U+31D8)",
          "㇙ (U+31D9)",
          "㇚ (U+31DA)",
          "㇛ (U+31DB)",
          "㇜ (U+31DC)",
          "㇝ (U+31DD)",
          "㇞ (U+31DE)",
          "㇟ (U+31DF)",
          "㇠ (U+31E0)",
          "㇡ (U+31E1)",
          "㇢ (U+31E2)",
          "㇣ (U+31E3)",
        ],
        "PinyinlyComponents": [
          " (U+E000)",
          " (U+E001)",
        ],
        "PlangothicP2": [
          "㇤ (U+31E4)",
          "㇥ (U+31E5)",
          "𰃮 (U+300EE)",
        ],
      }
    `);

    const requiredUpdateCommands = [...fontsNeedingSubsetUpdate].map((font) => {
      const chars = nonNullable(sourceFontUsage.get(font));
      return `fonttools subset '${font.sourcePath}' --unicodes='${chars.map((c) => nonNullable(c.codePointAt(0)).toString(16)).join(`,`)}' --output-file='${font.subsetPath}'`;
    });

    expect(requiredUpdateCommands, `commands to update font subsets`).toEqual(
      [],
    );
  });

  test(`PUA characters have valid pua metadata`, () => {
    for (const { character, characterJson, filePath } of characterFiles) {
      if (!isPuaCharacter(character)) {
        expect
          .soft(
            characterJson.pua,
            `${filePath} is not a PUA character and should not have pua metadata`,
          )
          .toBeUndefined();
        continue;
      }

      expect
        .soft(
          characterJson.pua,
          `${filePath} is a PUA character and requires pua metadata`,
        )
        .toBeDefined();
      if (characterJson.pua == null) {
        continue;
      }

      const codePoint = nonNullable(character.codePointAt(0));
      const expectedCodepoint = `U+${codePoint.toString(16).toUpperCase().padStart(4, `0`)}`;
      expect
        .soft(characterJson.pua.codepoint, `${filePath} pua.codepoint`)
        .toBe(expectedCodepoint);

      const sourceMatch = characterJsonPuaSourceRegex.exec(
        characterJson.pua.source,
      );
      expect.soft(sourceMatch, `${filePath} pua.source format`).not.toBeNull();
      if (sourceMatch == null) {
        continue;
      }

      const [, sourceHanzi, sourceStrokeSpecRaw] = sourceMatch;
      const sourceStrokeSpec = nonNullable(
        sourceStrokeSpecRaw,
      ) as StrokeSpecString;
      const sourceCharacterJson = getCharacterJson(nonNullable(sourceHanzi));
      expect
        .soft(
          sourceCharacterJson,
          `${filePath} pua.source references unknown character ${sourceHanzi}`,
        )
        .toBeDefined();
      if (sourceCharacterJson == null) {
        continue;
      }

      const parsedSpec = parseStrokeSpec(sourceStrokeSpec);
      expect
        .soft(
          normalizeStrokeSpec(parsedSpec),
          `${filePath} pua.source stroke spec should be normalized`,
        )
        .toBe(sourceStrokeSpec);

      const sourceStrokeCount = characterStrokeCount(sourceCharacterJson);
      const flattenedSpec = flattenStrokeSpecRanges(parsedSpec);
      for (const item of flattenedSpec) {
        for (const atom of item) {
          if (atom.kind === `slice`) {
            expect
              .soft(
                atom.stroke >= 0 && atom.stroke < sourceStrokeCount,
                `${filePath} pua.source references out-of-range stroke ${atom.stroke} in ${sourceHanzi} (total=${sourceStrokeCount})`,
              )
              .toBe(true);
          } else {
            expect
              .soft(
                atom.start >= 0 &&
                  atom.end >= atom.start &&
                  atom.end < sourceStrokeCount,
                `${filePath} pua.source references out-of-range range ${atom.start}-${atom.end} in ${sourceHanzi} (total=${sourceStrokeCount})`,
              )
              .toBe(true);
          }
        }
      }

      expect
        .soft(
          flattenedSpec.length,
          `${filePath} pua.source stroke count should match character stroke count`,
        )
        .toBe(characterStrokeCount(characterJson));
    }
  });

  test.skip(
    `upsert .curriculumMeanings (filtered)`,
    { timeout: ms(`10m`) },
    async ({ signal }) => {
      const completeHskVocabulary = await loadCompleteHskVocabulary();
      const cedictDictionary = await loadCedictDictionary();
      const input = `上`;

      const subset = new Set(input.split(/\s+/u));

      for (const { character, characterJson, filePath } of characterFiles) {
        if (!subset.has(character)) {
          continue;
        }

        subset.delete(character);

        if (characterJson.curriculumMeanings != null) {
          continue;
        }

        const usages = buildCharacterCoreMeaningsUsages(
          character,
          cedictDictionary,
          completeHskVocabulary,
        );
        // console.log(`usages for ${character}:`, usages);
        // return;

        const prompt = buildCharacterCoreMeaningsSpecPrompt({
          character: character,
          usages,
        });

        // console.log(`prompt=`, prompt);

        const response = await requestOpenAiResponseJson(prompt, {
          signal,
          // Use cheaper service tier for evals to save money.
          serviceTier: `flex`,
        });

        // console.log(`response.data=`, response.data);
        // console.log(`response.output=`, JSON.stringify(response.output));

        await expect({
          ...characterJson,
          curriculumMeanings: response.data,
        }).toMatchJsonFileSnapshot(filePath);
      }

      expect(
        subset,
        `all subset characters should have been processed`,
      ).toEqual(new Set());
    },
  );

  test.skip(
    `upsert word.json curriculumMeanings (filtered)`,
    { timeout: ms(`10m`) },
    async ({ signal }) => {
      const [cedictDictionary, cedictIds, existingDict, hsk2026] =
        await Promise.all([
          loadCedictDictionary(),
          loadCedictV2Ids(),
          loadDictionary(),
          loadHsk2026(),
        ]);
      const input = `旅行`;
      const subset = new Set(input.split(/\s+/u));

      for (const word of subset) {
        const wordText = word as HanziText;
        const filePath = path.join(wikiDir, wordText, `word.json`);
        if (existsSync(filePath)) {
          continue;
        }

        const promptInput = buildWordCurriculumMeaningsInput(wordText, {
          cedictDictionary,
          cedictIds,
          existingDict,
          hsk2026,
        });
        const prompt = buildWordCurriculumMeaningsPrompt(promptInput);
        const response = await requestOpenAiResponseJson(prompt, {
          signal,
          serviceTier: `flex`,
        });

        await expect({
          hanzi: wordText,
          curriculumMeanings: response.data,
        }).toMatchJsonFileSnapshot(filePath);
      }
    },
  );

  test(`build characters.asset.json`, async () => {
    const expected = new Map<CharactersJsonKey, CharactersJsonValue>();

    for (const { character, characterJson } of characterFiles) {
      expected.set(character, {
        mnemonic: characterJson.mnemonic?.decomposition,
        ...(characterJson.decompositions == null
          ? {}
          : { decompositions: characterJson.decompositions }),
        ...(characterJson.decompositionStrokeVariance == null
          ? {}
          : {
              decompositionStrokeVariance:
                characterJson.decompositionStrokeVariance,
            }),
        ...(characterJson.componentFormOf === undefined
          ? {}
          : { componentFormOf: characterJson.componentFormOf }),
        ...(characterJson.isStructural === undefined
          ? {}
          : { isStructural: characterJson.isStructural }),
        ...(characterJson.canonicalForm === undefined
          ? {}
          : { canonicalForm: characterJson.canonicalForm }),
        strokes: Array.isArray(characterJson.svg.strokes)
          ? characterJson.svg.strokes.length
          : characterJson.svg.strokes,
      });
    }

    await expect(
      [...expected.entries()].sort(
        sortComparatorString(([character]) => character),
      ),
    ).toMatchJsonFileSnapshot(path.join(dataDir, `characters.asset.json`));
  });

  test(`consistency with public/raw/svgs/*.json`, async () => {
    const expected = new Map<
      HanziText,
      {
        strokes: string[];
        medians?: string[];
        segments?: Record<string, string>;
      }
    >();

    for (const { character, characterJson } of characterFiles) {
      if (Array.isArray(characterJson.svg.strokes)) {
        const hasMedians =
          Array.isArray(characterJson.svg.medians) &&
          characterJson.svg.medians.length > 0;
        const hasSegments =
          characterJson.svg.segments != null &&
          Object.keys(characterJson.svg.segments).length > 0;
        expected.set(character, {
          strokes: characterJson.svg.strokes,
          ...(hasMedians ? { medians: characterJson.svg.medians } : {}),
          ...(hasSegments ? { segments: characterJson.svg.segments } : {}),
        });
      }
    }

    await mkdir(characterStrokeSvgsDir, { recursive: true });

    const expectedFileNames = new Set(
      [...expected.keys()].map((character) => `${character}.json`),
    );

    for (const fileName of await readdir(characterStrokeSvgsDir)) {
      if (!fileName.endsWith(`.json`) || expectedFileNames.has(fileName)) {
        continue;
      }

      await rm(path.join(characterStrokeSvgsDir, fileName));
    }

    for (const [character, strokeData] of expected.entries()) {
      await expect
        .soft(strokeData, `${character} stroke data`)
        .toMatchJsonFileSnapshot(
          path.join(characterStrokeSvgsDir, `${character}.json`),
        );
    }
  });

  async function* getAllCharacterJson(): AsyncIterableIterator<{
    character: HanziCharacter;
    characterJson: CharacterJson;
    filePath: string;
  }> {
    const characterJsonFilePaths = await glob(
      path.join(wikiDir, `*`, `/character.json`),
    );
    for (const filePath of characterJsonFilePaths) {
      const characterJson = jsonCodec(characterJsonSchema).parse(
        readFileSync(filePath, `utf-8`),
        { reportInput: true },
      );

      yield {
        character: characterJson.hanzi,
        characterJson,
        filePath,
      };
    }
  }

  async function* getAllWordJson(): AsyncIterableIterator<{
    hanzi: HanziText;
    wordJson: WordJson;
    filePath: string;
  }> {
    const wordJsonFilePaths = (
      await glob(path.join(wikiDir, `*`, `word.json`))
    ).sort();
    for (const filePath of wordJsonFilePaths) {
      const wordJson = jsonCodec(wordJsonSchema).parse(
        readFileSync(filePath, `utf-8`),
        { reportInput: true },
      );

      yield {
        hanzi: wordJson.hanzi,
        wordJson,
        filePath,
      };
    }
  }

  function syncCurriculumMeaningsToDictionary(
    dict: DictionaryJsonMutable,
    hanzi: HanziText,
    meanings: readonly (CharacterCurriculumMeaning | WordCurriculumMeaning)[],
  ): void {
    const existingHanziWords = [...dict.keys()].filter(
      (x) => hanziFromHanziWord(x) === hanzi,
    );
    const freqByHanziWord = new Map<HanziWord, number>();
    let fallbackFreq: number | undefined;
    for (const hanziWord of existingHanziWords) {
      const existing = dict.get(hanziWord);
      if (existing?.freq != null) {
        freqByHanziWord.set(hanziWord, existing.freq);
        fallbackFreq ??= existing.freq;
      }
      dict.delete(hanziWord);
    }

    for (const [order, meaning] of meanings.entries()) {
      const gloss = [meaning.gloss, ...(meaning.altGlosses ?? [])];
      const pinyin = [meaning.pinyin, ...(meaning.altPinyin ?? [])];
      const freq = freqByHanziWord.get(meaning.id) ?? fallbackFreq;
      const cedict = meaning.cedict?.[0];
      const charSenses =
        `charSenses` in meaning ? meaning.charSenses : undefined;

      dict.set(meaning.id, {
        order,
        gloss,
        pinyin,
        pos:
          meaning.partOfSpeech == null
            ? undefined
            : parsePartOfSpeech(meaning.partOfSpeech),
        hsk: meaning.hsk30,
        ...(freq == null ? {} : { freq }),
        ...(cedict == null ? {} : { cedict }),
        ...(charSenses == null ? {} : { charSenses }),
      });
    }
  }

  test(`.curriculumMeanings creates dictionary.asset.json entries`, async () => {
    const dict = await readDictionaryJson();

    for await (const { characterJson } of getAllCharacterJson()) {
      if (characterJson.curriculumMeanings != null) {
        syncCurriculumMeaningsToDictionary(
          dict,
          characterJson.hanzi,
          characterJson.curriculumMeanings,
        );
      }
    }

    for await (const { wordJson } of getAllWordJson()) {
      syncCurriculumMeaningsToDictionary(
        dict,
        wordJson.hanzi,
        wordJson.curriculumMeanings,
      );
    }

    await expect(unparseDictionaryJson(dict)).toMatchJsonFileSnapshot(
      dictionaryFilePath,
    );
  });

  async function validateCurriculumMeaningsCedictAndPinyin(
    hanzi: HanziText,
    filePath: string,
    meanings: readonly (CharacterCurriculumMeaning | WordCurriculumMeaning)[],
    cedictDictionary: CedictDictionary,
  ): Promise<boolean> {
    const seenIds = new Set<HanziWord>();
    const cedictEntries = cedictDictionary.lookupHanzi(hanzi);
    const validPinyins = new Set(
      cedictEntries.flatMap((entry) =>
        extractDictionaryPinyinFromCedictEntry(entry),
      ),
    );

    let didMigrateCedictRef = false;
    for (const meaning of meanings) {
      expect(hanziFromHanziWord(meaning.id)).toBe(hanzi);
      expect(seenIds.has(meaning.id)).toBe(false);
      seenIds.add(meaning.id);

      if (meaning.cedict != null) {
        const nextCedictRefs = [];
        for (const cedictRef of meaning.cedict) {
          const resolvedSense = await findCedictSenseById(cedictRef);
          expect
            .soft(
              resolvedSense,
              `${filePath} (${meaning.id}): unresolved cedict ref ${cedictRef}`,
            )
            .not.toBeNull();
          if (resolvedSense == null) {
            nextCedictRefs.push(cedictRef);
            continue;
          }
          const canonicalRef = buildCedictSenseId(
            resolvedSense.traditional,
            resolvedSense.simplified,
            resolvedSense.pinyin,
            resolvedSense.id,
          );
          if (canonicalRef !== cedictRef) {
            didMigrateCedictRef = true;
          }
          nextCedictRefs.push(canonicalRef);
        }
        (meaning as { cedict?: string[] }).cedict = nextCedictRefs;
      }

      if (validPinyins.size > 0) {
        for (const pinyin of [meaning.pinyin, ...(meaning.altPinyin ?? [])]) {
          expect(
            validPinyins.has(pinyin),
            `${filePath} (${meaning.id}): pinyin ${pinyin} not in CEDICT (${[...validPinyins].join(`, `)})`,
          ).toBe(true);
        }
      }
    }

    return didMigrateCedictRef;
  }

  test(`character.json curriculumMeanings pass validation, cedict refs, and pinyin checks`, async () => {
    const cedictDictionary = await loadCedictDictionary();

    for await (const {
      character,
      characterJson,
      filePath,
    } of getAllCharacterJson()) {
      if (characterJson.curriculumMeanings == null) {
        continue;
      }

      const didMigrateCedictRef =
        await validateCurriculumMeaningsCedictAndPinyin(
          character,
          filePath,
          characterJson.curriculumMeanings,
          cedictDictionary,
        );

      if (didMigrateCedictRef) {
        await expect(characterJson).toMatchJsonFileSnapshot(filePath);
      }
    }
  });

  test(`word.json files pass validation, cedict refs, charSenses, and pinyin checks`, async () => {
    const dict = await readDictionaryJson();
    const cedictDictionary = await loadCedictDictionary();

    for await (const { hanzi, wordJson, filePath } of getAllWordJson()) {
      expect(
        isHanziCharacter(hanzi),
        `${filePath} should describe a multi-character word`,
      ).toBe(false);
      expect(path.basename(path.dirname(filePath))).toBe(hanzi);

      const chars = splitHanziText(hanzi);
      const didMigrateCedictRef =
        await validateCurriculumMeaningsCedictAndPinyin(
          hanzi,
          filePath,
          wordJson.curriculumMeanings,
          cedictDictionary,
        );

      for (const meaning of wordJson.curriculumMeanings) {
        if (meaning.charSenses != null) {
          expect(
            meaning.charSenses.length,
            `${filePath} (${meaning.id}): charSenses length must match characters`,
          ).toBe(chars.length);
          for (const [i, charSense] of meaning.charSenses.entries()) {
            if (charSense == null) {
              continue;
            }
            expect(hanziFromHanziWord(charSense)).toBe(nonNullable(chars[i]));
            expect(
              dict.has(charSense),
              `${filePath} (${meaning.id}): missing charSense ${charSense} in dictionary`,
            ).toBe(true);
          }
        }
      }

      if (didMigrateCedictRef) {
        await expect(wordJson).toMatchJsonFileSnapshot(filePath);
      }
    }
  });

  test(`.curriculumMeanings[*].branches[*].occurrences pinyin exists in CEDICT data`, async () => {
    const dict = await readDictionaryJson();
    const cedictDictionary = await loadCedictDictionary();

    for await (const { filePath, characterJson } of getAllCharacterJson()) {
      if (characterJson.curriculumMeanings != null) {
        // Delete any existing hanzi words
        {
          const existingHanziWords = dict
            .keys()
            .filter((x) => hanziFromHanziWord(x) === characterJson.hanzi);

          for (const hanziWord of existingHanziWords) {
            dict.delete(hanziWord);
          }
        }

        // Insert new hanzi words
        for (const meaning of characterJson.curriculumMeanings) {
          if (!meaning.branches) {
            continue;
          }

          for (const branch of meaning.branches) {
            for (const [hanziStr, pinyin] of Object.entries(
              branch.occurrences,
            )) {
              const hanzi = hanziStr as HanziText;
              const entries = cedictDictionary.lookupHanzi(hanzi);
              if (
                entries.some(
                  (entry) => pinyinNumericToDiacritic(entry.pinyin) === pinyin,
                )
              ) {
                continue;
              }

              // No dictionary match, try to find one.
              const equalPinyinEntries = entries.filter((entry) =>
                isEqual(
                  matchAllPinyinUnits(pinyinNumericToDiacritic(entry.pinyin)),
                  matchAllPinyinUnits(pinyin),
                ),
              );
              invariant(
                equalPinyinEntries.length === 1,
                `expected exactly one CEDICT entry for ${hanzi} with pinyin ${pinyin}, but found ${equalPinyinEntries.length}`,
              );

              const entry = nonNullable(equalPinyinEntries[0]);
              branch.occurrences[hanzi] = pinyinNumericToDiacritic(
                entry.pinyin,
              );
            }
          }
        }

        await expect(characterJson).toMatchJsonFileSnapshot(filePath);
      }
    }
  });
});
