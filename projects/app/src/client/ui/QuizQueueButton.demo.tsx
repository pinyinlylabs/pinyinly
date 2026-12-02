import { SkillQueueContext } from "@/client/ui/contexts";
import { ExampleStack } from "@/client/ui/demo/components";
import { QuizQueueButton } from "@/client/ui/QuizQueueButton";
import { View } from "@/client/ui/View";
import type { SkillReviewQueue } from "@/data/skills";

function createDemoReviewQueue(
  overrides: Partial<SkillReviewQueue> = {},
): SkillReviewQueue {
  return {
    items: [],
    blockedCount: 0,
    retryCount: 0,
    dueCount: 8,
    newContentCount: 5,
    newDifficultyCount: 0,
    newDueAt: null,
    newOverDueAt: null,
    overDueCount: 12,
    ...overrides,
  };
}

export default () => {
  return (
    <View className="w-full gap-4">
      <ExampleStack
        title="Global practice (with counts)"
        childrenClassName="items-end"
      >
        <SkillQueueContext.Provider
          value={{
            loading: false,
            reviewQueue: createDemoReviewQueue(),
          }}
        >
          <QuizQueueButton />
        </SkillQueueContext.Provider>
      </ExampleStack>

      <ExampleStack
        title="List practice (hsk-1, no Study sources)"
        childrenClassName="items-end"
      >
        <SkillQueueContext.Provider
          value={{
            loading: false,
            listId: `hsk-1`,
            reviewQueue: createDemoReviewQueue({
              overDueCount: 0,
              dueCount: 4,
              newContentCount: 10,
            }),
          }}
        >
          <QuizQueueButton />
        </SkillQueueContext.Provider>
      </ExampleStack>
    </View>
  );
};
