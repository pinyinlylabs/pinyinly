// pyly-not-src-test
import type {
  DictionaryJsonMutable,
  HanziText,
  HanziWord,
  PinyinText,
} from "#data/model.js";
import { Hsk30Level, PartOfSpeech, PartOfSpeechName } from "#data/model.js";
import { buildDictionary } from "#dictionary.ts";
import type { CurriculumCliDeps } from "#test/bin/curriculumMeanings.ts";
import {
  applyCurriculumOutputs,
  parseWordsInput,
  prepareCurriculumBatches,
} from "#test/bin/curriculumMeanings.ts";
import {
  buildCedictDictionary,
  extractDictionaryPinyinFromCedictEntry,
  parseCedictV2IdsText,
  parseCedictV2Line,
} from "#test/data/cedict.ts";
import type { Hsk2026Type } from "#test/data/hsk.ts";
import { mkdir, readFile, tempDir, writeFile } from "@pinyinly/lib/fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

function createTestDeps(wikiDir: string): CurriculumCliDeps {
  const cedictEntries = [
    parseCedictV2Line(`包 包 [[Bao1]] /(surname) Bao/`, { strict: true })!,
    parseCedictV2Line(`包 包 [[bao1]] /bag/to wrap/`, { strict: true })!,
    parseCedictV2Line(`葡 葡 [[pu2]] /see 葡萄[pu2 tao5]/`, { strict: true })!,
    parseCedictV2Line(`萄 萄 [[tao2]] /see 葡萄[pu2 tao5]/`, {
      strict: true,
    })!,
    parseCedictV2Line(`葡萄 葡萄 [[pu2tao5]] /grape/`, { strict: true })!,
  ];
  const cedictDictionary = buildCedictDictionary(cedictEntries);
  const cedictIds = parseCedictV2IdsText(
    [
      `包 包 [[Bao1]]`,
      `surn1 /(surname) Bao/`,
      ``,
      `包 包 [[bao1]]`,
      `3gtFi /bag/`,
      `wR4p1 /to wrap/`,
      ``,
      `葡 葡 [[pu2]]`,
      `puId1 /see 葡萄[pu2 tao5]/`,
      ``,
      `萄 萄 [[tao2]]`,
      `taoI1 /see 葡萄[pu2 tao5]/`,
      ``,
      `葡萄 葡萄 [[pu2tao5]]`,
      `ptao1 /grape/`,
    ].join(`\n`),
  );

  const dictJson: DictionaryJsonMutable = new Map([
    [
      `包:bag` as HanziWord,
      {
        gloss: [`bag`],
        pinyin: [`bāo` as PinyinText],
        pos: PartOfSpeech.Noun,
        hsk: Hsk30Level[`2`],
        cedict: `包 包 [[bao1]] 3gtFi`,
      },
    ],
  ]);
  const existingDict = buildDictionary(dictJson, new Map());

  const hsk2026: Hsk2026Type = {
    level1: [],
    level2: [`包`],
    level3: [],
    level4: [`葡萄`],
    level5: [],
    level6: [],
    level7: [],
  };

  const entryByRef = new Map<string, (typeof cedictEntries)[number]>([
    [`包 包 [[bao1]] 3gtFi`, cedictEntries[1]!],
    [`包 包 [[bao1]] wR4p1`, cedictEntries[1]!],
    [`葡 葡 [[pu2]] puId1`, cedictEntries[2]!],
    [`萄 萄 [[tao2]] taoI1`, cedictEntries[3]!],
    [`葡萄 葡萄 [[pu2tao5]] ptao1`, cedictEntries[4]!],
  ]);

  return {
    cedictDictionary,
    cedictIds,
    existingDict,
    hsk2026,
    wikiDir,
    extractDictionaryPinyinFromCedictSense: async (ref: string) => {
      const entry = entryByRef.get(ref);
      if (entry == null) {
        return null;
      }
      const ruleId = ref.split(` `).at(-1);
      const block = cedictIds.entriesById.get(
        `${entry.traditional} ${entry.simplified} [[${entry.pinyin}]]`,
      );
      const rule = block?.rules.find((r) => r.id === ruleId);
      if (rule == null) {
        return null;
      }
      return extractDictionaryPinyinFromCedictEntry({
        pinyin: entry.pinyin,
        senses: [rule.sense],
      });
    },
  };
}

