import type { HanziWord, Skill, SrsStateType } from "@/data/model";
import { rankPresentation, rankToWithinLevelProgress } from "@/data/skills";
import type { RankNumber } from "@/data/skills";
import { Lozenge } from "./Lozenge";
import { Popover } from "./Popover";
import { proficiencyFillProgress, proficiencyStyle } from "./proficiencyStyles";
import { Text } from "./Text";
import { getHanziWordsProgress } from "./libraryHanziProgress";
import { LibraryHanziSkillLevelBreakdownContent } from "./LibraryHanziSkillLevelBreakdown";
import { use } from "react";
import { SkillQueueProvider } from "./SkillQueueProvider";

export function LibraryHanziProgressLozenge({
  hanziWord,
  skillSrsStates,
  hasPinyin,
  size = `md`,
}: {
  hanziWord: HanziWord;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
  hasPinyin: boolean;
  size?: `sm` | `md`;
}) {
  const skillQueue = use(SkillQueueProvider.Context);
  const isQueued =
    skillQueue != null &&
    !skillQueue.loading &&
    (skillQueue.queuedHanziWords?.has(hanziWord) ?? false);
  const { progress, rank } = getHanziWordsProgress({
    hanziWords: [hanziWord],
    skillSrsStates,
    hasPinyin,
  });

  return (
    <LibraryHanziProgressLozengeDisplay
      progress={progress}
      rank={rank}
      hanziWord={hanziWord}
      skillSrsStates={skillSrsStates}
      hasPinyin={hasPinyin}
      isQueued={isQueued}
      size={size}
    />
  );
}

export function LibraryHanziProgressLozengeDisplay({
  progress,
  rank,
  hanziWord,
  skillSrsStates,
  hasPinyin = false,
  isQueued = false,
  size = `md`,
}: {
  progress: number;
  rank: RankNumber;
  hanziWord?: HanziWord | null;
  skillSrsStates?: ReadonlyMap<Skill, SrsStateType>;
  hasPinyin?: boolean;
  isQueued?: boolean;
  size?: `sm` | `md`;
}) {
  const baseLevel = rankPresentation[rank];
  const level =
    rank === 0 && isQueued
      ? {
          label: `Queued`,
          description: `This word is queued for practice.`,
          color: `amber` as const,
        }
      : baseLevel;
  const style =
    rank === 0 && isQueued
      ? {
          lozengeColor: `yellow` as const,
          badgeClass: `border-yellow/25 bg-yellow/10`,
          badgeProgressClass: `bg-yellow/20`,
        }
      : proficiencyStyle[level.color];
  const badgeProgress = rankToWithinLevelProgress({
    rank,
    completion: progress,
  });
  const visualProgress =
    rank === 0 || rank === 4
      ? badgeProgress
      : proficiencyFillProgress(badgeProgress);

  return (
    <Popover placement="bottom-start" sideOffset={6}>
      <Popover.Trigger asChild>
        <Lozenge
          className={`
            ${style.badgeClass}

            shrink-0 self-center
          `}
          size={size}
          color={style.lozengeColor}
          progress={rank === 0 || rank === 4 ? undefined : visualProgress}
          progressClassName={style.badgeProgressClass}
          accessibilityRole="button"
          accessibilityLabel={`${level.label}. Bookmark and proficiency details`}
          onPress={(event) => {
            event.stopPropagation();
          }}
        >
          {level.label}
        </Lozenge>
      </Popover.Trigger>
      <Popover.Content
        accessibilityLabel={`${level.label} proficiency details`}
        popoverClassName="w-80"
      >
        <Text
          className="
            font-sans text-lg font-semibold text-fg-loud

            sm:text-sm
          "
        >
          {level.label}
        </Text>
        <Text className="font-sans text-sm text-fg">{level.description}</Text>
        <Text className="font-sans text-sm text-muted-fg">
          Each word has its own proficiency level. Remembering it during
          practice helps it grow; repeated forgetting may lower it. The progress
          fill shows how close this word is to the next level and resets when it
          advances. Master is the highest level.
        </Text>
        {hanziWord == null || skillSrsStates == null ? null : (
          <LibraryHanziSkillLevelBreakdownContent
            hanziWord={hanziWord}
            skillSrsStates={skillSrsStates}
            hasPinyin={hasPinyin}
            showOverallSummary={false}
          />
        )}
      </Popover.Content>
    </Popover>
  );
}
