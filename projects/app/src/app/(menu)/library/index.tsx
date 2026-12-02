import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { BookmarkList } from "@/client/ui/BookmarkList";
import { LibraryDictionarySearch } from "@/client/ui/LibraryDictionarySearch";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";

export default function LibraryIndexPage() {
  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/library">
          Library
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>
      <HeaderProvider.ScrollTrigger title="Library" />

      <View className="gap-6">
        <Text className="pyly-body-caption text-muted-fg">
          Explore characters, words, and meanings with stories, breakdowns, and
          pronunciation.
        </Text>

        <LibraryDictionarySearch />

        <BookmarkList showSeeAllLink limit={10} />
      </View>
    </>
  );
}