async function writeMinimalCharacterJson(
  wikiDir: string,
  hanzi: string,
  extra: Record<string, unknown> = {},
) {
  const dir = path.join(wikiDir, hanzi);
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, `character.json`),
    JSON.stringify({
      hanzi,
      svg: { strokes: 5 },
      strokeTypes: `h,s,p,n,d`,
      ...extra,
    }),
    `utf8`,
  );
}

describe(`curriculumMeanings CLI helpers`, () => {
  test(`parseWordsInput handles commas, whitespace, comments, and duplicates`, () => {
    const words = parseWordsInput(
      `包, 葡萄 葡萄`,
      `# comment\n草莓 # inline\n蓝莓, 葡萄\n`,
    );
    expect(words).toEqual([`包`, `葡萄`, `草莓`, `蓝莓`]);
  });

  test(`prepare discovers missing constituent characters, filters surname entries, and flags non-CEDICT words`, async () => {
    await using tmp = await tempDir();
    const wikiDir = path.join(tmp.tempDir, `wiki`);
    const outDir = path.join(tmp.tempDir, `batches`);
    await writeMinimalCharacterJson(wikiDir, `包`);
    await writeMinimalCharacterJson(wikiDir, `葡`);
    await writeMinimalCharacterJson(wikiDir, `萄`);

    const deps = createTestDeps(wikiDir);
    const manifest = await prepareCurriculumBatches(
      {
        words: [`包`, `葡萄`, `不存在的词`] as HanziText[],
        mode: `auto`,
        batchSize: 10,
        outDir,
      },
      deps,
    );

    expect(manifest.charactersCount).toBe(3);
    expect(manifest.wordsCount).toBe(1);
    expect(manifest.skippedNotInCedict).toEqual([`不存在的词`]);

    const charBatch = JSON.parse(
      await readFile(manifest.characterBatches[0]!, `utf8`),
    ) as {
      kind: string;
      items: {
        hanzi: string;
        cedictEntries: { pinyin: string }[];
      }[];
    };
    expect(charBatch.kind).toBe(`character`);
    const baoItem = charBatch.items.find((x) => x.hanzi === `包`);
    expect(baoItem?.cedictEntries.map((e) => e.pinyin)).toEqual([`bāo`]);
  });

  test(`apply writes character.json (with sole-decomposition mnemonic) and word.json, and reports validation failures`, async () => {
    await using tmp = await tempDir();
    const wikiDir = path.join(tmp.tempDir, `wiki`);
    await writeMinimalCharacterJson(wikiDir, `包`, {
      decompositions: { [`⿹勹巳`]: [`0,1`, `2-4`] },
    });
    await writeMinimalCharacterJson(wikiDir, `葡`, {
      decompositions: { [`⿱艹匍`]: [`0-2`, `3-11`] },
    });
    await writeMinimalCharacterJson(wikiDir, `萄`, {
      decompositions: { [`⿱艹匋`]: [`0-2`, `3-10`] },
    });

    const deps = createTestDeps(wikiDir);
    const outputFile = path.join(tmp.tempDir, `outputs.json`);
    const errorsFile = path.join(tmp.tempDir, `errors.json`);

    await writeFile(
      outputFile,
      JSON.stringify({
        items: [
          {
            hanzi: `包`,
            meanings: [
              {
                meaningKey: `bag`,
                gloss: `bag`,
                altGlosses: [],
                pinyin: `bāo`,
                altPinyin: [],
                partOfSpeech: PartOfSpeechName.Noun,
                description: `A bag or parcel.`,
                exampleSentence: null,
                cedictSenseIds: [`3gtFi`],
              },
              {
                meaningKey: `wrap`,
                gloss: `wrap`,
                altGlosses: [`to wrap`],
                pinyin: `bāo`,
                altPinyin: [],
                partOfSpeech: PartOfSpeechName.Verb,
                description: `To wrap something.`,
                exampleSentence: null,
                cedictSenseIds: [`wR4p1`],
              },
            ],
          },
          {
            hanzi: `葡`,
            meanings: [
              {
                meaningKey: `grapeFirst`,
                gloss: `grape`,
                altGlosses: [],
                pinyin: `pú`,
                altPinyin: [],
                partOfSpeech: PartOfSpeechName.Noun,
                description: `First syllable of grape.`,
                exampleSentence: null,
                cedictSenseIds: [`puId1`],
              },
            ],
          },
          {
            hanzi: `萄`,
            meanings: [
              {
                meaningKey: `grapeSecond`,
                gloss: `grape`,
                altGlosses: [],
                pinyin: `táo`,
                altPinyin: [],
                partOfSpeech: PartOfSpeechName.Noun,
                description: `Second syllable of grape.`,
                exampleSentence: null,
                cedictSenseIds: [`taoI1`],
              },
            ],
          },
          {
            hanzi: `葡萄`,
            meanings: [
              {
                meaningKey: `grape`,
                gloss: `grape`,
                altGlosses: [],
                pinyin: `pútao`,
                altPinyin: [],
                partOfSpeech: PartOfSpeechName.Noun,
                description: `A sweet fruit grown on vines.`,
                exampleSentence: {
                  hanzi: `我喜欢吃葡萄。`,
                  pinyin: `wǒ xǐhuan chī pútao`,
                  translation: `I like eating grapes.`,
                },
                charSenses: [`葡:grapeFirst`, `萄:grapeSecond`],
                cedictSenseIds: [`ptao1`],
              },
            ],
          },
        ],
      }),
      `utf8`,
    );

    const summary = await applyCurriculumOutputs(
      {
        inputPaths: [outputFile],
        errorsOut: errorsFile,
      },
      deps,
    );

    expect(summary.failed).toEqual([]);
    expect(summary.applied).toEqual([`包`, `葡`, `萄`, `葡萄`]);

    const puJson = JSON.parse(
      await readFile(path.join(wikiDir, `葡`, `character.json`), `utf8`),
    ) as {
      mnemonic?: { decomposition?: string };
      curriculumMeanings?: unknown[];
    };
    expect(puJson.mnemonic).toEqual({ decomposition: `⿱艹匍` });
    expect(puJson.curriculumMeanings).toHaveLength(1);

    const putaoJson = JSON.parse(
      await readFile(path.join(wikiDir, `葡萄`, `word.json`), `utf8`),
    ) as {
      hanzi: string;
      curriculumMeanings: {
        id: string;
        hsk30?: string;
        charSenses?: (string | null)[];
      }[];
    };
    expect(putaoJson.hanzi).toBe(`葡萄`);
    expect(putaoJson.curriculumMeanings[0]?.hsk30).toBe(`4`);
    expect(putaoJson.curriculumMeanings[0]?.charSenses).toEqual([
      `葡:grapeFirst`,
      `萄:grapeSecond`,
    ]);

    const badOutputFile = path.join(tmp.tempDir, `bad.json`);
    await writeFile(
      badOutputFile,
      JSON.stringify([
        {
          hanzi: `包`,
          meanings: [
            {
              meaningKey: `wrap`,
              gloss: `wrap`,
              altGlosses: [],
              pinyin: `bāo`,
              altPinyin: [],
              partOfSpeech: PartOfSpeechName.Verb,
              description: ``,
              exampleSentence: null,
              cedictSenseIds: [`wR4p1`],
            },
          ],
        },
      ]),
      `utf8`,
    );

    const failSummary = await applyCurriculumOutputs(
      {
        inputPaths: [badOutputFile],
        dryRun: true,
        errorsOut: errorsFile,
      },
      deps,
    );
    expect(failSummary.failed).toHaveLength(1);
    expect(failSummary.failed[0]?.hanzi).toBe(`包`);
    expect(failSummary.failed[0]?.error).toContain(
      `Missing existing meaning id(s) for 包: 包:bag`,
    );
  });
});
