import type { HanziCharacter, HanziText, PinyinText } from "#data/model.js";
import { Hsk30Level, PartOfSpeechAbbr, PartOfSpeechName } from "#data/model.js";
import type { WordCurriculumMeaningsInputType } from "#util/prompts/wordCurriculumMeanings.ts";
import { buildWordCurriculumMeaningsPrompt } from "#util/prompts/wordCurriculumMeanings.ts";
import { describe, expect, test } from "vitest";
import { fmtChatPromptForSnapshot } from "./helpers";

const sampleInput: WordCurriculumMeaningsInputType = {
  word: `行业` as HanziText,
  hskLevel: Hsk30Level[`4`],
  cedictEntries: [
    {
      traditional: `行業`,
      simplified: `行业`,
      pinyin: `hángyè` as PinyinText,
      altPinyins: [],
      version: 1,
      senses: [
        {
          id: `MTl5Y`,
          ref: `行業 行业 [[hang2ye4]] MTl5Y`,
          sense: `industry; business; trade; profession`,
        },
      ],
    },
  ],
  existingEntries: [
    {
      id: `行业:industry`,
      gloss: [`industry`, `business`, `trade`, `profession`],
      pinyin: [`hángyè` as PinyinText],
      pos: PartOfSpeechAbbr.Noun,
    },
  ],
  characterMeanings: [
    {
      character: `行` as HanziCharacter,
      meanings: [
        {
          id: `行:go`,
          gloss: [`go`],
          pinyin: [`xíng` as PinyinText],
        },
        {
          id: `行:line`,
          gloss: [`line`],
          pinyin: [`háng` as PinyinText],
        },
      ],
    },
    {
      character: `业` as HanziCharacter,
      meanings: [
        {
          id: `业:profession`,
          gloss: [`profession`],
          pinyin: [`yè` as PinyinText],
        },
      ],
    },
  ],
};

