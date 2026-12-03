import { projectRoot, wikiDir as defaultWikiDir } from "#bin/util/paths.ts";
import { isHanziCharacter, splitHanziText } from "#data/hanzi.js";
import type {
  CharacterCurriculumMeaning,
  CharacterJson,
  Dictionary,
  HanziCharacter,
  HanziIds,
  HanziText,
  HanziWord,
  PartOfSpeech,
  PinyinText,
  WordCurriculumMeaning,
  WordJson,
} from "#data/model.js";
import {
  characterJsonSchema,
  partOfSpeechAbbreviationByPartOfSpeech,
  parsePartOfSpeech,
  wordJsonSchema,
} from "#data/model.js";
import { pinyinNumericToDiacritic } from "#data/pinyin.ts";
import {
  hanziFromHanziWord,
  loadDictionary,
  meaningKeyFromHanziWord,
} from "#dictionary.ts";
import type {
  CedictDictionary,
  CedictV2SenseIdsType,
  findCedictSenseById,
} from "#test/data/cedict.ts";
import {
  buildCedictSenseId,
  buildCedictV2EntryId,
  extractDictionaryPinyinFromCedictEntry,
  extractDictionaryPinyinFromCedictSense,
  getCedictV2IdsMatchIndex,
  loadCedictDictionary,
  loadCedictV2Ids,
} from "#test/data/cedict.ts";
import type { Hsk2026Type } from "#test/data/hsk.ts";
import { loadHsk2026 } from "#test/data/hsk.ts";
import type { CharacterCurriculumMeaningsInputType } from "#util/prompts/characterCurriculumMeanings.ts";
import {
  characterCurriculumMeaningsPromptOutputSchema,
  transformCharacterCurriculumMeaningsOutput,
} from "#util/prompts/characterCurriculumMeanings.ts";
import type { WordCurriculumMeaningsInputType } from "#util/prompts/wordCurriculumMeanings.ts";
import {
  transformWordCurriculumMeaningsOutput,
  wordCurriculumMeaningsPromptOutputSchema,
} from "#util/prompts/wordCurriculumMeanings.ts";
import {
  buildWordCurriculumMeaningsInput,
  resolveHskLevelForWord,
} from "#test/util/prompts/helpers.ts";
import { arrayFilterUnique } from "@pinyinly/lib/collections";
import { existsSync, mkdir, readFile, writeFile } from "@pinyinly/lib/fs";
import { nonNullable } from "@pinyinly/lib/invariant";
import { writeJsonFileIfChanged } from "@pinyinly/lib/jsonfmt";
import isEqual from "lodash/isEqual";
import path from "node:path";
import yargs from "yargs";
import { z } from "zod";

const curriculumModeSchema = z.enum([`characters`, `words`, `auto`]);
export type CurriculumMode = z.infer<typeof curriculumModeSchema>;

export type PrepareBatchItem =
  | ({ kind: `character` } & CharacterCurriculumMeaningsInputType)
  | ({ kind: `word` } & WordCurriculumMeaningsInputType);

export type PrepareManifest = {
  charactersCount: number;
  wordsCount: number;
  characterBatches: string[];
  wordBatches: string[];
  skippedNotInCedict: string[];
  skippedMissingCharacterJson: string[];
  skippedExistingFiles: string[];
  warnings: string[];
};

export type ApplyOutputRecord = {
  hanzi: string;
  meanings: unknown[];
};

export type ApplyErrorRecord = {
  hanzi: string;
  kind: `character` | `word`;
  error: string;
};

export type ApplySummary = {
  applied: string[];
  unchanged: string[];
  failed: ApplyErrorRecord[];
};

export type CurriculumCliDeps = {
  cedictDictionary: CedictDictionary;
  cedictIds: CedictV2SenseIdsType;
  existingDict: Dictionary;
  hsk2026: Hsk2026Type;
  wikiDir: string;
  findCedictSenseById?: typeof findCedictSenseById;
  extractDictionaryPinyinFromCedictSense?: typeof extractDictionaryPinyinFromCedictSense;
};

