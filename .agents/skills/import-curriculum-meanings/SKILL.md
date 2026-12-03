---
name: import-curriculum-meanings
description:
  "Use when importing missing dictionary words or characters (or adding missing part-of-speech
  senses) into word.json / character.json curriculumMeanings."
---

# Importing `curriculumMeanings` with Antigravity + `curriculumMeanings` CLI

Use this workflow to import missing dictionary entries (or add missing part-of-speech / textbook
senses to existing entries) into `projects/app/src/client/wiki/[hanzi]/character.json` and
`word.json` in a token-efficient, schema-validated way.

## Token-Efficiency Rules

- **Never** read raw `cedict_ts-2.u8.out`, `cedict_ts-2.u8.ids`, `dictionary.asset.json`, or
  `public/raw/wiki/*.json` in LLM context.
- **Never** hand-edit `character.json`, `word.json`, `dictionary.asset.json`, or
  `public/raw/wiki/*.json`.
- Always use `moon run app:curriculumMeanings -- prepare` to extract compact JSON batches and
  `moon run app:curriculumMeanings -- apply` to validate and write files deterministically.
- Run workers via `run_workflow` in parallel 1-turn batches (15–20 entries per batch) using a strict
  structured `finish` JSON output schema with zero file-tool calls inside workers. Define a
  dedicated read-only subagent type (e.g., `curriculum-worker` via `define_subagent` with
  `EnableWriteTools: false`, `EnableMCPTools: false`, `EnableSubagentTools: false`) and pass
  `type_name="curriculum-worker"` to `agent(...)` so workers stay isolated from `/plan` hooks.

## Two-Phase Pipeline

Because multi-character `word.json` entries link `charSenses` to single-character dictionary IDs
(`hanzi:meaningKey`) and Pinyinly's skill graph decomposes words into character prerequisites,
always import missing characters **before** multi-character words:

### Phase 1 — Characters (missing constituent characters + target single characters)

1. **Prepare batches:**
   ```bash
   moon run app:curriculumMeanings -- prepare \
     --words "包,支,葡萄酒,..." \
     --mode auto \
     --batch-size 15 \
     --out-dir /path/to/scratch/batches
   ```
   (Or `--file path/to/words.txt` for newline-separated targets.)
   - Inspect `manifest.json` for `skippedNotInCedict`, `skippedMissingCharacterJson`, and `warnings`
     (such as existing `mnemonic.hints`).
2. **Generate meanings via `run_workflow`:**
   - Fan out each `characters/batch-*.json` file to a parallel 1-turn worker (`finish` schema:
     `{ "items": [{ "hanzi": string, "meanings": [...] }] }`).
   - Save collected `{ "items": [...] }` to `characters_out.json`.
3. **Apply & retry failures:**
   ```bash
   moon run app:curriculumMeanings -- apply \
     --input /path/to/scratch/batches/characters_out.json \
     --errors-out /path/to/scratch/batches/characters_errors.json
   ```
   - If `characters_errors.json` is non-empty, send ONLY the failed items (plus their exact `error`
     string and original batch input item) to a retry worker and re-run `apply` until `failed` is
     empty.
4. **Sync `dictionary.asset.json` before Phase 2:**
   ```bash
   moon run app:test -- test/dictionary.test.ts -t ".curriculumMeanings creates dictionary.asset.json entries" -u
   ```

### Phase 2 — Multi-character words

1. **Prepare word batches** (now `characterMeanings` is populated for every constituent character):
   ```bash
   moon run app:curriculumMeanings -- prepare \
     --words "葡萄酒,..." \
     --mode words \
     --batch-size 15 \
     --out-dir /path/to/scratch/batches
   ```
2. **Generate meanings via `run_workflow`** over `words/batch-*.json`, save to `words_out.json`.
3. **Apply & retry failures:**
   ```bash
   moon run app:curriculumMeanings -- apply \
     --input /path/to/scratch/batches/words_out.json \
     --errors-out /path/to/scratch/batches/words_errors.json
   ```

