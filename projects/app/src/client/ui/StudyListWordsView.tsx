import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import type { HanziWord } from "@/data/model";
import type { StudyListWordSortOrder } from "@/data/studyLists";
import { groupBookmarkedWordsByAddedDate } from "@/data/studyLists";
import { format } from "date-fns/format";
import { isToday } from "date-fns/isToday";
import { isYesterday } from "date-fns/isYesterday";
import type { ReactNode } from "react";
import { SkillWordRows } from "./SkillWordRows";

export function StudyListWordsView({
  words,
  sortOrder,
  limit,
  renderLeadingAction,
}: {
  words: readonly { hanziWord: HanziWord; createdAt: Date }[];
  sortOrder: StudyListWordSortOrder;
  limit?: number;
  renderLeadingAction?: (hanziWord: HanziWord) => ReactNode;
}) {
  if (sortOrder === `added-asc` || sortOrder === `added-desc`) {
    const groups = groupBookmarkedWordsByAddedDate(
      words,
      limit,
      sortOrder === `added-asc` ? `asc` : `desc`,
    );
    return (
      <View className="gap-10 pt-3">
        {groups.map((group) => (
          <View key={group.date.getTime()} className="gap-3">
            <Text className="pyly-body-caption font-semibold text-muted-fg">
              {isToday(group.date)
                ? `Today`
                : isYesterday(group.date)
                  ? `Yesterday`
                  : format(group.date, `MMM d, yyyy`)}
            </Text>
            <SkillWordRows
              hanziWords={group.hanziWords}
              sortOrder="none"
              renderLeadingAction={renderLeadingAction}
            />
          </View>
        ))}
      </View>
    );
  }

  const seen = new Set<HanziWord>();
  const uniqueWords: HanziWord[] = [];
  for (const { hanziWord } of words) {
    if (!seen.has(hanziWord)) {
      seen.add(hanziWord);
      uniqueWords.push(hanziWord);
    }
  }
  const visibleWords =
    limit == null ? uniqueWords : uniqueWords.slice(0, limit);

  return (
    <View className="pt-3">
      <SkillWordRows
        hanziWords={visibleWords}
        sortOrder={sortOrder}
        renderLeadingAction={renderLeadingAction}
      />
    </View>
  );
}
