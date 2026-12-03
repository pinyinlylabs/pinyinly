import type { HanziCharacter, PinyinText } from "#data/model.js";
import { Hsk30Level, PartOfSpeechAbbr, PartOfSpeechName } from "#data/model.js";
import type { CharacterCurriculumMeaningsInputType } from "#util/prompts/characterCurriculumMeanings.ts";
import {
  buildCharacterCurriculumMeaningsPrompt,
  transformCharacterCurriculumMeaningsOutput,
} from "#util/prompts/characterCurriculumMeanings.ts";
import { describe, expect, test } from "vitest";

const sampleInput: CharacterCurriculumMeaningsInputType = {
  character: `包` as HanziCharacter,
  hskLevel: Hsk30Level[`2`],
  cedictEntries: [
    {
      traditional: `包`,
      simplified: `包`,
      pinyin: `bāo` as PinyinText,
      altPinyins: [],
      version: 1,
      senses: [
        {
          id: `3gtFi`,
          ref: `包 包 [[bao1]] 3gtFi`,
          sense: `bag; package; wrapper`,
        },
        {
          id: `wR4p1`,
          ref: `包 包 [[bao1]] wR4p1`,
          sense: `to wrap; to cover`,
        },
      ],
    },
  ],
  existingEntries: [
    {
      id: `包:bag`,
      gloss: [`bag`],
      pinyin: [`bāo` as PinyinText],
      pos: PartOfSpeechAbbr.Noun,
    },
  ],
};

