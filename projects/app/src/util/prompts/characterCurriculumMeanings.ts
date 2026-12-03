import type {
  CharacterCurriculumMeaning,
  HanziCharacter,
  Hsk30Level,
  PinyinUnit,
} from "@/data/model";
import { pinyinUnitSchema } from "@/data/model";
import { matchAllPinyinUnits } from "@/data/pinyin";
import type { ChatPrompt, ChatPromptMessage } from "@/server/lib/ai";
import { renderPromptTemplate } from "@/util/prompts/shared";
import {
  curriculumMeaningPromptItemFields,
  normalizeAndValidateCurriculumMeanings,
} from "@/util/prompts/wordCurriculumMeanings";
import type {
  CedictPromptEntry,
  ExistingCurriculumEntry,
} from "@/util/prompts/wordCurriculumMeanings";
import { invariant } from "@pinyinly/lib/invariant";
import type { DeepReadonly } from "ts-essentials";
import { z } from "zod";

export type CharacterCurriculumMeaningsInputType = {
  character: HanziCharacter;
  hskLevel?: Hsk30Level;
  cedictEntries: DeepReadonly<CedictPromptEntry[]>;
  existingEntries: DeepReadonly<ExistingCurriculumEntry[]>;
};

export const characterCurriculumMeaningsPromptOutputSchema = z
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
          cedictSenseIds: curriculumMeaningPromptItemFields.cedictSenseIds,
        })
        .strict(),
    ),
  })
  .strict()
  .meta({ title: `characterCurriculumMeaningsSchema` });

function parseSinglePinyinUnit(raw: string): PinyinUnit {
  const unit = pinyinUnitSchema.parse(raw, { reportInput: true });
  const matched = matchAllPinyinUnits(unit);
  invariant(
    matched.length === 1 && matched[0] === unit,
    `Expected a single pinyin syllable, got "${raw}"`,
  );
  return unit;
}

/**
 * Validates and transforms raw prompt output into `CharacterCurriculumMeaning[]`.
 */
export function transformCharacterCurriculumMeaningsOutput(
  input: CharacterCurriculumMeaningsInputType,
  data: z.infer<typeof characterCurriculumMeaningsPromptOutputSchema>,
): CharacterCurriculumMeaning[] {
  return normalizeAndValidateCurriculumMeanings({
    hanzi: input.character,
    hskLevel: input.hskLevel,
    cedictEntries: input.cedictEntries,
    existingEntries: input.existingEntries,
    rawMeanings: data.meanings,
    parsePinyin: parseSinglePinyinUnit,
    mapExtra: () => ({}),
  });
}

/**
 * Builds the LLM prompt and strict validator for generating learner-friendly,
 * POS-separated `CharacterCurriculumMeaning` entries for a single Chinese
 * character backed by CC-CEDICT senses.
 */
export function buildCharacterCurriculumMeaningsPrompt(
  input: CharacterCurriculumMeaningsInputType,
): ChatPrompt<
  typeof characterCurriculumMeaningsPromptOutputSchema,
  CharacterCurriculumMeaning[]
> {
  const systemTemplate = `
# Task

Design concise, learner-friendly curriculum meanings for a single Mandarin Chinese character.

The goal is **not** to copy raw dictionary entries verbatim, but to give language learners clear, memorable, quiz-ready meanings backed by the supplied CC-CEDICT senses.

## Principles

- Prefer the **minimum number of meanings** needed to cover genuinely distinct, commonly learned uses of the character.
- Keep separate pronunciations and genuinely distinct textbook part-of-speech roles separate (for example, noun vs verb vs measure word); group close synonyms with the same grammatical role into one meaning using \`altGlosses\`.
- Omit rare, archaic, classical-only, dialect, or surname senses unless they are the character's primary everyday use.
- If \`existingEntries\` is non-empty, every entry in \`existingEntries\` must be preserved with its exact \`meaningKey\` (the part after \`:\`) so existing learner progress stays stable; you may refine its gloss/description or add new meanings, but never rename or drop an existing \`meaningKey\`.
- \`meaningKey\` must be alphanumeric camelCase only (\`^[a-zA-Z0-9]+$\`, no punctuation or spaces), capturing the core meaning, and no sibling \`meaningKey\` may be a prefix of another.
- \`gloss\` is the primary quiz answer: concise (1–5 words), lowercase unless a proper noun, no commas, no semicolons, and no meta labels like "measure word", "radical", or "particle".
- \`altGlosses\` lists natural English synonym answers accepted in typed quizzes (no commas or semicolons, lowercase unless proper noun; empty array if none).
- \`pinyin\` must be a single syllable from the supplied \`cedictEntries\` pronunciations; keep \`altPinyin\` empty unless the selected CEDICT sense explicitly lists a standard pronunciation variant.
- \`partOfSpeech\` should use the supplied enum name when clear, otherwise \`null\`.
- \`description\` concisely explains how the meaning is used in practice (1–2 sentences, learner-friendly, no raw CEDICT jargon).
- \`exampleSentence\` provides one natural everyday Mandarin sentence using \`character\`, with \`hanzi\`, space-separated \`pinyin\`, and natural English \`translation\` (or \`null\` if unhelpful).
- \`cedictSenseIds\` lists the 5-character \`id\` values from \`cedictEntries[*].senses\` that this curriculum meaning covers.

---

<input>
{{ input }}
</input>
`.trim();

  const payload = {
    character: input.character,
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
    schema: characterCurriculumMeaningsPromptOutputSchema,
    model: `gpt-5.6-terra`,
    reasoningEffort: `medium`,
    transform: (data) =>
      transformCharacterCurriculumMeaningsOutput(input, data),
  };
}
