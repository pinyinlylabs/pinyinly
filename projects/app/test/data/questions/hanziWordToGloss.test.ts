import { QuestionKind } from "#data/model.ts";
import {
  addToQuizContext,
  hanziWordToGlossQuestionOrThrow,
  makeQuizContext,
  shouldOmitHanziWord,
} from "#data/questions/hanziWordToGloss.ts";
import { hanziWordToGloss } from "#data/skills.ts";
import { loadDictionary } from "#dictionary.ts";
import { nonNullable } from "@pinyinly/lib/invariant";
import { describe, expect, test } from "vitest";

describe(`shouldOmitHanziWord suite`, async () => {
  test(`should omit if there is no dictionary item`, async () => {
    const ctx = await makeQuizContext();

    // not in dictionary
    expect(await shouldOmitHanziWord(`我:mock`, ctx)).toEqual(true);
    // is in dictionary
    expect(await shouldOmitHanziWord(`我:i`, ctx)).toEqual(false);
  });

  test(`should omit if there is a conflicting gloss`, async () => {
    const ctx = await makeQuizContext();
    ctx.usedGlosses.add(`me`);

    expect(await shouldOmitHanziWord(`我:i`, ctx)).toEqual(true);
  });

  test(`should omit if there is a conflicting hanzi`, async () => {
    const ctx = await makeQuizContext();
    ctx.usedHanzi.add(`我`);

    expect(await shouldOmitHanziWord(`我:i`, ctx)).toEqual(true);
  });

  test(`should not omit if there is no conflict`, async () => {
    const ctx = await makeQuizContext();

    await addToQuizContext(`丨:line`, ctx);
    expect(await shouldOmitHanziWord(`我:i`, ctx)).toEqual(false);
  });
});

describe(`addToQuizContext suite`, async () => {
  const dictionary = await loadDictionary();

  test(`adds the glosses from the hanzi word`, async () => {
    const ctx = await makeQuizContext();

    await addToQuizContext(`我:i`, ctx);
    const meaning = dictionary.lookupHanziWord(`我:i`);

    expect(ctx.usedGlosses).toEqual(new Set(meaning?.gloss));
  });

  test(`adds the glosses from other meanings of the hanzi (regression test)`, async () => {
    const ctx = await makeQuizContext();

    await addToQuizContext(`乐:happy`, ctx);
    const happyMeaning = nonNullable(dictionary.lookupHanziWord(`乐:happy`));
    const musicMeaning = nonNullable(dictionary.lookupHanziWord(`乐:music`));

    expect(ctx.usedGlosses).toEqual(
      new Set([...happyMeaning.gloss, ...musicMeaning.gloss]),
    );
  });

  test(`adds to used hanzi`, async () => {
    const ctx = await makeQuizContext();

    await addToQuizContext(`我:i`, ctx);

    expect(ctx.usedHanzi).toEqual(new Set([`我`]));
  });

  test(`adds to final result`, async () => {
    const ctx = await makeQuizContext();
    const hanziWord = `我:i`;
    const hanziWordMeaning = dictionary.lookupHanziWord(`我:i`);

    await addToQuizContext(hanziWord, ctx);

    expect(ctx.result).toEqual([[hanziWord, hanziWordMeaning]]);
  });
});

describe(`hanziWordToGlossQuestionOrThrow suite`, async () => {
  test(`attaches hanziWord to the answer choice`, async () => {
    const skill = hanziWordToGloss(`舍:giveUp`);
    const question = await hanziWordToGlossQuestionOrThrow(skill, null);
    if (question.kind !== QuestionKind.OneCorrectPair) {
      throw new Error(`expected OneCorrectPair question`);
    }
    expect(question.answer.as).toEqual([
      { kind: `hanzi`, value: `舍`, hanziWord: `舍:giveUp` },
    ]);
  });

  test(`works for the entire dictionary`, async () => {
    const dictionary = await loadDictionary();

    for (const hanziWord of dictionary.allHanziWords) {
      const skill = hanziWordToGloss(hanziWord);
      await hanziWordToGlossQuestionOrThrow(skill, null);
    }
  });
});
