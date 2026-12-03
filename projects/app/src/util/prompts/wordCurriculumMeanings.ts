import { splitHanziText } from "@/data/hanzi";
import {
  characterExampleSentenceSchema,
  hanziWordSchema,
  partOfSpeechAbbreviationByName,
  partOfSpeechNameSchema,
  pinyinTextSchema,
} from "@/data/model";
import type {
  CedictReference,
  HanziCharacter,
  HanziText,
  HanziWord,
  Hsk30Level,
  PartOfSpeechAbbr,
  PinyinText,
  WordCurriculumMeaning,
} from "@/data/model";
import { buildHanziWord, meaningKeyFromHanziWord } from "@/dictionary";
import type { ChatPrompt, ChatPromptMessage } from "@/server/lib/ai";
import { renderPromptTemplate } from "@/util/prompts/shared";
import {
  arrayFilterUnique,
  mergeSortComparators,
  sortComparatorNumber,
  sortComparatorString,
} from "@pinyinly/lib/collections";
import { invariant, nonNullable } from "@pinyinly/lib/invariant";
import type { DeepReadonly } from "ts-essentials";
import { z } from "zod";

export type CedictPromptEntry = DeepReadonly<{
  traditional: string;
  simplified: string;
  pinyin: PinyinText;
  altPinyins: PinyinText[];
  version: 1 | 2;
  senses: { id: string; ref: CedictReference; sense: string }[];
}>;

export type ExistingCurriculumEntry = DeepReadonly<{
  id: HanziWord;
  gloss: string[];
  pinyin?: PinyinText[];
  pos?: PartOfSpeechAbbr;
}>;

export type WordCurriculumMeaningsInputType = {
  word: HanziText;
  hskLevel?: Hsk30Level;
  cedictEntries: DeepReadonly<CedictPromptEntry[]>;
  existingEntries: DeepReadonly<ExistingCurriculumEntry[]>;
  characterMeanings: DeepReadonly<
    {
      character: HanziCharacter;
      meanings: { id: HanziWord; gloss: string[]; pinyin?: PinyinText[] }[];
    }[]
  >;
};

export const curriculumMeaningPromptItemFields = {
  meaningKey: z.string(),
  gloss: z.string(),
  altGlosses: z.array(z.string()),
  pinyin: z.string(),
  altPinyin: z.array(z.string()),
  partOfSpeech: partOfSpeechNameSchema.nullable(),
  description: z.string(),
  exampleSentence: z
    .object({
      hanzi: z.string(),
      pinyin: z.string(),
      translation: z.string(),
    })
    .strict()
    .nullable(),
  cedictSenseIds: z.array(z.string()),
};

export const wordCurriculumMeaningsPromptOutputSchema = z
  .object({
    meanings: z.array(
      z
        .object({
          meaningKey: curriculumMeaningPromptItemFields.meaningKey,
          gloss: curriculumMeaningPromptItemFields.gloss,
          altGlosses: curriculumMeaningPromptItemFields.altGlosses,
          pinyin: curriculumMeaningPromptItemFields.pinyin,
          altPinyin: curriculumMeaningPromptItemFields.altPinyin,
          partOfSpeech: curriculumMeaningPromptItemFields.partOfSpeech,
          description: curriculumMeaningPromptItemFields.description,
          exampleSentence: curriculumMeaningPromptItemFields.exampleSentence,
          charSenses: z.array(z.string().nullable()),
          cedictSenseIds: curriculumMeaningPromptItemFields.cedictSenseIds,
        })
        .strict(),
    ),
  })
  .strict()
  .meta({ title: `wordCurriculumMeaningsSchema` });

export type CurriculumMeaningRawItem = {
  meaningKey: string;
  gloss: string;
  altGlosses: string[];
  pinyin: string;
  altPinyin: string[];
  partOfSpeech: z.infer<typeof partOfSpeechNameSchema> | null;
  description: string;
  exampleSentence: {
    hanzi: string;
    pinyin: string;
    translation: string;
  } | null;
  cedictSenseIds: string[];
};

const MAX_PRIMARY_GLOSS_WORDS = 5;
const BANNED_GLOSS_REGEX = /measure ?word|radical|particle/iu;
const BANNED_MEANING_KEY_REGEX = /measure ?word|radical/iu;

/**
 * Validates gloss formatting constraints matching `dictionary.test.ts` lint checks.
 */
