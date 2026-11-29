import { isHanziCharacter } from "@/data/hanzi";
import type { HanziWord, Skill, SrsStateType } from "@/data/model";
import { SrsKind } from "@/data/model";
import type { RankNumber, SkillPracticeCategory } from "@/data/skills";
import {
  coerceRank,
  combineSkillProficiencies,
  defaultWordProficiencyCategories,
  getHanziWordRank,
  getMeaningSkillProficiency,
  getSingleSkillProficiency,
  hanziCharacterToWriting,
  hanziWordToGloss,
  hanziWordToGlossTyped,
  hanziWordToPinyinFinal,
  hanziWordToPinyinInitial,
  hanziWordToPinyinTone,
  hanziWordToPinyinTyped,
  rankToChartPosition,
  rankToWithinLevelProgress,
} from "@/data/skills";
import { hanziFromHanziWord } from "@/dictionary";

export interface HanziWordSkillBreakdownItem {
  id: string;
  label: string;
  category: SkillPracticeCategory;
  contributesToWordLevel: boolean;
  rank: RankNumber;
  completion: number;
  chartPosition: number;
  holdingBack: boolean;
  stageLabel: string | null;
}

export interface HanziWordSkillBreakdown {
  overallRank: RankNumber;
  overallCompletion: number;
  items: HanziWordSkillBreakdownItem[];
}

export function getHanziWordSkillBreakdown({
  hanziWord,
  skillSrsStates,
  hasPinyin,
  factoredCategories = defaultWordProficiencyCategories,
}: {
  hanziWord: HanziWord;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
  hasPinyin: boolean;
  factoredCategories?: ReadonlySet<SkillPracticeCategory>;
}): HanziWordSkillBreakdown {
  const recognizeSrsState = skillSrsStates.get(hanziWordToGloss(hanziWord));
  const typeSrsState = skillSrsStates.get(hanziWordToGlossTyped(hanziWord));
  const meaningProficiency = getMeaningSkillProficiency({
    recognizeSrsState,
    typeSrsState,
  });

  const meaningStageLabel =
    meaningProficiency.rank === 0 || meaningProficiency.rank === 4
      ? null
      : meaningProficiency.stage === `recognize`
        ? `Recognize`
        : typeSrsState?.kind === SrsKind.FsrsFourPointFive
          ? `Type`
          : `Type next`;

  const rawItems: {
    id: string;
    label: string;
    category: SkillPracticeCategory;
    contributesToWordLevel: boolean;
    rank: RankNumber;
    completion: number;
    stageLabel: string | null;
  }[] = [
    {
      id: `meaning`,
      label: `Meaning`,
      category: `meaning`,
      contributesToWordLevel: factoredCategories.has(`meaning`),
      rank: meaningProficiency.rank,
      completion: meaningProficiency.completion,
      stageLabel: meaningStageLabel,
    },
  ];

  const hanzi = hanziFromHanziWord(hanziWord);
  if (hasPinyin) {
    const typedPinyinProficiency = getSingleSkillProficiency(
      skillSrsStates.get(hanziWordToPinyinTyped(hanziWord)),
    );
    rawItems.push({
      id: `pronunciation`,
      label: `Pronunciation`,
      category: `pronunciation`,
      contributesToWordLevel: factoredCategories.has(`pronunciation`),
      rank: typedPinyinProficiency.rank,
      completion: typedPinyinProficiency.completion,
      stageLabel: null,
    });

    if (isHanziCharacter(hanzi)) {
      const singleCharSeparateSkills: {
        id: string;
        label: string;
        category: SkillPracticeCategory;
        contributesToWordLevel: boolean;
        skill: Skill;
      }[] = [
        {
          id: `pronunciation-initial`,
          label: `Pronunciation initial`,
          category: `pronunciation`,
          contributesToWordLevel: false,
          skill: hanziWordToPinyinInitial(hanziWord),
        },
        {
          id: `pronunciation-final`,
          label: `Pronunciation final`,
          category: `pronunciation`,
          contributesToWordLevel: false,
          skill: hanziWordToPinyinFinal(hanziWord),
        },
        {
          id: `pronunciation-tone`,
          label: `Pronunciation tone`,
          category: `pronunciation`,
          contributesToWordLevel: false,
          skill: hanziWordToPinyinTone(hanziWord),
        },
        {
          id: `writing`,
          label: `Write character`,
          category: `writing`,
          contributesToWordLevel: factoredCategories.has(`writing`),
          skill: hanziCharacterToWriting(hanzi),
        },
      ];

      for (const item of singleCharSeparateSkills) {
        const proficiency = getSingleSkillProficiency(
          skillSrsStates.get(item.skill),
        );
        rawItems.push({
          id: item.id,
          label: item.label,
          category: item.category,
          contributesToWordLevel: item.contributesToWordLevel,
          rank: proficiency.rank,
          completion: proficiency.completion,
          stageLabel: null,
        });
      }
    }
  }

  const factoredItems = rawItems.filter((item) => item.contributesToWordLevel);
  const { rank: overallRank, completion: overallCompletion } =
    combineSkillProficiencies(factoredItems);

  const items: HanziWordSkillBreakdownItem[] = rawItems.map((item) => ({
    ...item,
    chartPosition: rankToChartPosition({
      rank: item.rank,
      completion: item.completion,
    }),
    holdingBack:
      item.contributesToWordLevel &&
      overallRank > 0 &&
      overallRank < 4 &&
      item.rank <= overallRank,
  }));

  return {
    overallRank,
    overallCompletion,
    items,
  };
}

export function getHanziWordsProgress({
  hanziWords,
  skillSrsStates,
  hasPinyin = true,
}: {
  hanziWords: HanziWord[];
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
  hasPinyin?: boolean;
}): { progress: number; rank: RankNumber } {
  const rankedMeanings = hanziWords.map((hanziWord) => {
    const rankedWord = getHanziWordRank({
      hanziWord,
      skillSrsStates,
      hasPinyin,
    });
    const rank = coerceRank(rankedWord.rank);
    return {
      rank,
      progress: rankToWithinLevelProgress({
        rank,
        completion: rankedWord.completion,
      }),
    };
  });
  if (rankedMeanings.length === 0) {
    return { progress: 0, rank: 0 };
  }
  return {
    progress:
      rankedMeanings.reduce((sum, meaning) => sum + meaning.progress, 0) /
      rankedMeanings.length,
    rank: coerceRank(
      Math.round(
        rankedMeanings.reduce((sum, meaning) => sum + meaning.rank, 0) /
          rankedMeanings.length,
      ),
    ),
  };
}
