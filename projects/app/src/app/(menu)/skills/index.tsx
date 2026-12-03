import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { Icon } from "@/client/ui/Icon";
import { RectButton } from "@/client/ui/RectButton";
import { SectionTitle } from "@/client/ui/SectionTitle";
import { StudyListFormModal } from "@/client/ui/StudyListFormModal";
import { surfaceClass } from "@/client/ui/surfaceStyles";
import { useDb } from "@/client/ui/hooks/useDb";
import { useStudyLists } from "@/client/ui/hooks/useStudyLists";
import { useLiveQuery } from "@tanstack/react-db";
import { Link } from "expo-router";
import { useState } from "react";
import { Pressable } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { cn } from "tailwind-variants";

function formatStudyListSummary(
  sublistCount: number,
  wordCount: number,
): string {
  const wordsLabel = wordCount === 1 ? `1 word` : `${wordCount} words`;
  if (sublistCount === 0) {
    return wordsLabel;
  }
  const sublistsLabel =
    sublistCount === 1 ? `1 sublist` : `${sublistCount} sublists`;
  return `${sublistsLabel} · ${wordsLabel}`;
}

export default function SkillsPage() {
  const db = useDb();
  const { data: bookmarkedWords } = useLiveQuery({
    query: (q) => q.from({ word: db.bookmarkedHanziWordsCollection }),
  });
  const { tree } = useStudyLists();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/skills">
          Skills
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>

      <HeaderProvider.ScrollTrigger title="Skills" />

      <View className="gap-5">
        <View className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <SectionTitle>Study lists</SectionTitle>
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

          <Link href="/skills/bookmark" asChild>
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
              href={`/skills/lists/${encodeURIComponent(node.list.listId)}`}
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
          {([1, 2, 3, 4] as const).map((level) => (
            <Link href={`/skills/hsk/${level}`} asChild key={level}>
              <Pressable
                className={cn(
                  surfaceClass({ interactive: true }),
                  `flex-row items-center justify-between px-4 py-3`,
                )}
              >
                <View className="flex-row items-center gap-3">
                  <Text className="pyly-body-title text-fg-loud">{`HSK ${level}`}</Text>
                </View>
                <Text className="pyly-body-caption text-muted-fg">Open</Text>
              </Pressable>
            </Link>
          ))}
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
