import type {
  ActorSpec,
  Dictionary,
  HanziCharacter,
  HanziText,
  Hsk30Level,
  LocationSetKey,
  LocationSetSpec,
  LocationSpec,
} from "#data/model.js";
import {
  Hsk30Level as Hsk30LevelEnum,
  partOfSpeechAbbreviationByPartOfSpeech,
} from "#data/model.js";
import { splitHanziText } from "#data/hanzi.js";
import { matchAllPinyinUnits, pinyinNumericToDiacritic } from "#data/pinyin.js";
import type { ChatPromptLike, ChatPromptMessage } from "#server/lib/ai.js";
import { zodResponseFormatJson } from "#server/lib/ai.js";
import type { ImagePrompt, ImagePromptMessage } from "#server/lib/gemini.js";
import type {
  CedictDictionary,
  CedictV2SenseIdsType,
} from "#test/data/cedict.ts";
import {
  buildCedictSenseId,
  buildCedictV2EntryId,
  extractDictionaryPinyinFromCedictEntry,
  getCedictV2IdsMatchIndex,
} from "#test/data/cedict.ts";
import type { CompleteHskVocabulary } from "#test/data/completeHskVocabulary.ts";
import type { Hsk2026Type } from "#test/data/hsk.ts";
import type { CharacterCoreMeaningsSpecInputType } from "#util/prompts/characterCoreMeanings.js";
import type { WordCurriculumMeaningsInputType } from "#util/prompts/wordCurriculumMeanings.js";
import type { LocationSpecWithDetail } from "#util/prompts/locationSpec.js";
import { regExpEscape } from "#util/regExp.js";
import { arrayFilterUnique } from "@pinyinly/lib/collections";
import { invariant, nonNullable } from "@pinyinly/lib/invariant";
import isEqual from "lodash/isEqual";
import omit from "lodash/omit";
import { expect } from "vitest";
import type { z } from "zod";

function fmtChatPromptMessagesForSnapshot(
  messages: ChatPromptMessage[],
): string {
  return messages
    .map(
      (m) =>
        `\n=====================\n ${m.role.toUpperCase()} MESSAGE\n---------------------\n${m.content}\n=====================\n`,
    )
    .join(`\n\n`);
}

export function fmtChatPromptForSnapshot<Schema extends z.ZodType>(
  prompt: ChatPromptLike<Schema, unknown>,
) {
  // Make sure a title is defined.
  const meta = prompt.schema.meta();
  expect(
    meta?.title,
    `schema has a title defined (\`.meta({ title: "…" })\`)`,
  ).toBeDefined();

  const responseFormat = zodResponseFormatJson(prompt.schema);
  expect(responseFormat.name).toMatch(/^[a-zA-Z0-9_-]{1,63}$/u);

  const jsonSchema = responseFormat.schema;
  assertOpenAiCompatibleJsonSchema(jsonSchema);

  return {
    ...omit(prompt, [`messages`, `schema`]),
    messages: fmtChatPromptMessagesForSnapshot(prompt.messages),
    schema: responseFormat,
  };
}

function fmtImagePromptMessagesForSnapshot(
  messages: ImagePromptMessage[],
): string {
  return messages
    .map(
      (m) =>
        `\n=====================\n ${m.role.toUpperCase()} MESSAGE\n---------------------\n${
          m.kind === `text` ? m.content : `[ASSET: ${m.assetId}]`
        }\n=====================\n`,
    )
    .join(`\n\n`);
}

export function fmtImagePromptForSnapshot(prompt: ImagePrompt) {
  return {
    ...omit(prompt, [`messages`]),
    messages: fmtImagePromptMessagesForSnapshot(prompt.messages),
  };
}

export function assertOpenAiCompatibleJsonSchema(
  value: unknown,
  path: readonly (number | string)[] = [],
): void {
  if (value == null || typeof value !== `object`) {
    return;
  }

  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      assertOpenAiCompatibleJsonSchema(item, [...path, index]);
    }
    return;
  }

  for (const [key, child] of Object.entries(value)) {
    if (unsupportedOpenAiJsonSchemaKeywords.has(key)) {
      throw new Error(
        `OpenAI response format does not support JSON Schema keyword ${JSON.stringify(key)} at ${formatJsonSchemaPath([...path, key])}`,
      );
    }

    assertOpenAiCompatibleJsonSchema(child, [...path, key]);
  }

  const isArraySchema =
    `type` in value &&
    (value.type === `array` ||
      (Array.isArray(value.type) && value.type.includes(`array`)));

  if (isArraySchema && !(`items` in value)) {
    throw new Error(
      `OpenAI response format requires JSON Schema arrays to define "items" at ${formatJsonSchemaPath(path)}`,
    );
  }

  const isObjectSchema =
    `type` in value &&
    (value.type === `object` ||
      (Array.isArray(value.type) && value.type.includes(`object`)));
  if (isObjectSchema && `additionalProperties` in value) {
    expect(
      value.additionalProperties,
      `OpenAI response format requires "additionalProperties" to be supplied and to be false at ${formatJsonSchemaPath(path)}`,
    ).toBe(false);
  }

  assertNoMissingRequiredProperties(value);
}

