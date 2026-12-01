import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { BookmarkList } from "@/client/ui/BookmarkList";
import { WikiDictionarySearch } from "@/client/ui/WikiDictionarySearch";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";

export default function WikiIndexPage() {
  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/wiki">
          Wiki
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>
      <HeaderProvider.ScrollTrigger title="Wiki" />

      <View className="gap-6">
        <Text className="pyly-body-caption text-muted-fg">
          Explore characters, words, and meanings with stories, breakdowns, and
          pronunciation.
        </Text>

        <WikiDictionarySearch />

        <BookmarkList showSeeAllLink limit={10} />
      </View>
    </>
  );
}