function assertValidCurriculumGlosses(
  id: HanziWord,
  gloss: string,
  altGlosses: readonly string[],
): void {
  invariant(gloss.length > 0, `Empty primary gloss for ${id}`);
  const wordCount = gloss.match(/[^\s]+/gu)?.length ?? 0;
  invariant(
    wordCount <= MAX_PRIMARY_GLOSS_WORDS,
    `Primary gloss "${gloss}" for ${id} exceeds ${MAX_PRIMARY_GLOSS_WORDS} words`,
  );

  for (const item of [gloss, ...altGlosses]) {
    invariant(
      !/,|;/u.test(item),
      `Gloss "${item}" for ${id} must not contain commas or semicolons`,
    );
    invariant(
      !BANNED_GLOSS_REGEX.test(item),
      `Gloss "${item}" for ${id} must not contain banned meta labels`,
    );
  }
}

/**
 * Validates and transforms common curriculum-meaning fields shared between
 * single-character and multi-character curriculum generators.
 */
export function normalizeAndValidateCurriculumMeanings<
  TRaw extends CurriculumMeaningRawItem,
  TPinyin extends PinyinText,
  TOut,
>({
  hanzi,
  hskLevel,
  cedictEntries,
  existingEntries,
  rawMeanings,
  parsePinyin,
  mapExtra,
}: {
  hanzi: HanziText;
  hskLevel?: Hsk30Level;
  cedictEntries: DeepReadonly<CedictPromptEntry[]>;
  existingEntries: DeepReadonly<ExistingCurriculumEntry[]>;
  rawMeanings: readonly TRaw[];
  parsePinyin: (raw: string) => TPinyin;
  mapExtra: (raw: TRaw, id: HanziWord) => TOut;
}): (Omit<WordCurriculumMeaning, `pinyin` | `altPinyin` | `charSenses`> & {
  pinyin: TPinyin;
  altPinyin?: TPinyin[];
} & TOut)[] {
  invariant(
    rawMeanings.length > 0,
    `Expected at least one meaning for ${hanzi}`,
  );

  const validPinyins = new Set<PinyinText>(
    cedictEntries.flatMap((entry) => [entry.pinyin, ...entry.altPinyins]),
  );
  const cedictRefBySenseId = new Map<string, CedictReference>(
    cedictEntries.flatMap((entry) =>
      entry.senses.map((s) => [s.id, s.ref] as const),
    ),
  );
  const seenIds = new Set<HanziWord>();
  const existingKeys = new Set(
    existingEntries.map((entry) => meaningKeyFromHanziWord(entry.id)),
  );
  const meaningKeys: string[] = [];

  const meanings = rawMeanings.map((raw) => {
    invariant(
      /^[a-zA-Z0-9]+$/u.test(raw.meaningKey) &&
        (existingKeys.has(raw.meaningKey) ||
          !BANNED_MEANING_KEY_REGEX.test(raw.meaningKey)),
      `Invalid meaningKey "${raw.meaningKey}" for ${hanzi}`,
    );
    const id = buildHanziWord(hanzi, raw.meaningKey);
    invariant(!seenIds.has(id), `Duplicate meaning id "${id}"`);
    seenIds.add(id);
    meaningKeys.push(raw.meaningKey);

    const gloss = raw.gloss.trim();
    const altGlosses = raw.altGlosses
      .map((g) => g.trim())
      .filter((g) => g.length > 0 && g !== gloss)
      .filter(arrayFilterUnique());
    assertValidCurriculumGlosses(id, gloss, altGlosses);

    const pinyin = parsePinyin(raw.pinyin.trim());
    if (validPinyins.size > 0) {
      invariant(
        validPinyins.has(pinyin),
        `Pinyin "${pinyin}" for ${id} not found in supplied CEDICT entries (${[...validPinyins].join(`, `)})`,
      );
    }

    const altPinyin = raw.altPinyin
      .map((p) => parsePinyin(p.trim()))
      .filter((p) => p !== pinyin)
      .filter(arrayFilterUnique());
    if (validPinyins.size > 0) {
      for (const alt of altPinyin) {
        invariant(
          validPinyins.has(alt),
          `Alt pinyin "${alt}" for ${id} not found in supplied CEDICT entries`,
        );
      }
    }

    const cedict = raw.cedictSenseIds
      .map((senseId) => {
        const ref = cedictRefBySenseId.get(senseId);
        invariant(ref != null, `Unknown cedictSenseId "${senseId}" for ${id}`);
        return ref;
      })
      .filter(arrayFilterUnique());

    const description = raw.description.trim();
    const exampleSentence =
      raw.exampleSentence == null
        ? undefined
        : characterExampleSentenceSchema.parse(raw.exampleSentence, {
            reportInput: true,
          });

    return {
      id,
      gloss,
      ...(altGlosses.length > 0 ? { altGlosses } : {}),
      pinyin,
      ...(altPinyin.length > 0 ? { altPinyin } : {}),
      ...(raw.partOfSpeech == null
        ? {}
        : {
            partOfSpeech: partOfSpeechAbbreviationByName[raw.partOfSpeech],
          }),
      ...(hskLevel == null ? {} : { hsk30: hskLevel }),
      ...(description.length > 0 ? { description } : {}),
      ...(exampleSentence == null ? {} : { exampleSentence }),
      ...(cedict.length > 0 ? { cedict } : {}),
      ...mapExtra(raw, id),
    };
  });

  const sortedKeys = [...meaningKeys].sort(
    mergeSortComparators(
      sortComparatorNumber((x) => x.length),
      sortComparatorString(),
    ),
  );
  for (let i = 0; i < sortedKeys.length - 1; i++) {
    for (let j = i + 1; j < sortedKeys.length; j++) {
      const a = nonNullable(sortedKeys[i]);
      const b = nonNullable(sortedKeys[j]);
      if (b.startsWith(a) && !(existingKeys.has(a) && existingKeys.has(b))) {
        throw new Error(
          `Meaning keys for ${hanzi} are too similar: "${a}" is a prefix of "${b}"`,
        );
      }
    }
  }

  const missingExistingIds = existingEntries
    .map((entry) => entry.id)
    .filter((existingId) => !seenIds.has(existingId));
  invariant(
    missingExistingIds.length === 0,
    `Missing existing meaning id(s) for ${hanzi}: ${missingExistingIds.join(`, `)}`,
  );

  return meanings;
}

