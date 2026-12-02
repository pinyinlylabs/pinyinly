import { ExampleStack } from "@/client/ui/demo/components";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { rankPresentation } from "@/data/skills";
import { LibraryHanziProgressLozengeDisplay } from "./LibraryHanziProgressLozenge";

const examples = [
  { rank: 0, progress: 0 },
  { rank: 1, progress: 0 },
  { rank: 1, progress: 0.5 },
  { rank: 2, progress: 0 },
  { rank: 2, progress: 0.75 },
  { rank: 3, progress: 0 },
  { rank: 3, progress: 0.5 },
  { rank: 4, progress: 1 },
] as const;

export default () => (
  <View className="w-full gap-4">
    <View className="gap-2">
      <Text className="font-sans text-sm text-muted-fg">Medium</Text>
      <View className="w-full flex-row flex-wrap gap-2">
        {examples.map(({ rank, progress }) => (
          <ExampleStack
            key={`md-${rank}-${progress}`}
            title={`${rankPresentation[rank].label} · ${progress * 100}%`}
          >
            <LibraryHanziProgressLozengeDisplay
              progress={progress}
              rank={rank}
            />
          </ExampleStack>
        ))}
      </View>
    </View>
    <View className="gap-2">
      <Text className="font-sans text-sm text-muted-fg">Small</Text>
      <View className="w-full flex-row flex-wrap gap-2">
        {examples.map(({ rank, progress }) => (
          <ExampleStack
            key={`sm-${rank}-${progress}`}
            title={`${rankPresentation[rank].label} · ${progress * 100}%`}
          >
            <LibraryHanziProgressLozengeDisplay
              progress={progress}
              rank={rank}
              size="sm"
            />
          </ExampleStack>
        ))}
      </View>
    </View>
  </View>
);
