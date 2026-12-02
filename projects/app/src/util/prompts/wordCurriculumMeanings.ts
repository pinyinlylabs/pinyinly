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
import { buildHanziWord } from "@/dictionary";
import type { ChatPrompt, ChatPromptMessage } from "@/server/lib/ai";
import { renderPromptTemplate } from "@/util/prompts/shared";
import { arrayFilterUnique } from "@pinyinly/lib/collections";
import { invariant } from "@pinyinly/lib/invariant";
import type { DeepReadonly } from "ts-essentials";
import { z } from "zod";

export type WordCurriculumMeaningsInputType = {
  word: HanziText;
  hskLevel?: Hsk30Level;
  cedictEntries: DeepReadonly<
    {
      traditional: string;
      simplified: string;
      pinyin: PinyinText;
      altPinyins: PinyinText[];
      version: 1 | 2;
      senses: { id: string; ref: CedictReference; sense: string }[];
    }[]
  >;
  existingEntries: DeepReadonly<
    {
      id: HanziWord;
      gloss: string[];
      pinyin?: PinyinText[];
      pos?: PartOfSpeechAbbr;
    }[]
  >;
  characterMeanings: DeepReadonly<
    {
      character: HanziCharacter;
      meanings: { id: HanziWord; gloss: string[]; pinyin?: PinyinText[] }[];
    }[]
  >;
};

export const wordCurriculumMeaningsPromptOutputSchema = z
  .object({
    meanings: z.array(
      z
        .object({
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
          charSenses: z.array(z.string().nullable()),
          cedictSenseIds: z.array(z.string()),
        })
        .strict(),
    ),
  })
  .strict()
  .meta({ title: `wordCurriculumMeaningsSchema` });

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

  const validPinyins = new Set<PinyinText>(
    input.cedictEntries.flatMap((entry) => [entry.pinyin, ...entry.altPinyins]),
  );
  const cedictRefBySenseId = new Map<string, CedictReference>(
    input.cedictEntries.flatMap((entry) =>
      entry.senses.map((s) => [s.id, s.ref] as const),
    ),
  );
  const wordChars = splitHanziText(input.word);

  return {
    messages,
    schema: wordCurriculumMeaningsPromptOutputSchema,
    model: `gpt-5.6-terra`,
    reasoningEffort: `medium`,
    transform: (data) => {
      invariant(
        data.meanings.length > 0,
        `Expected at least one meaning for ${input.word}`,
      );

      const seenIds = new Set<HanziWord>();

      const meanings = data.meanings.map((raw): WordCurriculumMeaning => {
        invariant(
          /^[a-zA-Z0-9]+$/u.test(raw.meaningKey),
          `Invalid meaningKey "${raw.meaningKey}" for ${input.word}`,
        );
        const id = buildHanziWord(input.word, raw.meaningKey);
        invariant(!seenIds.has(id), `Duplicate meaning id "${id}"`);
        seenIds.add(id);

        const gloss = raw.gloss.trim();
        invariant(gloss.length > 0, `Empty primary gloss for ${id}`);

        const altGlosses = raw.altGlosses
          .map((g) => g.trim())
          .filter((g) => g.length > 0 && g !== gloss)
          .filter(arrayFilterUnique());

        const pinyin = pinyinTextSchema.parse(raw.pinyin.trim(), {
          reportInput: true,
        });
        if (validPinyins.size > 0) {
          invariant(
            validPinyins.has(pinyin),
            `Pinyin "${pinyin}" for ${id} not found in supplied CEDICT entries (${[...validPinyins].join(`, `)})`,
          );
        }

        const altPinyin = raw.altPinyin
          .map((p) => pinyinTextSchema.parse(p.trim(), { reportInput: true }))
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
            invariant(
              ref != null,
              `Unknown cedictSenseId "${senseId}" for ${id}`,
            );
            return ref;
          })
          .filter(arrayFilterUnique());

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
          ...(input.hskLevel == null ? {} : { hsk30: input.hskLevel }),
          ...(description.length > 0 ? { description } : {}),
          ...(exampleSentence == null ? {} : { exampleSentence }),
          ...(hasAnyCharSense ? { charSenses } : {}),
          ...(cedict.length > 0 ? { cedict } : {}),
        };
      });

      const missingExistingIds = input.existingEntries
        .map((entry) => entry.id)
        .filter((existingId) => !seenIds.has(existingId));
      invariant(
        missingExistingIds.length === 0,
        `Missing existing meaning id(s) for ${input.word}: ${missingExistingIds.join(`, `)}`,
      );

      return meanings;
    },
  };
}