function assertNoMissingRequiredProperties(schema: unknown, path = `$`): void {
  const node = schema as Record<string, unknown>;

  const properties = node[`properties`];
  if (properties != null && typeof properties === `object`) {
    const propertyKeys = Object.keys(properties);
    if (propertyKeys.length > 0) {
      const required = node[`required`];
      expect
        .soft(
          Array.isArray(required),
          `${path}: "required" must be an array if "properties" is defined`,
        )
        .toBe(true);
      if (Array.isArray(required)) {
        const requiredSet = new Set(
          required.filter(
            (entry): entry is string => typeof entry === `string`,
          ),
        );

        for (const key of propertyKeys) {
          expect
            .soft(requiredSet, `${path}: missing required property "${key}"`)
            .toContain(key);
        }
      }

      for (const [key, value] of Object.entries(
        properties as Record<string, unknown>,
      )) {
        assertNoMissingRequiredProperties(value, `${path}.${key}`);
      }
    }
  }

  const items = node[`items`];
  if (Array.isArray(items)) {
    for (let i = 0; i < items.length; i++) {
      assertNoMissingRequiredProperties(items[i], `${path}.items[${i}]`);
    }
  } else if (items != null) {
    assertNoMissingRequiredProperties(items, `${path}.items`);
  }

  for (const keyword of [`allOf`, `anyOf`, `oneOf`] as const) {
    const variants = node[keyword];
    if (Array.isArray(variants)) {
      for (let i = 0; i < variants.length; i++) {
        assertNoMissingRequiredProperties(
          variants[i],
          `${path}.${keyword}[${i}]`,
        );
      }
    }
  }

  for (const keyword of [`not`, `if`, `then`, `else`] as const) {
    const subSchema = node[keyword];
    if (subSchema != null) {
      assertNoMissingRequiredProperties(subSchema, `${path}.${keyword}`);
    }
  }

  for (const keyword of [`$defs`, `definitions`] as const) {
    const defs = node[keyword];
    if (defs != null && typeof defs === `object`) {
      for (const [key, value] of Object.entries(
        defs as Record<string, unknown>,
      )) {
        assertNoMissingRequiredProperties(value, `${path}.${keyword}.${key}`);
      }
    }
  }
}

const unsupportedOpenAiJsonSchemaKeywords = new Set([
  `maxItems`,
  `minItems`,
  `prefixItems`,
]);

function formatJsonSchemaPath(path: readonly (number | string)[]): string {
  let result = `$`;

  for (const part of path) {
    result +=
      typeof part === `number`
        ? `[${part}]`
        : /^[a-zA-Z_][a-zA-Z0-9_]*$/u.test(part)
          ? `.${part}`
          : `[${JSON.stringify(part)}]`;
  }

  return result;
}

export function makeLocationSpec(location: string): LocationSpec {
  return {
    location,
  };
}

export function regexpForMention(term: string): RegExp {
  return new RegExp(`\\b${regExpEscape(term)}\\b`, `iu`);
}

export function makeLocationSpecWithDetail(
  location: string,
): LocationSpecWithDetail {
  return {
    location,
    recognitionHooks: [`mast`, `bow`, `anchor`],
    designRules: [`Keep the hull dominant in the composition.`],
    sets: {
      arrival: makeLocationSetSpec(`arrival`),
      heart: makeLocationSetSpec(`heart`),
      below: makeLocationSetSpec(`below`),
      ascent: makeLocationSetSpec(`ascent`),
      summit: makeLocationSetSpec(`summit`),
    },
  };
}

export function makeLocationSetSpec(set: LocationSetKey): LocationSetSpec {
  return {
    purpose: `${set} purpose`,
    props: [`${set} prop`],
    designRules: [`${set} design rule`],
    canonicalFraming: `${set} canonical framing`,
  };
}

export function makeActorSpec(actorName: string): ActorSpec {
  return {
    nickname: actorName,
  };
}

