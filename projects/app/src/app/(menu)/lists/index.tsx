import { dictionaryQuery } from "@/client/query";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { Icon } from "@/client/ui/Icon";
import { RectButton } from "@/client/ui/RectButton";
import { SectionTitle } from "@/client/ui/SectionTitle";
import { StudyListFormModal } from "@/client/ui/StudyListFormModal";
import { surfaceClass } from "@/client/ui/surfaceStyles";
import { useDb } from "@/client/ui/hooks/useDb";
import { useStudyLists } from "@/client/ui/hooks/useStudyLists";
import type { HskLevel } from "@/data/studyLists";
import {
  formatStudyListSummary,
  getUniqueImportedListName,
  hskLevels,
  hskListHanziWords,
} from "@/data/studyLists";
import { useLiveQuery } from "@tanstack/react-db";
import { useQuery } from "@tanstack/react-query";
import { Link } from "expo-router";
import { useState } from "react";
import { Pressable } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { cn } from "tailwind-variants";

export default function ListsPage() {
  const db = useDb();
  const { data: bookmarkedWords } = useLiveQuery({
    query: (q) => q.from({ word: db.bookmarkedHanziWordsCollection }),
  });
  const { data: dictionary } = useQuery(dictionaryQuery);
  const { tree, lists, importList } = useStudyLists();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [importingLevel, setImportingLevel] = useState<HskLevel | null>(null);

  const handleImportHsk = async (level: HskLevel) => {
    if (dictionary == null || importingLevel != null) {
      return;
    }
    setImportingLevel(level);
    try {
      await importList({
        name: getUniqueImportedListName(`HSK ${level}`, lists),
        hanziWords: hskListHanziWords(dictionary, level),
      });
    } finally {
      setImportingLevel(null);
    }
  };

  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/lists">
          Lists
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>

      <HeaderProvider.ScrollTrigger title="Lists" />

      <View className="gap-5">
        <View className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <SectionTitle>Lists</SectionTitle>
            <RectButton
              variant="bare"
              iconStart="plus"
              iconSize={16}
              onPress={() => {
                setIsCreateModalOpen(true);
              }}
            >
              New list
            </RectButton>
          </View>

          <Link href="/lists/bookmarks" asChild>
            <Pressable
              className={cn(
                surfaceClass({ interactive: true }),
                `flex-row items-center justify-between px-4 py-3`,
              )}
            >
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className="pyly-body-title text-fg-loud">Bookmarks</Text>
                <Text className="pyly-body-caption text-muted-fg">
                  {bookmarkedWords.length === 1
                    ? `1 word`
                    : `${bookmarkedWords.length} words`}
                </Text>
              </View>
              <Icon icon="chevron-right" size={16} />
            </Pressable>
          </Link>

          {tree.map((node) => (
            <Link
              href={`/lists/${encodeURIComponent(node.list.listId)}`}
              asChild
              key={node.list.listId}
            >
              <Pressable
                className={cn(
                  surfaceClass({ interactive: true }),
                  `flex-row items-center justify-between px-4 py-3`,
                )}
              >
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text
                    className="pyly-body-title text-fg-loud"
                    numberOfLines={1}
                  >
                    {node.list.name}
                  </Text>
                  <Text className="pyly-body-caption text-muted-fg">
                    {formatStudyListSummary(
                      node.children.length,
                      node.recursiveWordCount,
                    )}
                  </Text>
                </View>
                <Icon icon="chevron-right" size={16} />
              </Pressable>
            </Link>
          ))}
        </View>

        <View className="gap-2">
          <SectionTitle>HSK</SectionTitle>
          <Text className="pyly-body-caption text-muted-fg">
            Import an HSK list to study its words.
          </Text>
          {hskLevels.map((level) => {
            const words =
              dictionary == null ? [] : hskListHanziWords(dictionary, level);
            const alreadyImported = lists.some(
              (list) => list.name.trim().toLowerCase() === `hsk ${level}`,
            );

            return (
              <View
                key={level}
                className={cn(
                  surfaceClass(),
                  `flex-row items-center justify-between gap-3 px-4 py-3`,
                )}
              >
                <Link href={`/lists/hsk/${level}`} asChild>
                  <Pressable className="min-w-0 flex-1 flex-row items-center justify-between gap-2">
                    <View className="min-w-0 flex-1 gap-0.5">
                      <Text className="pyly-body-title text-fg-loud">
                        {`HSK ${level}`}
                      </Text>
                      {dictionary == null ? null : (
                        <Text className="pyly-body-caption text-muted-fg">
                          {`${words.length} words`}
                        </Text>
                      )}
                    </View>
                    <Icon icon="chevron-right" size={16} />
                  </Pressable>
                </Link>
                {alreadyImported ? (
                  <Text className="px-2 pyly-body-caption text-muted-fg">
                    Imported
                  </Text>
                ) : (
                  <RectButton
                    variant="outline"
                    disabled={dictionary == null || importingLevel != null}
                    onPress={() => {
                      void handleImportHsk(level);
                    }}
                  >
                    {importingLevel === level ? `Importing...` : `Import`}
                  </RectButton>
                )}
              </View>
            );
          })}
        </View>
      </View>

      {isCreateModalOpen ? (
        <StudyListFormModal
          mode={{ kind: `create` }}
          onDismiss={() => {
            setIsCreateModalOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
