import type { HanziWord, Skill, SrsStateType } from "@/data/model";
import type { RankNumber } from "@/data/skills";
import { rankPresentation } from "@/data/skills";
import { useState } from "react";
import { Pressable } from "react-native";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { View } from "./View";
import { proficiencyStyle } from "./proficiencyStyles";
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
  positionStyle: { left: `${number}%` };
}[] = [
  { rank: 2, positionStyle: { left: `33.333%` } },
  { rank: 3, positionStyle: { left: `66.667%` } },
];

export function LibraryHanziSkillLevelBreakdownContent({
  hanziWord,
  skillSrsStates,
  hasPinyin,
}: {
  hanziWord: HanziWord;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
  hasPinyin: boolean;
}) {
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const breakdown = getHanziWordSkillBreakdown({
    hanziWord,
    skillSrsStates,
    hasPinyin,
  });

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  return (
    <View className="gap-2 pt-1">
      <View className="relative h-4">
        {thresholdAxisTicks.map((tick) => (
          <Text
            key={tick.rank}
            className={`
              absolute font-sans text-[11px] text-muted-fg

              ${tick.extraClassName ?? ``}
            `}
            style={tick.positionStyle}
          >
            {tick.label}
          </Text>
        ))}
      </View>

      <View className="relative gap-3">
        <View className="pointer-events-none absolute inset-0 z-0">
          {thresholdGridLines.map((line) => (
            <View
              key={line.rank}
              className="absolute inset-y-0 border-l border-dashed border-fg/15"
              style={line.positionStyle}
            />
          ))}
        </View>

        <View className="relative z-10 gap-3">
          {breakdown.items.map((item) => (
            <SkillThresholdBarRow
              key={item.id}
              item={item}
              isExpanded={expandedIds.has(item.id)}
              onToggle={() => {
                toggleExpanded(item.id);
              }}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

function SkillThresholdBarRow({
  item,
  isExpanded,
  onToggle,
}: {
  item: HanziWordSkillBreakdownItem;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const hasChildren = item.children.length > 0;
  const labelNode = (
    <Text
      className={`
        font-sans text-sm

        ${item.holdingBack ? `font-medium text-fg-loud` : `text-fg`}
      `}
    >
      {item.label}
    </Text>
  );

  if (!hasChildren) {
    return (
      <View className="gap-1">
        {labelNode}
        <SkillProgressBar
          item={item}
          accessibilityLabel={`${item.label} proficiency`}
        />
      </View>
    );
  }

  return (
    <View className="gap-2">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        aria-expanded={isExpanded}
        className="
          gap-1

          active:opacity-75

          web:cursor-pointer
        "
        onPress={onToggle}
      >
        <View className="flex-row items-center gap-1">
          {labelNode}
          <Icon
            icon={isExpanded ? `chevron-down` : `chevron-right`}
            size={12}
            tintColorClassName="accent-muted-fg"
          />
        </View>
        <SkillProgressBar
          item={item}
          accessibilityLabel={`${item.label} proficiency`}
        />
      </Pressable>

      {isExpanded ? (
        <View className="gap-2 pt-0.5">
          <Text className="pl-3 font-sans text-[11px] text-muted-fg">
            Does not affect overall level
          </Text>
          {item.children.map((child) => (
            <View key={child.id} className="gap-1">
              <Text className="pl-3 font-sans text-xs text-muted-fg">
                {child.label}
              </Text>
              <SkillProgressBar
                item={child}
                accessibilityLabel={`${item.label} ${child.label.toLowerCase()} proficiency`}
                trackClassName="h-1.5"
                barClassName="h-1.5 opacity-85"
              />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function SkillProgressBar({
  item,
  accessibilityLabel,
  trackClassName = `h-2`,
  barClassName = `h-2`,
}: {
  item: HanziWordSkillBreakdownItem;
  accessibilityLabel: string;
  trackClassName?: string;
  barClassName?: string;
}) {
  const level = rankPresentation[item.rank];
  const style = proficiencyStyle[level.color];

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.round(item.chartPosition * 100),
        text: level.label,
      }}
      className={`
        relative w-full overflow-hidden rounded-full bg-fg/10

        ${trackClassName}
      `}
    >
      {item.rank === 0 ? null : (
        <View
          className={`
            rounded-full

            ${barClassName}
            ${style.barProgressClass}
          `}
          style={{
            width: `${item.chartPosition * 100}%`,
          }}
        />
      )}
    </View>
  );
}
