import { isHanziCharacter } from "@/data/hanzi";
import type { HanziWord, Skill, SrsStateType } from "@/data/model";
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
  children: HanziWordSkillBreakdownItem[];
}

export interface HanziWordSkillBreakdown {
  overallRank: RankNumber;
  overallCompletion: number;
  items: HanziWordSkillBreakdownItem[];
}

interface RawBreakdownItem {
  id: string;
  label: string;
  category: SkillPracticeCategory;
  contributesToWordLevel: boolean;
  rank: RankNumber;
  completion: number;
  children: HanziWordSkillBreakdownItem[];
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

  const rawItems: RawBreakdownItem[] = [
    {
      id: `meaning`,
      label: `Meaning`,
      category: `meaning`,
      contributesToWordLevel: factoredCategories.has(`meaning`),
      rank: meaningProficiency.rank,
      completion: meaningProficiency.completion,
      children: [],
    },
  ];

  const hanzi = hanziFromHanziWord(hanziWord);
  const isSingleChar = isHanziCharacter(hanzi);
  if (hasPinyin) {
    const typedPinyinProficiency = getSingleSkillProficiency(
      skillSrsStates.get(hanziWordToPinyinTyped(hanziWord)),
    );
    const pronunciationChildren: HanziWordSkillBreakdownItem[] = isSingleChar
      ? (
          [
            {
              id: `pronunciation-initial`,
              label: `Initial`,
              skill: hanziWordToPinyinInitial(hanziWord),
            },
            {
              id: `pronunciation-final`,
              label: `Final`,
              skill: hanziWordToPinyinFinal(hanziWord),
            },
            {
              id: `pronunciation-tone`,
              label: `Tone`,
              skill: hanziWordToPinyinTone(hanziWord),
            },
          ] as const
        ).map((child) => {
          const proficiency = getSingleSkillProficiency(
            skillSrsStates.get(child.skill),
          );
          return {
            id: child.id,
            label: child.label,
            category: `pronunciation`,
            contributesToWordLevel: false,
            rank: proficiency.rank,
            completion: proficiency.completion,
            chartPosition: rankToChartPosition({
              rank: proficiency.rank,
              completion: proficiency.completion,
            }),
            holdingBack: false,
            children: [],
          };
        })
      : [];

    rawItems.push({
      id: `pronunciation`,
      label: `Pronunciation`,
      category: `pronunciation`,
      contributesToWordLevel: factoredCategories.has(`pronunciation`),
      rank: typedPinyinProficiency.rank,
      completion: typedPinyinProficiency.completion,
      children: pronunciationChildren,
    });

    if (isSingleChar) {
      const writingProficiency = getSingleSkillProficiency(
        skillSrsStates.get(hanziCharacterToWriting(hanzi)),
      );
      rawItems.push({
        id: `writing`,
        label: `Writing`,
        category: `writing`,
        contributesToWordLevel: factoredCategories.has(`writing`),
        rank: writingProficiency.rank,
        completion: writingProficiency.completion,
        children: [],
      });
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
