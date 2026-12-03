import { BookmarkList } from "@/client/ui/BookmarkList";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { View } from "@/client/ui/View";

export default function BookmarksPage() {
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
        <BookmarkList showSortControl showBookmarkAction />
      </View>
    </>
  );
}
