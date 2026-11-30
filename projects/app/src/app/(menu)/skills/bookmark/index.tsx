import { BookmarkList } from "@/client/ui/BookmarkList";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { RectButton } from "@/client/ui/RectButton";
import { useDb } from "@/client/ui/hooks/useDb";
import { useLiveQuery } from "@tanstack/react-db";
import { View } from "@/client/ui/View";

export default function BookmarksPage() {
  const db = useDb();
  const { data: words, isLoading } = useLiveQuery({
    query: (q) => q.from({ word: db.bookmarkedHanziWordsCollection }),
  });

  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/skills">
          Skills
        </HeaderProvider.Breadcrumbs.Item>
        <HeaderProvider.Breadcrumbs.Item href="/skills/bookmark">
          Bookmarks
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>

      <HeaderProvider.ScrollTrigger title="Bookmarks" />

      <View className="gap-5">
        <View className="items-end">
          <RectButton
            href="/learn/study"
            iconStart="chevron-right"
            disabled={isLoading || words.length === 0}
          >
            Practice
          </RectButton>
        </View>
        <BookmarkList />
      </View>
    </>
  );
}
