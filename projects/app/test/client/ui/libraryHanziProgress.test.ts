import type { Skill, SrsStateType } from "#data/model.ts";
import { SkillKind, SrsKind } from "#data/model.ts";
import { hanziWordSkill } from "#data/skills.ts";
import { getHanziWordSkillBreakdown } from "#client/ui/libraryHanziProgress.ts";
import { describe, expect, test } from "vitest";

function fsrsState(stability: number): SrsStateType {
  return {
    kind: SrsKind.FsrsFourPointFive,
    prevReviewAt: new Date(0),
    nextReviewAt: new Date(0),
    stability,
    difficulty: 0,
  };
}

describe(`getHanziWordSkillBreakdown`, () => {
  test(`combines Recognize/Type meaning, includes Writing in core skills, and marks pronunciation scaffolding as tracked separately`, () => {
    const hanziWord = `一:one`;
    const skillSrsStates = new Map<Skill, SrsStateType>([
      [hanziWordSkill(SkillKind.HanziWordToGloss, hanziWord), fsrsState(45)],
      [
        hanziWordSkill(SkillKind.HanziWordToGlossTyped, hanziWord),
        fsrsState(15),
      ],
      [
        hanziWordSkill(SkillKind.HanziWordToPinyinInitial, hanziWord),
        fsrsState(15),
      ],
      [
        hanziWordSkill(SkillKind.HanziWordToPinyinTyped, hanziWord),
        fsrsState(90),
      ],
    ]);

    const breakdown = getHanziWordSkillBreakdown({
      hanziWord,
      skillSrsStates,
      hasPinyin: true,
    });

    expect(breakdown.overallRank).toBe(1);
    expect(breakdown.overallCompletion).toBe(2 / 3);
    expect(breakdown.items).toEqual([
      {
        id: `meaning`,
        label: `Meaning`,
        category: `meaning`,
        contributesToWordLevel: true,
        rank: 2,
        completion: 0.5,
        chartPosition: 0.5,
        holdingBack: false,
        stageLabel: `Type`,
      },
      {
        id: `pronunciation`,
        label: `Pronunciation`,
        category: `pronunciation`,
        contributesToWordLevel: true,
        rank: 4,
        completion: 1,
        chartPosition: 1,
        holdingBack: false,
        stageLabel: null,
      },
      {
        id: `writing`,
        label: `Writing`,
        category: `writing`,
        contributesToWordLevel: true,
        rank: 0,
        completion: 0,
        chartPosition: 0,
        holdingBack: true,
        stageLabel: null,
      },
      {
        id: `pronunciation-initial`,
        label: `Pronunciation initial`,
        category: `pronunciation`,
        contributesToWordLevel: false,
        rank: 2,
        completion: (15 - 7) / (30 - 7),
        chartPosition: (1 + (15 - 7) / (30 - 7)) / 3,
        holdingBack: false,
        stageLabel: null,
      },
      {
        id: `pronunciation-final`,
        label: `Pronunciation final`,
        category: `pronunciation`,
        contributesToWordLevel: false,
        rank: 0,
        completion: 0,
        chartPosition: 0,
        holdingBack: false,
        stageLabel: null,
      },
      {
        id: `pronunciation-tone`,
        label: `Pronunciation tone`,
        category: `pronunciation`,
        contributesToWordLevel: false,
        rank: 0,
        completion: 0,
        chartPosition: 0,
        holdingBack: false,
        stageLabel: null,
      },
    ]);
  });

  test(`marks Meaning as holding back when Pronunciation is Master and Meaning is Novice`, () => {
    const hanziWord = `考试:exam`;
    const skillSrsStates = new Map<Skill, SrsStateType>([
      [hanziWordSkill(SkillKind.HanziWordToGloss, hanziWord), fsrsState(7)],
      [
        hanziWordSkill(SkillKind.HanziWordToPinyinTyped, hanziWord),
        fsrsState(90),
      ],
    ]);

    const breakdown = getHanziWordSkillBreakdown({
      hanziWord,
      skillSrsStates,
      hasPinyin: true,
    });

    expect(breakdown.overallRank).toBe(1);
    expect(breakdown.items).toEqual([
      {
        id: `meaning`,
        label: `Meaning`,
        category: `meaning`,
        contributesToWordLevel: true,
        rank: 1,
        completion: 7 / 30,
        chartPosition: 7 / 30 / 3,
        holdingBack: true,
        stageLabel: `Recognize`,
      },
      {
        id: `pronunciation`,
        label: `Pronunciation`,
        category: `pronunciation`,
        contributesToWordLevel: true,
        rank: 4,
        completion: 1,
        chartPosition: 1,
        holdingBack: false,
        stageLabel: null,
      },
    ]);
  });

  test(`shows Type next stage label when Recognize meaning is stable without Type started`, () => {
    const hanziWord = `考试:exam`;
    const skillSrsStates = new Map<Skill, SrsStateType>([
      [hanziWordSkill(SkillKind.HanziWordToGloss, hanziWord), fsrsState(30)],
    ]);

    const breakdown = getHanziWordSkillBreakdown({
      hanziWord,
      skillSrsStates,
      hasPinyin: true,
    });

    expect(breakdown.items[0]?.stageLabel).toBe(`Type next`);
  });

  test(`omits initial, final, tone, and character writing for multi-character words`, () => {
    const hanziWord = `考试:exam`;

    expect(
      getHanziWordSkillBreakdown({
        hanziWord,
        skillSrsStates: new Map(),
        hasPinyin: true,
      }).items.map((item) => item.label),
    ).toEqual([`Meaning`, `Pronunciation`]);
  });

  test(`omits pronunciation and writing for meanings without pinyin`, () => {
    const hanziWord = `𠂊:hands`;

    expect(
      getHanziWordSkillBreakdown({
        hanziWord,
        skillSrsStates: new Map(),
        hasPinyin: false,
      }).items.map((item) => item.label),
    ).toEqual([`Meaning`]);
  });
});
