import type { HanziWord, Skill, SrsStateType } from "@/data/model";
import type { RankNumber } from "@/data/skills";
import { rankPresentation } from "@/data/skills";
import { hanziFromHanziWord, meaningKeyFromHanziWord } from "@/dictionary";
import { and, eq, useLiveQuery } from "@tanstack/react-db";
import { Lozenge } from "./Lozenge";
import { Text } from "./Text";
import { View } from "./View";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { useDb } from "./hooks/useDb";
import { proficiencyFillProgress, proficiencyStyle } from "./proficiencyStyles";
import type { HanziWordSkillBreakdownItem } from "./libraryHanziProgress";
import { getHanziWordSkillBreakdown } from "./libraryHanziProgress";

const thresholdAxisTicks: readonly {
  rank: RankNumber;
  label: string;
  positionStyle: { left?: `${number}%`; right?: number };
  extraClassName?: string;
}[] = [
  {
    rank: 1,
    label: rankPresentation[1].label,
    positionStyle: { left: `0%` },
  },
  {
    rank: 2,
    label: rankPresentation[2].label,
    positionStyle: { left: `33.333%` },
    extraClassName: `-translate-x-1/2`,
  },
  {
    rank: 3,
    label: rankPresentation[3].label,
    positionStyle: { left: `66.667%` },
    extraClassName: `-translate-x-1/2`,
  },
  {
    rank: 4,
    label: rankPresentation[4].label,
    positionStyle: { right: 0 },
  },
];

const thresholdGridLines: readonly {
  rank: RankNumber;
  positionStyle: { left?: `${number}%`; right?: number };
}[] = [
  { rank: 2, positionStyle: { left: `33.333%` } },
  { rank: 3, positionStyle: { left: `66.667%` } },
  { rank: 4, positionStyle: { right: 0 } },
];

export function LibraryHanziSkillLevelBreakdownBox({
  hanziWord,
  skillSrsStates,
}: {
  hanziWord: HanziWord;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
}) {
  const db = useDb();
  const hanzi = hanziFromHanziWord(hanziWord);
  const meaningKey = meaningKeyFromHanziWord(hanziWord);
  const { data: builtInMeaning } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => eq(entry.hanziWord, hanziWord))
        .findOne(),
  });
  const { data: userMeaning } = useLiveQuery({
    query: (q) =>
      q
        .from({ dictionary: db.userDictionary })
        .where(({ dictionary }) =>
          and(
            eq(dictionary.hanzi, hanzi),
            eq(dictionary.meaningKey, meaningKey),
          ),
        )
        .findOne(),
  });
  const hasPinyin =
    builtInMeaning?.pinyin?.[0] != null || userMeaning?.pinyin != null;

  return (
    <LibraryTitledBox
      title="Proficiency"
      bottomCaption="Overall proficiency matches the lowest level across core skills. Dashed lines mark each level threshold."
    >
      <LibraryHanziSkillLevelBreakdownContent
        hanziWord={hanziWord}
        skillSrsStates={skillSrsStates}
        hasPinyin={hasPinyin}
      />
    </LibraryTitledBox>
  );
}

