import { useState } from "react";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { Icon } from "./Icon";
import { QuickSearchResults } from "./QuickSearchResults";
import { TextInputSingle } from "./TextInputSingle";

const maxResults = 24;

export function LibraryDictionarySearch() {
  const [query, setQuery] = useState(``);

  return (
    <View className="gap-4">
      <View className="relative">
        <Icon
          icon="search"
          size={16}
          className="absolute top-1/2 left-4 -translate-y-1/2"
          tintColorClassName="accent-muted-fg"
        />
        <TextInputSingle
          placeholder="Search by hanzi, pinyin, or English"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          className="pl-10"
        />
      </View>

      <QuickSearchResults
        query={query}
        onChangeQuery={setQuery}
        variant="cards"
        limit={maxResults}
        debounceMs={0}
        scrollable={false}
        emptyState={
          <Text className="pyly-body-caption text-muted-fg">
            Try a character, word, or meaning to jump into the library.
          </Text>
        }
      />
    </View>
  );
}
