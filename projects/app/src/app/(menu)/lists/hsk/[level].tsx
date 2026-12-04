import { dictionaryQuery } from "@/client/query";
import { DropdownMenu } from "@/client/ui/DropdownMenu";
import { useStudyLists } from "@/client/ui/hooks/useStudyLists";
import { Icon } from "@/client/ui/Icon";
import { RectButton } from "@/client/ui/RectButton";
import { SkillWordRows } from "@/client/ui/SkillWordRows";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import type { Dictionary } from "@/data/model";
import { getUniqueImportedListName } from "@/data/studyLists";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";

type HskLevel = `1` | `2` | `3` | `4`;

const hskLevels: readonly HskLevel[] = [`1`, `2`, `3`, `4`];

export default function ListsHskLevelRoutePage() {
  const { level } = useLocalSearchParams<{ level?: string }>();
  const router = useRouter();
  const parsedLevel = parseHskLevel(level);
  const { data: dictionary } = useQuery(dictionaryQuery);
  const { lists, importList } = useStudyLists();
  const [isImporting, setIsImporting] = useState(false);

  if (parsedLevel == null) {
    return null;
  }

  const words = hskWordsFromDictionary(dictionary, parsedLevel);

  const handleImport = async () => {
    if (dictionary == null || isImporting) {
      return;
    }
    setIsImporting(true);
    try {
      const listId = await importList({
        name: getUniqueImportedListName(`HSK ${parsedLevel}`, lists),
        hanziWords: words,
      });
      router.push(`/lists/${encodeURIComponent(listId)}`);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/lists">
          Lists
        </HeaderProvider.Breadcrumbs.Item>
        <HeaderProvider.Breadcrumbs.Item
          menu={<HskLevelMenu currentLevel={parsedLevel} />}
        >
          {`HSK ${parsedLevel}`}
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>

      <View className="gap-5">
        <View className="flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="pyly-body-title">{`HSK ${parsedLevel}`}</Text>
            {dictionary == null ? null : (
              <Text className="pyly-body-caption text-muted-fg">
                {`${words.length} words`}
              </Text>
            )}
            <HeaderProvider.ScrollTrigger title={`HSK ${parsedLevel}`} />
          </View>
          <RectButton
            variant="filled"
            color="blue"
            iconStart="plus"
            disabled={dictionary == null || isImporting}
            onPress={() => {
              void handleImport();
            }}
          >
            {isImporting ? `Importing...` : `Import list`}
          </RectButton>
        </View>

        <SkillWordRows hanziWords={words} showHskLozenges={false} />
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
            router.push(`/lists/hsk/${level}`);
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