describe(`buildWordCurriculumMeaningsPrompt`, () => {
  test(`snapshot`, () => {
    const prompt = buildWordCurriculumMeaningsPrompt(sampleInput);

    expect(fmtChatPromptForSnapshot(prompt)).toMatchInlineSnapshot(`
      {
        "messages": "
      =====================
       SYSTEM MESSAGE
      ---------------------
      # Task

      Design concise, learner-friendly curriculum meanings for a Mandarin Chinese word.

      The goal is **not** to copy raw dictionary entries verbatim, but to give language learners clear, memorable, quiz-ready meanings backed by the supplied CC-CEDICT senses.

      ## Principles

      - Prefer the **minimum number of meanings** needed to cover genuinely distinct, commonly learned uses of the word.
      - Keep separate pronunciations or fundamentally different senses separate; group close synonyms into one meaning using \`altGlosses\`.
      - If \`existingEntries\` is non-empty, every entry in \`existingEntries\` must be preserved with its exact \`meaningKey\` (the part after \`:\`) so existing learner progress stays stable; you may refine its gloss/description or add new meanings, but never rename or drop an existing \`meaningKey\`.
      - \`meaningKey\` must be alphanumeric camelCase only (\`^[a-zA-Z0-9]+$\`, no punctuation or spaces), capturing the core meaning.
      - \`gloss\` is the primary quiz answer: concise (1–5 words), lowercase unless a proper noun, no commas, no semicolons, and no meta labels like "measure word", "radical", or "particle".
      - \`altGlosses\` lists natural English synonym answers accepted in typed quizzes (no commas or semicolons, lowercase unless proper noun; empty array if none).
      - \`pinyin\` and \`altPinyin\` must come directly from the supplied \`cedictEntries\` pronunciations (space-separated only where CEDICT separates words/capitalized tokens).
      - \`partOfSpeech\` should use the supplied enum name when clear, otherwise \`null\`.
      - \`description\` concisely explains how the meaning is used in practice (1–2 sentences, learner-friendly, no raw CEDICT jargon).
      - \`exampleSentence\` provides one natural everyday Mandarin sentence using \`word\`, with \`hanzi\`, space-separated \`pinyin\`, and natural English \`translation\` (or \`null\` if unhelpful).
      - \`charSenses\` aligns 1-to-1 with each character of \`word\`: pick the matching \`id\` from \`characterMeanings\` when that character's curriculum meaning clearly helps explain the word, or \`null\` when opaque/phonetic/unrelated.
      - \`cedictSenseIds\` lists the 5-character \`id\` values from \`cedictEntries[*].senses\` that this curriculum meaning covers.

      ---

      <input>
      {
        "word": "行业",
        "hskLevel": "4",
        "cedictEntries": [
          {
            "traditional": "行業",
            "simplified": "行业",
            "pinyin": "hángyè",
            "version": 1,
            "senses": [
              {
                "id": "MTl5Y",
                "sense": "industry; business; trade; profession"
              }
            ]
          }
        ],
        "existingEntries": [
          {
            "id": "行业:industry",
            "gloss": [
              "industry",
              "business",
              "trade",
              "profession"
            ],
            "pinyin": [
              "hángyè"
            ],
            "pos": "n"
          }
        ],
        "characterMeanings": [
          {
            "character": "行",
            "meanings": [
              {
                "id": "行:go",
                "gloss": [
                  "go"
                ],
                "pinyin": [
                  "xíng"
                ]
              },
              {
                "id": "行:line",
                "gloss": [
                  "line"
                ],
                "pinyin": [
                  "háng"
                ]
              }
            ]
          },
          {
            "character": "业",
            "meanings": [
              {
                "id": "业:profession",
                "gloss": [
                  "profession"
                ],
                "pinyin": [
                  "yè"
                ]
              }
            ]
          }
        ]
      }
      </input>
      =====================
      ",
        "model": "gpt-5.6-terra",
        "reasoningEffort": "medium",
        "schema": {
          "name": "wordCurriculumMeaningsSchema",
          "schema": {
            "additionalProperties": false,
            "properties": {
              "meanings": {
                "items": {
                  "additionalProperties": false,
                  "properties": {
                    "altGlosses": {
                      "items": {
                        "type": "string",
                      },
                      "type": "array",
                    },
                    "altPinyin": {
                      "items": {
                        "type": "string",
                      },
                      "type": "array",
                    },
                    "cedictSenseIds": {
                      "items": {
                        "type": "string",
                      },
                      "type": "array",
                    },
                    "charSenses": {
                      "items": {
                        "nullable": true,
                        "type": "string",
                      },
                      "type": "array",
                    },
                    "description": {
                      "type": "string",
                    },
                    "exampleSentence": {
                      "additionalProperties": false,
                      "nullable": true,
                      "properties": {
                        "hanzi": {
                          "type": "string",
                        },
                        "pinyin": {
                          "type": "string",
                        },
                        "translation": {
                          "type": "string",
                        },
                      },
                      "required": [
                        "hanzi",
                        "pinyin",
                        "translation",
                      ],
                      "type": "object",
                    },
                    "gloss": {
                      "type": "string",
                    },
                    "meaningKey": {
                      "type": "string",
                    },
                    "partOfSpeech": {
                      "enum": [
                        "noun",
                        "pronoun",
                        "numeral",
                        "measure word",
                        "quantifier",
                        "verb",
                        "auxiliary",
                        "adjective",
                        "adverb",
                        "preposition",
                        "conjunction",
                        "particle",
                        "onomatopoeia",
                        "interjection",
                        "prefix",
                        "suffix",
                        "idiom",
                        "subject",
                        "predicate",
                        "object",
                        "complement",
                        "verb-object",
                        "verb-complement",
                        "verbal phrase",
                        "adjective phrase",
                      ],
                      "nullable": true,
                      "type": "string",
                    },
                    "pinyin": {
                      "type": "string",
                    },
                  },
                  "required": [
                    "meaningKey",
                    "gloss",
                    "altGlosses",
                    "pinyin",
                    "altPinyin",
                    "partOfSpeech",
                    "description",
                    "exampleSentence",
                    "charSenses",
                    "cedictSenseIds",
                  ],
                  "type": "object",
                },
                "type": "array",
              },
            },
            "required": [
              "meanings",
            ],
            "title": "wordCurriculumMeaningsSchema",
            "type": "object",
          },
          "type": "json_schema",
        },
        "transform": [Function],
      }
    `);
  });

  test(`transforms valid output into WordCurriculumMeaning array`, () => {
    const prompt = buildWordCurriculumMeaningsPrompt(sampleInput);
    const result = prompt.transform({
      meanings: [
        {
          meaningKey: `industry`,
          gloss: `industry`,
          altGlosses: [`business`, `trade`, `profession`, `industry`],
          pinyin: `hángyè`,
          altPinyin: [`hángyè`],
          partOfSpeech: PartOfSpeechName.Noun,
          description: `A specific field of business, trade, or profession.`,
          exampleSentence: {
            hanzi: `这个行业发展得很快。`,
            pinyin: `zhège hángyè fāzhǎn de hěn kuài`,
            translation: `This industry is developing very quickly.`,
          },
          charSenses: [`行:line`, `业:profession`],
          cedictSenseIds: [`MTl5Y`],
        },
      ],
    });

    expect(result).toEqual([
      {
        id: `行业:industry`,
        gloss: `industry`,
        altGlosses: [`business`, `trade`, `profession`],
        pinyin: `hángyè`,
        partOfSpeech: PartOfSpeechAbbr.Noun,
        hsk30: Hsk30Level[`4`],
        description: `A specific field of business, trade, or profession.`,
        exampleSentence: {
          hanzi: `这个行业发展得很快。`,
          pinyin: `zhège hángyè fāzhǎn de hěn kuài`,
          translation: `This industry is developing very quickly.`,
        },
        charSenses: [`行:line`, `业:profession`],
        cedict: [`行業 行业 [[hang2ye4]] MTl5Y`],
      },
    ]);
  });

  test(`omits empty optional fields and all-null charSenses`, () => {
    const prompt = buildWordCurriculumMeaningsPrompt(sampleInput);
    const result = prompt.transform({
      meanings: [
        {
          meaningKey: `industry`,
          gloss: `industry`,
          altGlosses: [],
          pinyin: `hángyè`,
          altPinyin: [],
          partOfSpeech: null,
          description: ``,
          exampleSentence: null,
          charSenses: [null, null],
          cedictSenseIds: [],
        },
      ],
    });

    expect(result).toEqual([
      {
        id: `行业:industry`,
        gloss: `industry`,
        pinyin: `hángyè`,
        hsk30: Hsk30Level[`4`],
      },
    ]);
  });

  test(`throws on invalid cedictSenseIds, charSenses, length mismatch, and unknown pinyin`, () => {
    const prompt = buildWordCurriculumMeaningsPrompt(sampleInput);

    expect(() =>
      prompt.transform({
        meanings: [
          {
            meaningKey: `industry`,
            gloss: `industry`,
            altGlosses: [],
            pinyin: `hángyè`,
            altPinyin: [],
            partOfSpeech: null,
            description: ``,
            exampleSentence: null,
            charSenses: [`行:line`, `业:profession`],
            cedictSenseIds: [`BADID`],
          },
        ],
      }),
    ).toThrow(`Unknown cedictSenseId "BADID"`);

    expect(() =>
      prompt.transform({
        meanings: [
          {
            meaningKey: `industry`,
            gloss: `industry`,
            altGlosses: [],
            pinyin: `hángyè`,
            altPinyin: [],
            partOfSpeech: null,
            description: ``,
            exampleSentence: null,
            charSenses: [`行:unknown`, `业:profession`],
            cedictSenseIds: [`MTl5Y`],
          },
        ],
      }),
    ).toThrow(`Invalid charSense "行:unknown"`);

    expect(() =>
      prompt.transform({
        meanings: [
          {
            meaningKey: `industry`,
            gloss: `industry`,
            altGlosses: [],
            pinyin: `hángyè`,
            altPinyin: [],
            partOfSpeech: null,
            description: ``,
            exampleSentence: null,
            charSenses: [`行:line`],
            cedictSenseIds: [`MTl5Y`],
          },
        ],
      }),
    ).toThrow(`Expected 2 charSenses`);

    expect(() =>
      prompt.transform({
        meanings: [
          {
            meaningKey: `industry`,
            gloss: `industry`,
            altGlosses: [],
            pinyin: `xíngyè`,
            altPinyin: [],
            partOfSpeech: null,
            description: ``,
            exampleSentence: null,
            charSenses: [`行:line`, `业:profession`],
            cedictSenseIds: [`MTl5Y`],
          },
        ],
      }),
    ).toThrow(`not found in supplied CEDICT entries`);

    expect(() =>
      prompt.transform({
        meanings: [
          {
            meaningKey: `trade`,
            gloss: `trade`,
            altGlosses: [],
            pinyin: `hángyè`,
            altPinyin: [],
            partOfSpeech: null,
            description: ``,
            exampleSentence: null,
            charSenses: [`行:line`, `业:profession`],
            cedictSenseIds: [`MTl5Y`],
          },
        ],
      }),
    ).toThrow(`Missing existing meaning id(s) for 行业: 行业:industry`);
  });

  test(`allows adding a new meaning while preserving existingEntries IDs`, () => {
    const prompt = buildWordCurriculumMeaningsPrompt(sampleInput);
    const result = prompt.transform({
      meanings: [
        {
          meaningKey: `industry`,
          gloss: `industry`,
          altGlosses: [],
          pinyin: `hángyè`,
          altPinyin: [],
          partOfSpeech: PartOfSpeechName.Noun,
          description: ``,
          exampleSentence: null,
          charSenses: [`行:line`, `业:profession`],
          cedictSenseIds: [`MTl5Y`],
        },
        {
          meaningKey: `profession`,
          gloss: `profession`,
          altGlosses: [],
          pinyin: `hángyè`,
          altPinyin: [],
          partOfSpeech: PartOfSpeechName.Noun,
          description: ``,
          exampleSentence: null,
          charSenses: [`行:line`, `业:profession`],
          cedictSenseIds: [`MTl5Y`],
        },
      ],
    });

    expect(result.map((m) => m.id)).toEqual([
      `行业:industry`,
      `行业:profession`,
    ]);
  });
});