### Phase 3 — Snapshot Sync & Verification

1. Sync all derived data snapshots:
   ```bash
   moon run app:test -- test/dictionary.test.ts -t ".curriculumMeanings creates dictionary.asset.json entries" -u
   moon run app:test -- test/dictionary.test.ts -t "build characters.asset.json" -u
   moon run app:test -- test/assets/mdx.test.ts -u
   ```
2. Run `moon run app:test -- test/dictionary.test.ts`.
   - If any HSK 1–4 character gained a new `mnemonic.decomposition` and needs `svg.segments`, run
     `moon run app:codegenWikiCharacterAsset`.
   - If `dictionary contains entries for decomposition` changes solely due to un-defined
     sub-components of newly added characters, review the snapshot diff and update it deliberately
     (`-t "dictionary contains entries for decomposition" -u`).
   - Never expand uniqueness/lint exception snapshots (`(primary gloss, primary pinyin)`,
     `(hanzi, part-of-speech, pinyin)`, `meaning-keys are not too similar`)—fix the offending
     `character.json` / `word.json` entry instead.
3. Format and run full CI:
   ```bash
   moon run app:fmt
   moon run ':#ci'
   ```

## Editorial Checklist for Workers

- **Minimum distinct meanings:** Group synonyms under `altGlosses`, but keep separate pronunciations
  and genuinely distinct textbook part-of-speech roles separate (e.g., `包:bag` _noun_ vs `包:wrap`
  _verb_; `支:branch` _noun_ vs `支:stick` _measure word_).
- **Omit noise:** Skip rare, archaic, classical-only, dialect, or surname senses unless they are the
  entry's primary everyday use.
- **Preserve `existingEntries`:** Never rename or drop any `id` in `existingEntries` (`meaningKey`
  after `:` must match verbatim).
- **`meaningKey`:** Alphanumeric camelCase only (`^[a-zA-Z0-9]+$`), no banned terms (`measure word`,
  `radical`), and no sibling `meaningKey` may be a prefix of another (e.g., avoid `treat` +
  `treatment`).
- **`gloss` & `altGlosses`:** Primary `gloss` is a concise quiz answer (1–5 words, lowercase unless
  proper noun); no commas, no semicolons, no meta labels (`measure word`, `radical`, `particle`),
  unique across `[gloss, ...altGlosses]`, and `(primary gloss, primary pinyin)` must not collide
  with another entry in the dictionary.
- **`pinyin` & `altPinyin`:** Copy directly from `cedictEntries`. Leave `altPinyin` as `[]` unless
  the first sense in `cedictSenseIds` explicitly contains an `also pr.` variant
  (`dictionary.test.ts` checks exact alignment with `cedict[0]`). For characters, `pinyin` must be a
  single syllable.
- **`partOfSpeech`:** Use the exact enum name (`"noun"`, `"pronoun"`, `"numeral"`, `"measure word"`,
  `"quantifier"`, `"verb"`, `"auxiliary"`, `"adjective"`, `"adverb"`, `"preposition"`,
  `"conjunction"`, `"particle"`, `"onomatopoeia"`, `"interjection"`, `"prefix"`, `"suffix"`,
  `"idiom"`, `"subject"`, `"predicate"`, `"object"`, `"complement"`, `"verb-object"`,
  `"verb-complement"`, `"verbal phrase"`, `"adjective phrase"`) or `null`.
- **`description` & `exampleSentence`:** 1–2 clear learner-friendly sentences in `description`; one
  natural everyday Mandarin sentence in `exampleSentence` with `hanzi`, space-separated `pinyin`
  (matching standard word segmentation), and natural English `translation`.
- **`charSenses` (words only):** Array aligned 1-to-1 with each character in `hanzi`. Choose the
  matching `id` from `characterMeanings` when that character's sense transparently helps explain the
  word, or `null` when opaque/phonetic/unrelated.
- **`cedictSenseIds`:** List the 5-character sense `id`s from `cedictEntries[*].senses` covered by
  this meaning.
