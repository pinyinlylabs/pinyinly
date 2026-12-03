import { ExampleStack } from "@/client/ui/demo/components";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { rankPresentation } from "@/data/skills";
import { LibraryHanziProgressLozengeDisplay } from "./LibraryHanziProgressLozenge";

const examples: readonly {
  rank: 0 | 1 | 2 | 3 | 4;
  progress: number;
  isQueued?: boolean;
}[] = [
  { rank: 0, progress: 0, isQueued: true },
  { rank: 1, progress: 0 },
  { rank: 1, progress: 0.5 },
  { rank: 2, progress: 0 },
  { rank: 2, progress: 0.75 },
  { rank: 3, progress: 0 },
  { rank: 3, progress: 0.5 },
  { rank: 4, progress: 1 },
];

export default () => (
  <View className="w-full gap-4">
    <View className="gap-2">
      <Text className="font-sans text-sm text-muted-fg">Medium</Text>
      <View className="w-full flex-row flex-wrap gap-2">
        {examples.map(({ rank, progress, isQueued }) => (
          <ExampleStack
            key={`md-${rank}-${progress}-${isQueued ? `queued` : `default`}`}
            title={`${isQueued ? `Queued` : rankPresentation[rank].label} · ${progress * 100}%`}
          >
            <LibraryHanziProgressLozengeDisplay
              progress={progress}
              rank={rank}
              isQueued={isQueued}
            />
          </ExampleStack>
        ))}
      </View>
    </View>
    <View className="gap-2">
      <Text className="font-sans text-sm text-muted-fg">Small</Text>
      <View className="w-full flex-row flex-wrap gap-2">
        {examples.map(({ rank, progress, isQueued }) => (
          <ExampleStack
            key={`sm-${rank}-${progress}-${isQueued ? `queued` : `default`}`}
            title={`${isQueued ? `Queued` : rankPresentation[rank].label} · ${progress * 100}%`}
          >
            <LibraryHanziProgressLozengeDisplay
              progress={progress}
              rank={rank}
              isQueued={isQueued}
              size="sm"
            />
          </ExampleStack>
        ))}
      </View>
    </View>
  </View>
);
