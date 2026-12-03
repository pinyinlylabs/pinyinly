import { LibraryHanziMeaningBookmarkButton } from "@/client/ui/LibraryHanziBookmarkMenu";
import { StudyListSortButton } from "@/client/ui/StudyListSortButton";
import { StudyListWordsView } from "@/client/ui/StudyListWordsView";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { useDb } from "@/client/ui/hooks/useDb";
import { useStudyListSortOrder } from "@/client/ui/hooks/useStudyListSortOrder";
import { useLiveQuery } from "@tanstack/react-db";
import { useRouter } from "expo-router";
import { Pressable } from "react-native";

export function BookmarkList({
  showSeeAllLink = false,
  showSortControl = false,
  showBookmarkAction = false,
  limit,
}: {
  showSeeAllLink?: boolean;
  showSortControl?: boolean;
  showBookmarkAction?: boolean;
  limit?: number;
}) {
  const router = useRouter();
  const db = useDb();
  const { data: words, isLoading } = useLiveQuery({
    query: (q) => q.from({ word: db.bookmarkedHanziWordsCollection }),
  });
  const { sortOrder: persistedSortOrder, setSortOrder } = useStudyListSortOrder(
    showSortControl ? `bookmarks` : null,
  );
  const effectiveSortOrder = showSortControl
    ? persistedSortOrder
    : `added-desc`;

  return (
    <View className="gap-6">
      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="pyly-body-heading">Bookmarks ({words.length})</Text>

          {showSeeAllLink ? (
            <Pressable
              onPress={() => {
                router.push(`/lists/bookmarks`);
              }}
              className={`
                rounded-md px-2 py-1

                hover:bg-fg/5
              `}
            >
              <Text className="pyly-body-caption text-muted-fg">See all</Text>
            </Pressable>
          ) : null}
        </View>

        {showSortControl && !isLoading && words.length > 0 ? (
          <StudyListSortButton
            sortOrder={effectiveSortOrder}
            onChange={setSortOrder}
          />
        ) : null}

        {isLoading ? (
          <Text className="pyly-body-caption text-muted-fg">Loading...</Text>
        ) : words.length === 0 ? (
          <View className="rounded-lg bg-fg/5 p-6">
            <Text className="pyly-body text-center text-muted-fg">
              No bookmarks yet.
            </Text>
          </View>
        ) : (
          <StudyListWordsView
            words={words}
            sortOrder={effectiveSortOrder}
            limit={limit}
            renderLeadingAction={
              showBookmarkAction
                ? (hanziWord) => (
                    <LibraryHanziMeaningBookmarkButton
                      hanziWord={hanziWord}
                      menuAlign="start"
                    />
                  )
                : undefined
            }
          />
        )}
      </View>
    </View>
  );
}