export function LibraryHanziSkillLevelBreakdownContent({
  hanziWord,
  skillSrsStates,
  hasPinyin,
  showOverallSummary = true,
}: {
  hanziWord: HanziWord;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
  hasPinyin: boolean;
  showOverallSummary?: boolean;
}) {
  const breakdown = getHanziWordSkillBreakdown({
    hanziWord,
    skillSrsStates,
    hasPinyin,
  });
  const coreItems = breakdown.items.filter(
    (item) => item.contributesToWordLevel,
  );
  const separateItems = breakdown.items.filter(
    (item) => !item.contributesToWordLevel,
  );
  const overallLevel = rankPresentation[breakdown.overallRank];
  const overallStyle = proficiencyStyle[overallLevel.color];
  const nextTargetRank =
    breakdown.overallRank >= 1 && breakdown.overallRank <= 3
      ? ((breakdown.overallRank + 1) as RankNumber)
      : null;

  return (
    <View className="gap-3 p-3">
      {showOverallSummary ? (
        <View className="flex-row items-center justify-between gap-2 border-b border-fg/10 pb-3">
          <View className="flex-row items-center gap-2">
            <Text className="font-sans text-sm font-medium text-muted-fg">
              Overall
            </Text>
            <Lozenge
              className={overallStyle.badgeClass}
              size="md"
              color={overallStyle.lozengeColor}
              progress={
                breakdown.overallRank === 0 || breakdown.overallRank === 4
                  ? undefined
                  : proficiencyFillProgress(breakdown.overallCompletion)
              }
              progressClassName={overallStyle.badgeProgressClass}
            >
              {overallLevel.label}
            </Lozenge>
          </View>
          {nextTargetRank == null ? (
            breakdown.overallRank === 4 ? (
              <Text className="font-sans text-xs text-muted-fg">
                All core skills mastered
              </Text>
            ) : null
          ) : (
            <Text className="font-sans text-xs text-muted-fg">
              {`Next: ${rankPresentation[nextTargetRank].label}`}
            </Text>
          )}
        </View>
      ) : null}

      <View className="gap-2">
        <View className="relative h-4">
          {thresholdAxisTicks.map((tick) => {
            const isNextTarget = tick.rank === nextTargetRank;
            return (
              <Text
                key={tick.rank}
                className={`
                  absolute font-sans text-[11px]

                  ${tick.extraClassName ?? ``}
                  ${
                    isNextTarget
                      ? `font-semibold text-fg-loud`
                      : `text-muted-fg`
                  }
                `}
                style={tick.positionStyle}
              >
                {tick.label}
              </Text>
            );
          })}
        </View>

        <View className="relative gap-3">
          <View className="pointer-events-none absolute inset-0 z-0">
            {thresholdGridLines.map((line) => {
              const isNextTarget = line.rank === nextTargetRank;
              const lineColorClass = isNextTarget
                ? proficiencyStyle[rankPresentation[line.rank].color]
                    .thresholdLineClass
                : `border-fg/15`;
              return (
                <View
                  key={line.rank}
                  className={`
                    absolute inset-y-0 border-l border-dashed

                    ${lineColorClass}
                  `}
                  style={line.positionStyle}
                />
              );
            })}
          </View>

          <View className="relative z-10 gap-3">
            {coreItems.map((item) => (
              <SkillThresholdBarRow key={item.id} item={item} />
            ))}
          </View>

          {separateItems.length === 0 ? null : (
            <View className="relative z-10 mt-1 gap-3 border-t border-fg/10 pt-3">
              <View className="flex-row items-baseline justify-between gap-2">
                <Text className="font-sans text-xs font-medium text-muted-fg">
                  Tracked separately
                </Text>
                <Text className="font-sans text-xs text-muted-fg/80">
                  Does not affect overall level
                </Text>
              </View>
              {separateItems.map((item) => (
                <SkillThresholdBarRow
                  key={item.id}
                  item={item}
                  className="opacity-85"
                />
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

function SkillThresholdBarRow({
  item,
  className,
}: {
  item: HanziWordSkillBreakdownItem;
  className?: string;
}) {
  const level = rankPresentation[item.rank];
  const style = proficiencyStyle[level.color];

  return (
    <View
      className={`
        gap-1

        ${className ?? ``}
      `}
    >
      <View className="flex-row items-baseline justify-between gap-2">
        <View className="flex-row items-baseline gap-1.5">
          <Text
            className={`
              font-sans text-sm

              ${item.holdingBack ? `font-medium text-fg-loud` : `text-fg`}
            `}
          >
            {item.label}
          </Text>
          {item.stageLabel == null ? null : (
            <Text className="font-sans text-xs text-muted-fg">
              {`· ${item.stageLabel}`}
            </Text>
          )}
        </View>
        <Text
          className={`
            font-sans text-xs

            ${style.textClass}
            ${item.holdingBack ? `font-medium` : ``}
          `}
        >
          {level.label}
        </Text>
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`${item.label} proficiency`}
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round(item.chartPosition * 100),
          text: level.label,
        }}
        className="relative h-2 w-full overflow-hidden rounded-full bg-fg/10"
      >
        {item.rank === 0 ? null : (
          <View
            className={`
              h-2 rounded-full

              ${style.barProgressClass}
            `}
            style={{
              width: `${Math.max(0.03, item.chartPosition) * 100}%`,
            }}
          />
        )}
      </View>
    </View>
  );
}
