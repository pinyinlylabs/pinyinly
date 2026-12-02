import type { HanziText } from "#data/model.js";
import { loadDictionary } from "#dictionary.js";
import { loadCedictDictionary, loadCedictV2Ids } from "#test/data/cedict.ts";
import { loadHsk2026 } from "#test/data/hsk.ts";
import { buildWordCurriculumMeaningsPrompt } from "#util/prompts/wordCurriculumMeanings.ts";
import { describeEval } from "vitest-evals";
import { createResponsePromptHarness } from "./eval.ts";
import { buildWordCurriculumMeaningsInput } from "./helpers.ts";

const evalWords = [`行业`, `高兴`, `方便`, `同行`] as HanziText[];

const [cedictDictionary, cedictIds, existingDict, hsk2026] = await Promise.all([
  loadCedictDictionary(),
  loadCedictV2Ids(),
  loadDictionary(),
  loadHsk2026(),
]);

const promptCases = evalWords.map((word) =>
  buildWordCurriculumMeaningsInput(word, {
    cedictDictionary,
    cedictIds,
    existingDict,
    hsk2026,
  }),
);

describeEval(
  `buildWordCurriculumMeaningsPrompt eval`,
  {
    harness: createResponsePromptHarness(buildWordCurriculumMeaningsPrompt),
  },
  (it) => {
    it.for(promptCases)(`$word`, async (spec, { run }) => {
      await run(spec);
    });
  },
);
