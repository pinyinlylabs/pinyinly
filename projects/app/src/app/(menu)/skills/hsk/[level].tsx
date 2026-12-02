import { dictionaryQuery } from "@/client/query";
import { DropdownMenu } from "@/client/ui/DropdownMenu";
import { Icon } from "@/client/ui/Icon";
import { SkillWordRows } from "@/client/ui/SkillWordRows";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import type { Dictionary } from "@/data/model";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";

type HskLevel = `1` | `2` | `3` | `4`;

const hskLevels: readonly HskLevel[] = [`1`, `2`, `3`, `4`];

export default function SkillsHskLevelRoutePage() {
  const { level } = useLocalSearchParams<{ level?: string }>();
  const parsedLevel = parseHskLevel(level);
  const { data: dictionary } = useQuery(dictionaryQuery);

  if (parsedLevel == null) {
    return null;
  }

  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/skills">
          Skills
        </HeaderProvider.Breadcrumbs.Item>
        <HeaderProvider.Breadcrumbs.Item
          menu={<HskLevelMenu currentLevel={parsedLevel} />}
        >
          {`HSK ${parsedLevel}`}
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>

      <View className="gap-5">
        <View>
          <Text className="pyly-body-title">{`HSK ${parsedLevel}`}</Text>
          <HeaderProvider.ScrollTrigger title={`HSK ${parsedLevel}`} />
        </View>

        <SkillWordRows
          hanziWords={hskWordsFromDictionary(dictionary, parsedLevel)}
          showHskLozenges={false}
        />
      </View>
    </>
  );
}

function parseHskLevel(level: string | undefined): HskLevel | null {
  if (level === `1` || level === `2` || level === `3` || level === `4`) {
    return level;
  }

  return null;
}

function HskLevelMenu({ currentLevel }: { currentLevel: HskLevel }) {
  const router = useRouter();

  return (
    <DropdownMenu.Content align="start" sideOffset={4}>
      {hskLevels.map((level) => (
        <DropdownMenu.Item
          key={level}
          className="justify-between"
          onPress={() => {
            router.push(`/skills/hsk/${level}`);
          }}
        >
          <Text>{`HSK ${level}`}</Text>
          {level === currentLevel ? (
            <Icon icon="check" tintColorClassName="accent-fg" size={16} />
          ) : null}
        </DropdownMenu.Item>
      ))}
    </DropdownMenu.Content>
  );
}

function hskWordsFromDictionary(
  dictionary: Dictionary | undefined,
  level: HskLevel,
) {
  if (dictionary == null) {
    return [];
  }

  switch (level) {
    case `1`: {
      return dictionary.hsk1HanziWords;
    }
    case `2`: {
      return dictionary.hsk2HanziWords;
    }
    case `3`: {
      return dictionary.hsk3HanziWords;
    }
    case `4`: {
      return dictionary.hsk4HanziWords;
    }
  }
}