describe(`buildCharacterCurriculumMeaningsPrompt`, () => {
  test(`transforms POS-separated senses while preserving existingEntries`, () => {
    const prompt = buildCharacterCurriculumMeaningsPrompt(sampleInput);
    const result = prompt.transform({
      meanings: [
        {
          meaningKey: `bag`,
          gloss: `bag`,
          altGlosses: [`package`, `bag`],
          pinyin: `bāo`,
          altPinyin: [`bāo`],
          partOfSpeech: PartOfSpeechName.Noun,
          description: `A bag, packet, or bundle used to hold things.`,
          exampleSentence: {
            hanzi: `我的包在桌子上。`,
            pinyin: `wǒ de bāo zài zhuōzi shàng`,
            translation: `My bag is on the table.`,
          },
          cedictSenseIds: [`3gtFi`],
        },
        {
          meaningKey: `wrap`,
          gloss: `wrap`,
          altGlosses: [`to wrap`],
          pinyin: `bāo`,
          altPinyin: [],
          partOfSpeech: PartOfSpeechName.Verb,
          description: `To wrap or enclose something, such as making dumplings.`,
          exampleSentence: {
            hanzi: `我们一起包饺子吧。`,
            pinyin: `wǒmen yīqǐ bāo jiǎozi ba`,
            translation: `Let's wrap dumplings together.`,
          },
          cedictSenseIds: [`wR4p1`],
        },
      ],
    });

    expect(result).toEqual([
      {
        id: `包:bag`,
        gloss: `bag`,
        altGlosses: [`package`],
        pinyin: `bāo`,
        partOfSpeech: PartOfSpeechAbbr.Noun,
        hsk30: Hsk30Level[`2`],
        description: `A bag, packet, or bundle used to hold things.`,
        exampleSentence: {
          hanzi: `我的包在桌子上。`,
          pinyin: `wǒ de bāo zài zhuōzi shàng`,
          translation: `My bag is on the table.`,
        },
        cedict: [`包 包 [[bao1]] 3gtFi`],
      },
      {
        id: `包:wrap`,
        gloss: `wrap`,
        altGlosses: [`to wrap`],
        pinyin: `bāo`,
        partOfSpeech: PartOfSpeechAbbr.Verb,
        hsk30: Hsk30Level[`2`],
        description: `To wrap or enclose something, such as making dumplings.`,
        exampleSentence: {
          hanzi: `我们一起包饺子吧。`,
          pinyin: `wǒmen yīqǐ bāo jiǎozi ba`,
          translation: `Let's wrap dumplings together.`,
        },
        cedict: [`包 包 [[bao1]] wR4p1`],
      },
    ]);
  });

  test(`rejects multi-syllable pinyin`, () => {
    expect(() =>
      transformCharacterCurriculumMeaningsOutput(sampleInput, {
        meanings: [
          {
            meaningKey: `bag`,
            gloss: `bag`,
            altGlosses: [],
            pinyin: `bāo guǒ`,
            altPinyin: [],
            partOfSpeech: PartOfSpeechName.Noun,
            description: ``,
            exampleSentence: null,
            cedictSenseIds: [`3gtFi`],
          },
        ],
      }),
    ).toThrow(`Expected a single pinyin syllable`);
  });

  test(`rejects gloss lint violations, banned meaningKeys, and sibling prefix collisions`, () => {
    expect(() =>
      transformCharacterCurriculumMeaningsOutput(sampleInput, {
        meanings: [
          {
            meaningKey: `radical`,
            gloss: `bag`,
            altGlosses: [],
            pinyin: `bāo`,
            altPinyin: [],
            partOfSpeech: PartOfSpeechName.Noun,
            description: ``,
            exampleSentence: null,
            cedictSenseIds: [`3gtFi`],
          },
        ],
      }),
    ).toThrow(`Invalid meaningKey "radical"`);

    expect(() =>
      transformCharacterCurriculumMeaningsOutput(sampleInput, {
        meanings: [
          {
            meaningKey: `bag`,
            gloss: `bag, pouch`,
            altGlosses: [],
            pinyin: `bāo`,
            altPinyin: [],
            partOfSpeech: PartOfSpeechName.Noun,
            description: ``,
            exampleSentence: null,
            cedictSenseIds: [`3gtFi`],
          },
        ],
      }),
    ).toThrow(`must not contain commas or semicolons`);

    expect(() =>
      transformCharacterCurriculumMeaningsOutput(sampleInput, {
        meanings: [
          {
            meaningKey: `bag`,
            gloss: `a very long primary quiz gloss`,
            altGlosses: [],
            pinyin: `bāo`,
            altPinyin: [],
            partOfSpeech: PartOfSpeechName.Noun,
            description: ``,
            exampleSentence: null,
            cedictSenseIds: [`3gtFi`],
          },
        ],
      }),
    ).toThrow(`exceeds 5 words`);

    expect(() =>
      transformCharacterCurriculumMeaningsOutput(sampleInput, {
        meanings: [
          {
            meaningKey: `bag`,
            gloss: `measure word for bags`,
            altGlosses: [],
            pinyin: `bāo`,
            altPinyin: [],
            partOfSpeech: PartOfSpeechName.MeasureWord,
            description: ``,
            exampleSentence: null,
            cedictSenseIds: [`3gtFi`],
          },
        ],
      }),
    ).toThrow(`must not contain banned meta labels`);

    expect(() =>
      transformCharacterCurriculumMeaningsOutput(sampleInput, {
        meanings: [
          {
            meaningKey: `bag`,
            gloss: `bag`,
            altGlosses: [],
            pinyin: `bāo`,
            altPinyin: [],
            partOfSpeech: PartOfSpeechName.Noun,
            description: ``,
            exampleSentence: null,
            cedictSenseIds: [`3gtFi`],
          },
          {
            meaningKey: `baggage`,
            gloss: `baggage`,
            altGlosses: [],
            pinyin: `bāo`,
            altPinyin: [],
            partOfSpeech: PartOfSpeechName.Noun,
            description: ``,
            exampleSentence: null,
            cedictSenseIds: [`3gtFi`],
          },
        ],
      }),
    ).toThrow(`too similar`);
  });

  test(`rejects missing existingEntries IDs and unknown cedictSenseIds`, () => {
    expect(() =>
      transformCharacterCurriculumMeaningsOutput(sampleInput, {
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
      }),
    ).toThrow(`Missing existing meaning id(s) for 包: 包:bag`);

    expect(() =>
      transformCharacterCurriculumMeaningsOutput(sampleInput, {
        meanings: [
          {
            meaningKey: `bag`,
            gloss: `bag`,
            altGlosses: [],
            pinyin: `bāo`,
            altPinyin: [],
            partOfSpeech: PartOfSpeechName.Noun,
            description: ``,
            exampleSentence: null,
            cedictSenseIds: [`BADID`],
          },
        ],
      }),
    ).toThrow(`Unknown cedictSenseId "BADID"`);
  });
});