const applyRecordSchema = z.object({
  hanzi: z
    .string()
    .min(1)
    .refine(
      (s) => !s.includes(`/`) && !s.includes(`\\`) && s !== `.` && s !== `..`,
      `hanzi must not contain path separators or dot segments`,
    ),
  meanings: z.array(z.unknown()),
});

/**
 * Parses comma- or whitespace-separated Hanzi tokens from CLI flags or files.
 */
export function parseWordsInput(
  wordsArg?: string,
  fileContent?: string,
): HanziText[] {
  const tokens: HanziText[] = [];
  if (wordsArg != null) {
    for (const part of wordsArg.split(/[\s,]+/u)) {
      const trimmed = part.trim();
      if (trimmed.length > 0) {
        tokens.push(trimmed as HanziText);
      }
    }
  }
  if (fileContent != null) {
    for (const rawLine of fileContent.split(/\r?\n/u)) {
      const noComment = rawLine.replace(/#.*$/u, ``).trim();
      for (const part of noComment.split(/[\s,]+/u)) {
        const trimmed = part.trim();
        if (trimmed.length > 0) {
          tokens.push(trimmed as HanziText);
        }
      }
    }
  }
  return tokens.filter(arrayFilterUnique());
}

/**
 * Builds the `prepare` input payload for a single Hanzi character, filtering out
 * surname-only capitalized CEDICT entries when standard lowercase entries exist.
 */
export function buildCharacterCurriculumMeaningsInput(
  character: HanziCharacter,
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
): CharacterCurriculumMeaningsInputType {
  const idsMatchIndex = getCedictV2IdsMatchIndex(cedictIds);
  const rawEntries = cedictDictionary.lookupHanzi(character);
  const hasLowercaseEntry = rawEntries.some(
    (entry) => !/^[A-Z]/u.test(entry.pinyin),
  );
  const filteredEntries = hasLowercaseEntry
    ? rawEntries.filter((entry) => !/^[A-Z]/u.test(entry.pinyin))
    : rawEntries;

  const cedictEntries = filteredEntries.map((entry) => {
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
    .lookupHanzi(character)
    .map(([id, meaning]) => ({
      id,
      gloss: [...meaning.gloss],
      ...(meaning.pinyin == null ? {} : { pinyin: [...meaning.pinyin] }),
      ...(meaning.pos == null
        ? {}
        : { pos: partOfSpeechAbbreviationByPartOfSpeech[meaning.pos] }),
    }));

  const hskLevel = resolveHskLevelForWord(character, hsk2026, existingDict);

  return {
    character,
    ...(hskLevel == null ? {} : { hskLevel }),
    cedictEntries,
    existingEntries,
  };
}

function toCompactCharacterPayload(
  input: CharacterCurriculumMeaningsInputType,
) {
  return {
    hanzi: input.character,
    kind: `character` as const,
    ...(input.hskLevel == null ? {} : { hskLevel: input.hskLevel }),
    cedictEntries: input.cedictEntries.map((entry) => ({
      traditional: entry.traditional,
      simplified: entry.simplified,
      pinyin: entry.pinyin,
      ...(entry.altPinyins.length > 0 ? { altPinyins: entry.altPinyins } : {}),
      senses: entry.senses.map((s) => ({ id: s.id, sense: s.sense })),
    })),
    ...(input.existingEntries.length > 0
      ? { existingEntries: input.existingEntries }
      : {}),
  };
}

function toCompactWordPayload(input: WordCurriculumMeaningsInputType) {
  return {
    hanzi: input.word,
    kind: `word` as const,
    ...(input.hskLevel == null ? {} : { hskLevel: input.hskLevel }),
    cedictEntries: input.cedictEntries.map((entry) => ({
      traditional: entry.traditional,
      simplified: entry.simplified,
      pinyin: entry.pinyin,
      ...(entry.altPinyins.length > 0 ? { altPinyins: entry.altPinyins } : {}),
      senses: entry.senses.map((s) => ({ id: s.id, sense: s.sense })),
    })),
    ...(input.existingEntries.length > 0
      ? { existingEntries: input.existingEntries }
      : {}),
    characterMeanings: input.characterMeanings,
  };
}

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Generates compact JSON batch files for single characters and multi-character
 * words, optionally discovering missing constituent characters automatically.
 */
export async function prepareCurriculumBatches(
  options: {
    words: readonly HanziText[];
    mode?: CurriculumMode;
    includeMissingChars?: boolean;
    skipExistingFiles?: boolean;
    batchSize?: number;
    outDir: string;
  },
  deps?: Partial<CurriculumCliDeps>,
): Promise<PrepareManifest> {
  const resolvedDeps = await resolveCliDeps(deps);
  const mode = options.mode ?? `auto`;
  const includeMissingChars = options.includeMissingChars ?? true;
  const skipExistingFiles = options.skipExistingFiles ?? false;
  const batchSize = Math.max(1, options.batchSize ?? 15);

  const targetChars = new Set<HanziCharacter>();
  const targetWords = new Set<HanziText>();
  const skippedNotInCedict: string[] = [];
  const skippedMissingCharacterJson: string[] = [];
  const skippedExistingFiles: string[] = [];
  const warnings: string[] = [];

  for (const token of options.words) {
    if (isHanziCharacter(token)) {
      if (mode === `words`) {
        continue;
      }
      targetChars.add(token);
    } else {
      if (mode === `characters`) {
        if (includeMissingChars) {
          for (const ch of splitHanziText(token)) {
            if (resolvedDeps.existingDict.lookupHanzi(ch).length === 0) {
              targetChars.add(ch);
            }
          }
        }
        continue;
      }
      targetWords.add(token);
      if (mode === `auto` && includeMissingChars) {
        for (const ch of splitHanziText(token)) {
          if (resolvedDeps.existingDict.lookupHanzi(ch).length === 0) {
            targetChars.add(ch);
          }
        }
      }
    }
  }

  const characterPayloads: ReturnType<typeof toCompactCharacterPayload>[] = [];
  for (const character of targetChars) {
    const charJsonPath = path.join(
      resolvedDeps.wikiDir,
      character,
      `character.json`,
    );
    if (!existsSync(charJsonPath)) {
      skippedMissingCharacterJson.push(character);
      continue;
    }

    const characterJson = characterJsonSchema.parse(
      JSON.parse(await readFile(charJsonPath, `utf8`)) as unknown,
    );
    if (characterJson.canonicalForm != null) {
      warnings.push(
        `${character} has canonicalForm=${characterJson.canonicalForm}; skipping`,
      );
      continue;
    }
    if (skipExistingFiles && characterJson.curriculumMeanings != null) {
      skippedExistingFiles.push(character);
      continue;
    }
    if (characterJson.mnemonic?.hints != null) {
      warnings.push(
        `${character} already has ${characterJson.mnemonic.hints.length} mnemonic.hints; curriculumMeanings count must match`,
      );
    }

    const input = buildCharacterCurriculumMeaningsInput(
      character,
      resolvedDeps,
    );
    if (input.cedictEntries.length === 0) {
      skippedNotInCedict.push(character);
      continue;
    }
    characterPayloads.push(toCompactCharacterPayload(input));
  }

  const wordPayloads: ReturnType<typeof toCompactWordPayload>[] = [];
  for (const word of targetWords) {
    const wordJsonPath = path.join(resolvedDeps.wikiDir, word, `word.json`);
    if (skipExistingFiles && existsSync(wordJsonPath)) {
      skippedExistingFiles.push(word);
      continue;
    }

    const input = buildWordCurriculumMeaningsInput(word, resolvedDeps);
    if (input.cedictEntries.length === 0) {
      skippedNotInCedict.push(word);
      continue;
    }
    wordPayloads.push(toCompactWordPayload(input));
  }

  await mkdir(options.outDir, { recursive: true });
  const characterBatches: string[] = [];
  const wordBatches: string[] = [];

  if (characterPayloads.length > 0) {
    const charsDir = path.join(options.outDir, `characters`);
    await mkdir(charsDir, { recursive: true });
    for (const [index, items] of chunkArray(
      characterPayloads,
      batchSize,
    ).entries()) {
      const fileName = `batch-${String(index + 1).padStart(3, `0`)}.json`;
      const batchPath = path.join(charsDir, fileName);
      await writeFile(
        batchPath,
        JSON.stringify({ kind: `character`, items }, null, 2) + `\n`,
        `utf8`,
      );
      characterBatches.push(batchPath);
    }
  }

  if (wordPayloads.length > 0) {
    const wordsDir = path.join(options.outDir, `words`);
    await mkdir(wordsDir, { recursive: true });
    for (const [index, items] of chunkArray(
      wordPayloads,
      batchSize,
    ).entries()) {
      const fileName = `batch-${String(index + 1).padStart(3, `0`)}.json`;
      const batchPath = path.join(wordsDir, fileName);
      await writeFile(
        batchPath,
        JSON.stringify({ kind: `word`, items }, null, 2) + `\n`,
        `utf8`,
      );
      wordBatches.push(batchPath);
    }
  }

  const manifest: PrepareManifest = {
    charactersCount: characterPayloads.length,
    wordsCount: wordPayloads.length,
    characterBatches,
    wordBatches,
    skippedNotInCedict,
    skippedMissingCharacterJson,
    skippedExistingFiles,
    warnings,
  };

  await writeFile(
    path.join(options.outDir, `manifest.json`),
    JSON.stringify(manifest, null, 2) + `\n`,
    `utf8`,
  );

  return manifest;
}

/**
 * Parses generated output records from a JSON array, `{ items: [...] }`, or JSONL file.
 */
export async function readApplyOutputRecords(
  inputPaths: readonly string[],
): Promise<ApplyOutputRecord[]> {
  const records: ApplyOutputRecord[] = [];
  for (const inputPath of inputPaths) {
    const rawText = (await readFile(inputPath, `utf8`)).trim();
    if (rawText.length === 0) {
      continue;
    }

    if (rawText.startsWith(`[`) || rawText.startsWith(`{`)) {
      try {
        const parsed = JSON.parse(rawText) as unknown;
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            records.push(applyRecordSchema.parse(item));
          }
          continue;
        }
        if (
          typeof parsed === `object` &&
          parsed != null &&
          `items` in parsed &&
          Array.isArray(parsed.items)
        ) {
          for (const item of (parsed as { items: unknown[] }).items) {
            records.push(applyRecordSchema.parse(item));
          }
          continue;
        }
        records.push(applyRecordSchema.parse(parsed));
        continue;
      } catch {
        // Fall through to JSONL parsing when multiple top-level JSON lines exist.
      }
    }

    for (const line of rawText.split(/\r?\n/u)) {
      const trimmed = line.trim();
      if (trimmed.length === 0) {
        continue;
      }
      records.push(applyRecordSchema.parse(JSON.parse(trimmed)));
    }
  }

  return records;
}

type OverlayEntry = {
  id: HanziWord;
  gloss: string[];
  pinyin?: PinyinText[];
  pos?: PartOfSpeech;
  hsk?: WordCurriculumMeaning[`hsk30`];
};

function createDictionaryOverlay(existingDict: Dictionary) {
  const entriesByHanzi = new Map<HanziText, OverlayEntry[]>();
  const glossPinyinOwners = new Map<string, Set<HanziWord>>();
  const hanziPosPinyinOwners = new Map<string, Set<HanziWord>>();

  for (const [id, meaning] of existingDict.allEntries) {
    const hanzi = hanziFromHanziWord(id);
    const list = entriesByHanzi.get(hanzi) ?? [];
    list.push({
      id,
      gloss: [...meaning.gloss],
      ...(meaning.pinyin == null ? {} : { pinyin: [...meaning.pinyin] }),
      ...(meaning.pos == null ? {} : { pos: meaning.pos }),
      ...(meaning.hsk == null ? {} : { hsk: meaning.hsk }),
    });
    entriesByHanzi.set(hanzi, list);

    const primaryGloss = nonNullable(meaning.gloss[0]);
    const primaryPinyin = meaning.pinyin?.[0];
    const gpKey = `${primaryGloss}:${primaryPinyin ?? `<nullish>`}`;
    const gpSet = glossPinyinOwners.get(gpKey) ?? new Set();
    gpSet.add(id);
    glossPinyinOwners.set(gpKey, gpSet);

    const hppKey = `${hanzi}:${meaning.pos}:${meaning.pinyin}`;
    const hppSet = hanziPosPinyinOwners.get(hppKey) ?? new Set();
    hppSet.add(id);
    hanziPosPinyinOwners.set(hppKey, hppSet);
  }

  function removeHanzi(hanzi: HanziText) {
    const prev = entriesByHanzi.get(hanzi);
    if (prev == null) {
      return;
    }
    for (const entry of prev) {
      const gpKey = `${nonNullable(entry.gloss[0])}:${entry.pinyin?.[0] ?? `<nullish>`}`;
      glossPinyinOwners.get(gpKey)?.delete(entry.id);
      const hppKey = `${hanzi}:${entry.pos}:${entry.pinyin}`;
      hanziPosPinyinOwners.get(hppKey)?.delete(entry.id);
    }
    entriesByHanzi.delete(hanzi);
  }

  function setHanziMeanings(
    hanzi: HanziText,
    meanings: readonly (CharacterCurriculumMeaning | WordCurriculumMeaning)[],
  ) {
    removeHanzi(hanzi);
    const next: OverlayEntry[] = [];
    for (const meaning of meanings) {
      const gloss = [meaning.gloss, ...(meaning.altGlosses ?? [])];
      const pinyin = [meaning.pinyin, ...(meaning.altPinyin ?? [])];
      const pos =
        meaning.partOfSpeech == null
          ? undefined
          : parsePartOfSpeech(meaning.partOfSpeech);
      const entry: OverlayEntry = {
        id: meaning.id,
        gloss,
        pinyin,
        ...(pos == null ? {} : { pos }),
        ...(meaning.hsk30 == null ? {} : { hsk: meaning.hsk30 }),
      };
      next.push(entry);

      const gpKey = `${gloss[0]}:${pinyin[0]}`;
      const gpSet = glossPinyinOwners.get(gpKey) ?? new Set();
      gpSet.add(meaning.id);
      glossPinyinOwners.set(gpKey, gpSet);

      const hppKey = `${hanzi}:${pos}:${pinyin}`;
      const hppSet = hanziPosPinyinOwners.get(hppKey) ?? new Set();
      hppSet.add(meaning.id);
      hanziPosPinyinOwners.set(hppKey, hppSet);
    }
    entriesByHanzi.set(hanzi, next);
  }

  function assertUnique(
    hanzi: HanziText,
    meanings: readonly (CharacterCurriculumMeaning | WordCurriculumMeaning)[],
  ) {
    const seenGp = new Set<string>();
    for (const meaning of meanings) {
      const gpKey = `${meaning.gloss}:${meaning.pinyin}`;
      if (seenGp.has(gpKey)) {
        throw new Error(
          `Duplicate (primary gloss, primary pinyin) "${gpKey}" within ${hanzi}`,
        );
      }
      seenGp.add(gpKey);
      const existingGp = [...(glossPinyinOwners.get(gpKey) ?? [])].filter(
        (id) => hanziFromHanziWord(id) !== hanzi,
      );
      if (existingGp.length > 0) {
        throw new Error(
          `Duplicate (primary gloss, primary pinyin) "${gpKey}" conflicts with ${existingGp.join(`, `)}`,
        );
      }
    }

    const seenHpp = new Set<string>();
    for (const meaning of meanings) {
      const pos =
        meaning.partOfSpeech == null
          ? undefined
          : parsePartOfSpeech(meaning.partOfSpeech);
      const pinyin = [meaning.pinyin, ...(meaning.altPinyin ?? [])];
      const hppKey = `${hanzi}:${pos}:${pinyin}`;
      if (seenHpp.has(hppKey)) {
        throw new Error(
          `Duplicate (hanzi, part-of-speech, pinyin) "${hppKey}" within ${hanzi}`,
        );
      }
      seenHpp.add(hppKey);
    }
  }

  function asDictionaryView(): Dictionary {
    return {
      ...existingDict,
      lookupHanzi(h: HanziCharacter) {
        return (entriesByHanzi.get(h) ?? []).map(
          (entry) => [entry.id, entry] as const,
        );
      },
    };
  }

  return {
    assertUnique,
    setHanziMeanings,
    asDictionaryView,
  };
}

async function assertCedictSensePinyinMatches(
  meanings: readonly (CharacterCurriculumMeaning | WordCurriculumMeaning)[],
  extractPinyinFn: typeof extractDictionaryPinyinFromCedictSense,
) {
  for (const meaning of meanings) {
    const firstCedict = meaning.cedict?.[0];
    if (firstCedict == null) {
      continue;
    }
    const expectedPinyin = await extractPinyinFn(firstCedict);
    if (expectedPinyin == null) {
      throw new Error(
        `Unable to resolve primary CEDICT ref "${firstCedict}" for ${meaning.id}`,
      );
    }
    const actualPinyin = [meaning.pinyin, ...(meaning.altPinyin ?? [])];
    if (!isEqual(actualPinyin, expectedPinyin)) {
      throw new Error(
        `Pinyin ${JSON.stringify(actualPinyin)} for ${meaning.id} does not match primary CEDICT sense "${firstCedict}" (${JSON.stringify(expectedPinyin)})`,
      );
    }
  }
}

/**
 * Validates raw agent outputs against schema/CEDICT/lint/uniqueness rules and
 * writes `character.json` / `word.json` files deterministically.
 */
export async function applyCurriculumOutputs(
  options: {
    inputPaths: readonly string[];
    dryRun?: boolean;
    errorsOut?: string;
  },
  deps?: Partial<CurriculumCliDeps>,
): Promise<ApplySummary> {
  const resolvedDeps = await resolveCliDeps(deps);
  const extractPinyinFn =
    resolvedDeps.extractDictionaryPinyinFromCedictSense ??
    extractDictionaryPinyinFromCedictSense;
  const dryRun = options.dryRun ?? false;
  const records = await readApplyOutputRecords(options.inputPaths);

  const charRecords = records.filter((r) =>
    isHanziCharacter(r.hanzi as HanziText),
  );
  const wordRecords = records.filter(
    (r) => !isHanziCharacter(r.hanzi as HanziText),
  );

  const overlay = createDictionaryOverlay(resolvedDeps.existingDict);
  const applied: string[] = [];
  const unchanged: string[] = [];
  const failed: ApplyErrorRecord[] = [];

  for (const record of charRecords) {
    const character = record.hanzi as HanziCharacter;
    try {
      const charJsonPath = path.join(
        resolvedDeps.wikiDir,
        character,
        `character.json`,
      );
      if (!existsSync(charJsonPath)) {
        throw new Error(`Missing character.json at ${charJsonPath}`);
      }

      const existingCharacterJson = characterJsonSchema.parse(
        JSON.parse(await readFile(charJsonPath, `utf8`)) as unknown,
      );
      const input = buildCharacterCurriculumMeaningsInput(character, {
        ...resolvedDeps,
        existingDict: overlay.asDictionaryView(),
      });
      const parsedRaw = characterCurriculumMeaningsPromptOutputSchema.parse({
        meanings: record.meanings,
      });
      const transformed = transformCharacterCurriculumMeaningsOutput(
        input,
        parsedRaw,
      );

      await assertCedictSensePinyinMatches(transformed, extractPinyinFn);
      overlay.assertUnique(character, transformed);

      if (existingCharacterJson.mnemonic?.hints != null) {
        if (
          existingCharacterJson.mnemonic.hints.length !== transformed.length
        ) {
          throw new Error(
            `${character} has ${existingCharacterJson.mnemonic.hints.length} mnemonic.hints but ${transformed.length} curriculumMeanings`,
          );
        }
        const keys = new Set(
          transformed.map((m) => meaningKeyFromHanziWord(m.id)),
        );
        for (const hint of existingCharacterJson.mnemonic.hints) {
          if (!keys.has(hint.meaningKey)) {
            throw new Error(
              `${character} mnemonic.hints references missing meaningKey "${hint.meaningKey}"`,
            );
          }
        }
      }

      const priorById = new Map(
        (existingCharacterJson.curriculumMeanings ?? []).map((m) => [m.id, m]),
      );
      const mergedMeanings: CharacterCurriculumMeaning[] = transformed.map(
        (meaning) => {
          const prior = priorById.get(meaning.id);
          return {
            ...meaning,
            ...(prior?.branches == null ? {} : { branches: prior.branches }),
            ...(prior?.pinyinExceptions == null
              ? {}
              : { pinyinExceptions: prior.pinyinExceptions }),
          };
        },
      );

      let nextMnemonic = existingCharacterJson.mnemonic;
      if (
        nextMnemonic == null &&
        existingCharacterJson.decompositions != null
      ) {
        const decompKeys = Object.keys(existingCharacterJson.decompositions);
        if (decompKeys.length === 1) {
          nextMnemonic = { decomposition: decompKeys[0]! as HanziIds };
        }
      }

      const nextCharacterJson: CharacterJson = characterJsonSchema.parse({
        ...existingCharacterJson,
        ...(nextMnemonic == null ? {} : { mnemonic: nextMnemonic }),
        curriculumMeanings: mergedMeanings,
      });

      overlay.setHanziMeanings(character, mergedMeanings);

      if (dryRun) {
        applied.push(character);
      } else {
        const changed = await writeJsonFileIfChanged(
          charJsonPath,
          nextCharacterJson,
        );
        if (changed) {
          applied.push(character);
        } else {
          unchanged.push(character);
        }
      }
    } catch (error) {
      failed.push({
        hanzi: character,
        kind: `character`,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  for (const record of wordRecords) {
    const word = record.hanzi as HanziText;
    try {
      const input = buildWordCurriculumMeaningsInput(word, {
        ...resolvedDeps,
        existingDict: overlay.asDictionaryView(),
      });
      const parsedRaw = wordCurriculumMeaningsPromptOutputSchema.parse({
        meanings: record.meanings,
      });
      const transformed = transformWordCurriculumMeaningsOutput(
        input,
        parsedRaw,
      );

      await assertCedictSensePinyinMatches(transformed, extractPinyinFn);
      overlay.assertUnique(word, transformed);

      const wordJson: WordJson = wordJsonSchema.parse({
        hanzi: word,
        curriculumMeanings: transformed,
      });
      const wordJsonPath = path.join(resolvedDeps.wikiDir, word, `word.json`);

      overlay.setHanziMeanings(word, transformed);

      if (dryRun) {
        applied.push(word);
      } else {
        await mkdir(path.dirname(wordJsonPath), { recursive: true });
        const changed = await writeJsonFileIfChanged(wordJsonPath, wordJson);
        if (changed) {
          applied.push(word);
        } else {
          unchanged.push(word);
        }
      }
    } catch (error) {
      failed.push({
        hanzi: word,
        kind: `word`,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  if (options.errorsOut != null) {
    await mkdir(path.dirname(options.errorsOut), { recursive: true });
    await writeFile(
      options.errorsOut,
      JSON.stringify(failed, null, 2) + `\n`,
      `utf8`,
    );
  }

  return { applied, unchanged, failed };
}

async function resolveCliDeps(
  partial?: Partial<CurriculumCliDeps>,
): Promise<CurriculumCliDeps> {
  const [cedictDictionary, cedictIds, existingDict, hsk2026] =
    await Promise.all([
      partial?.cedictDictionary ?? loadCedictDictionary(),
      partial?.cedictIds ?? loadCedictV2Ids(),
      partial?.existingDict ?? loadDictionary(),
      partial?.hsk2026 ?? loadHsk2026(),
    ]);

  return {
    cedictDictionary,
    cedictIds,
    existingDict,
    hsk2026,
    wikiDir: partial?.wikiDir ?? defaultWikiDir,
    findCedictSenseById: partial?.findCedictSenseById,
    extractDictionaryPinyinFromCedictSense:
      partial?.extractDictionaryPinyinFromCedictSense,
  };
}

function resolveUserPath(filePath: string): string {
  if (path.isAbsolute(filePath)) {
    return filePath;
  }
  const cwdCandidate = path.resolve(process.cwd(), filePath);
  if (existsSync(cwdCandidate)) {
    return cwdCandidate;
  }
  return path.resolve(projectRoot, filePath);
}

const isEntrypoint =
  process.argv[1] != null &&
  path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isEntrypoint) {
  await yargs(process.argv.slice(2))
    .scriptName(`curriculumMeanings`)
    .command(
      `prepare`,
      `Prepare compact JSON batches for curriculumMeanings generation`,
      (cmd) =>
        cmd
          .option(`words`, {
            type: `string`,
            describe: `Comma- or whitespace-separated Hanzi targets`,
          })
          .option(`file`, {
            type: `string`,
            describe: `Path to newline-separated Hanzi file`,
          })
          .option(`mode`, {
            choices: [`characters`, `words`, `auto`] as const,
            default: `auto`,
          })
          .option(`include-missing-chars`, {
            type: `boolean`,
            default: true,
          })
          .option(`skip-existing-files`, {
            type: `boolean`,
            default: false,
          })
          .option(`batch-size`, {
            type: `number`,
            default: 15,
          })
          .option(`out-dir`, {
            type: `string`,
            demandOption: true,
          }),
      async (argv) => {
        const fileContent =
          argv.file == null
            ? undefined
            : await readFile(resolveUserPath(argv.file), `utf8`);
        const words = parseWordsInput(argv.words, fileContent);
        const manifest = await prepareCurriculumBatches({
          words,
          mode: curriculumModeSchema.parse(argv.mode),
          includeMissingChars: argv.includeMissingChars,
          skipExistingFiles: argv.skipExistingFiles,
          batchSize: argv.batchSize,
          outDir: path.resolve(process.cwd(), argv.outDir),
        });
        process.stdout.write(`${JSON.stringify(manifest, null, 2)}\n`);
      },
    )
    .command(
      `apply`,
      `Validate and apply generated curriculumMeanings JSON into wiki files`,
      (cmd) =>
        cmd
          .option(`input`, {
            type: `array`,
            string: true,
            demandOption: true,
            describe: `One or more JSON/JSONL output files`,
          })
          .option(`dry-run`, {
            type: `boolean`,
            default: false,
          })
          .option(`errors-out`, {
            type: `string`,
            describe: `Optional path to write failed records JSON`,
          }),
      async (argv) => {
        const summary = await applyCurriculumOutputs({
          inputPaths: argv.input.map((p) => resolveUserPath(p)),
          dryRun: argv.dryRun,
          errorsOut:
            argv.errorsOut == null
              ? undefined
              : path.resolve(process.cwd(), argv.errorsOut),
        });
        process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
        if (summary.failed.length > 0) {
          process.exitCode = 1;
        }
      },
    )
    .demandCommand(1)
    .strict()
    .help()
    .parseAsync();
}