export function buildCharacterCoreMeaningsUsages(
  character: HanziCharacter,
  cedictDictionary: CedictDictionary,
  completeHskVocabulary: CompleteHskVocabulary,
): CharacterCoreMeaningsSpecInputType[`usages`] {
  const usages = [];
  for (const vendorItem of completeHskVocabulary) {
    if (vendorItem.simplified.includes(character)) {
      for (const form of vendorItem.forms) {
        // We don't want to include proper nouns because the meaning of the
        // character in a proper noun may not be relevant to the character's
        // general meaning. For example, the character 兴 in 复兴 means
        // "revival" but in 兴奋 it means "excited". We want to avoid
        // including proper nouns because they may not reflect the general
        // meaning of the character.
        const isProperNoun = /[A-Z]/u.test(
          nonNullable(form.transcriptions.pinyin[0]),
        );
        if (isProperNoun) {
          continue;
        }

        // The completeHskVocabulary data has the wrong pinyin convention,
        // it uses spaces between syllables rather than spaces between
        // words, so we lookup the hanzi from CEDICT and use those pinyin
        // values instead.
        const entries = cedictDictionary.lookupHanzi(vendorItem.simplified);

        const equalPinyinEntries = entries.filter((entry) =>
          isEqual(
            matchAllPinyinUnits(pinyinNumericToDiacritic(entry.pinyin)),
            matchAllPinyinUnits(form.transcriptions.pinyin),
          ),
        );
        const matchingPinyins = equalPinyinEntries
          .map((entry) => pinyinNumericToDiacritic(entry.pinyin))
          .filter(arrayFilterUnique());
        invariant(
          matchingPinyins.length === 1,
          `expected exactly one CEDICT pinyin for ${vendorItem.simplified} with pinyin ${form.transcriptions.pinyin}, but found ${matchingPinyins.length}`,
        );

        const pinyin = nonNullable(matchingPinyins[0]);

        usages.push({
          hanzi: vendorItem.simplified,
          pinyin: pinyin,
        });
      }
    }
  }

  return usages;
}

const hsk2026LevelEntries: readonly (readonly [
  keyof Hsk2026Type,
  Hsk30Level,
])[] = [
  [`level1`, Hsk30LevelEnum[`1`]],
  [`level2`, Hsk30LevelEnum[`2`]],
  [`level3`, Hsk30LevelEnum[`3`]],
  [`level4`, Hsk30LevelEnum[`4`]],
  [`level5`, Hsk30LevelEnum[`5`]],
  [`level6`, Hsk30LevelEnum[`6`]],
  [`level7`, Hsk30LevelEnum[`7-9`]],
];

export function resolveHskLevelForWord(
  word: HanziText,
  hsk2026: Hsk2026Type,
  existingDict?: Dictionary,
): Hsk30Level | undefined {
  for (const [key, level] of hsk2026LevelEntries) {
    if (hsk2026[key].includes(word)) {
      return level;
    }
  }
  return existingDict
    ?.lookupHanzi(word)
    .map(([, meaning]) => meaning.hsk)
    .find((hsk) => hsk != null);
}

export function buildWordCurriculumMeaningsInput(
  word: HanziText,
  {
    cedictDictionary,
    cedictIds,
    existingDict,
    hsk2026,
  }: {
    cedictDictionary: CedictDictionary;
    cedictIds: CedictV2SenseIdsType;
    existingDict: Dictionary;
    hsk2026: Hsk2026Type;
  },
): WordCurriculumMeaningsInputType {
  const idsMatchIndex = getCedictV2IdsMatchIndex(cedictIds);
  const cedictEntries = cedictDictionary.lookupHanzi(word).map((entry) => {
    const [primaryPinyin, ...altPinyins] =
      extractDictionaryPinyinFromCedictEntry(entry);
    const entryId = buildCedictV2EntryId(entry);
    const idsBlock = idsMatchIndex.resolve(entryId);
    const senses = (idsBlock?.rules ?? []).map((rule) => ({
      id: rule.id,
      ref: buildCedictSenseId(
        idsBlock!.traditional,
        idsBlock!.simplified,
        idsBlock!.pinyin,
        rule.id,
      ),
      sense: rule.sense,
    }));

    return {
      traditional: entry.traditional,
      simplified: entry.simplified,
      pinyin: primaryPinyin ?? pinyinNumericToDiacritic(entry.pinyin),
      altPinyins,
      version: entry.version,
      senses,
    };
  });

  const existingEntries = existingDict
    .lookupHanzi(word)
    .map(([id, meaning]) => ({
      id,
      gloss: [...meaning.gloss],
      ...(meaning.pinyin == null ? {} : { pinyin: [...meaning.pinyin] }),
      ...(meaning.pos == null
        ? {}
        : { pos: partOfSpeechAbbreviationByPartOfSpeech[meaning.pos] }),
    }));

  const characterMeanings = splitHanziText(word).map((character) => ({
    character,
    meanings: existingDict.lookupHanzi(character).map(([id, meaning]) => ({
      id,
      gloss: [...meaning.gloss],
      ...(meaning.pinyin == null ? {} : { pinyin: [...meaning.pinyin] }),
    })),
  }));

  const hskLevel = resolveHskLevelForWord(word, hsk2026, existingDict);

  return {
    word,
    ...(hskLevel == null ? {} : { hskLevel }),
    cedictEntries,
    existingEntries,
    characterMeanings,
  };
}