/**
 * Validates and transforms raw prompt output into `WordCurriculumMeaning[]`.
 */
export function transformWordCurriculumMeaningsOutput(
  input: WordCurriculumMeaningsInputType,
  data: z.infer<typeof wordCurriculumMeaningsPromptOutputSchema>,
): WordCurriculumMeaning[] {
  const wordChars = splitHanziText(input.word);

  return normalizeAndValidateCurriculumMeanings({
    hanzi: input.word,
    hskLevel: input.hskLevel,
    cedictEntries: input.cedictEntries,
    existingEntries: input.existingEntries,
    rawMeanings: data.meanings,
    parsePinyin: (raw) => pinyinTextSchema.parse(raw, { reportInput: true }),
    mapExtra: (raw, id) => {
      invariant(
        raw.charSenses.length === wordChars.length,
        `Expected ${wordChars.length} charSenses for ${id}, got ${raw.charSenses.length}`,
      );
      const charSenses = raw.charSenses.map((sense, i) => {
        if (sense == null) {
          return null;
        }
        const allowedMeanings =
          input.characterMeanings[i]?.meanings.map((m) => m.id) ?? [];
        invariant(
          allowedMeanings.includes(sense as HanziWord),
          `Invalid charSense "${sense}" at position ${i} for ${id}`,
        );
        return hanziWordSchema.parse(sense, { reportInput: true });
      });
      const hasAnyCharSense = charSenses.some((s) => s != null);
      return hasAnyCharSense ? { charSenses } : {};
    },
  });
}

/**
 * Builds the LLM prompt and strict validator for generating learner-friendly
 * `WordCurriculumMeaning` entries for a multi-character Chinese word.
 */
export function buildWordCurriculumMeaningsPrompt(
  input: WordCurriculumMeaningsInputType,
): ChatPrompt<
  typeof wordCurriculumMeaningsPromptOutputSchema,
  WordCurriculumMeaning[]
> {
  const systemTemplate = `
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
{{ input }}
</input>
`.trim();

  const payload = {
    word: input.word,
    ...(input.hskLevel == null ? {} : { hskLevel: input.hskLevel }),
    cedictEntries: input.cedictEntries.map((entry) => ({
      traditional: entry.traditional,
      simplified: entry.simplified,
      pinyin: entry.pinyin,
      ...(entry.altPinyins.length > 0 ? { altPinyins: entry.altPinyins } : {}),
      version: entry.version,
      senses: entry.senses.map((s) => ({ id: s.id, sense: s.sense })),
    })),
    existingEntries: input.existingEntries,
    characterMeanings: input.characterMeanings,
  };

  const messages: ChatPromptMessage[] = [
    {
      role: `system`,
      content: renderPromptTemplate(systemTemplate, {
        input: JSON.stringify(payload, null, 2),
      }),
    },
  ];

  return {
    messages,
    schema: wordCurriculumMeaningsPromptOutputSchema,
    model: `gpt-5.6-terra`,
    reasoningEffort: `medium`,
    transform: (data) => transformWordCurriculumMeaningsOutput(input, data),
  };
}
