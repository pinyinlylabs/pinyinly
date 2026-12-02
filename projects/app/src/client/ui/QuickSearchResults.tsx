import { useBookmarkToggle } from "@/client/ui/hooks/useBookmarkToggle";
import type { HanziWord, PinyinlyObjectId } from "@/data/model";
import {
  assetIdFromPinyinlyObjectId,
  assetIdPinyinlyObjectIdKind,
  hanziWordFromPinyinlyObjectId,
  hanziWordPinyinlyObjectId,
  hanziWordPinyinlyObjectIdKind,
  pinyinlyObjectIdKind,
  pinyinSoundIdPinyinlyObjectId,
  pinyinSoundIdPinyinlyObjectIdKind,
  skillIdFromPinyinlyObjectId,
  skillPinyinlyObjectIdKind,
  soundIdFromPinyinlyObjectId,
} from "@/data/model";
import { quickSearchPickSetting } from "@/data/userSettings";
import { hanziFromHanziWord } from "@/dictionary";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useDebounce } from "@uidotdev/usehooks";
import type { Href } from "expo-router";
import { Link } from "expo-router";
import type { ReactNode } from "react";
import type { ViewProps } from "react-native";
import { Pressable, ScrollView } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { tv } from "tailwind-variants";
import type { QuickSearchResult } from "./hooks/useQuickSearch";
import { useQuickSearch } from "./hooks/useQuickSearch";
import { useDb } from "./hooks/useDb";
import { useUserSetting } from "./hooks/useUserSetting";
import { useUserSettingHistory } from "./hooks/useUserSettingHistory";
import { RectButton } from "./RectButton";
import { Tooltip } from "./Tooltip";

export type QuickSearchResultsVariant = `list` | `cards`;

type DisplayQuickSearchResult = Exclude<
  QuickSearchResult,
  { kind: `pinyinSound` }
>;

function quickSearchObjectIdForResult(
  result: QuickSearchResult,
): PinyinlyObjectId | null {
  switch (result.kind) {
    case `hanziWord`:
      return hanziWordPinyinlyObjectId(result.hanziWord);

    case `libraryDirect`:
      return null;

    case `pinyinSound`:
      return pinyinSoundIdPinyinlyObjectId(result.pinyinSoundId);

    default:
      result satisfies never;
      throw new Error(
        `Unknown result quick search result: ${JSON.stringify(result)}`,
      );
  }
}

export function QuickSearchResults({
  query,
  onChangeQuery,
  onSelect,
  variant = `list`,
  limit,
  debounceMs = 200,
  emptyState,
  scrollable = true,
}: {
  query: string;
  onChangeQuery: (q: string) => void;
  onSelect?: () => void;
  variant?: QuickSearchResultsVariant;
  limit?: number;
  debounceMs?: number;
  emptyState?: ReactNode;
  scrollable?: boolean;
}) {
  const trimmedQuery = query.trim();
  const debouncedQuery = useDebounce(trimmedQuery, debounceMs);
  const effectiveQuery = debounceMs > 0 ? debouncedQuery : trimmedQuery;
  const results = useQuickSearch(
    effectiveQuery,
    limit == null ? undefined : { limit },
  );
  const displayResults = results.filter(
    (result): result is DisplayQuickSearchResult =>
      result.kind !== `pinyinSound`,
  );

  const { setValue: setQuickSearchPick } = useUserSetting({
    setting: quickSearchPickSetting,
  });

  const hasQuery = effectiveQuery.length > 0;

  const onSelectResult = (result: DisplayQuickSearchResult) => {
    const objectId = quickSearchObjectIdForResult(result);

    if (objectId != null) {
      setQuickSearchPick({ objectId });
    }

    onSelect?.();
  };

  const content =
    hasQuery === false ? (
      (emptyState ?? (
        <RecentQueries
          variant={variant}
          onSelect={() => {
            // Don't re-add recent items to the recent history when selecting
            // them, otherwise we end up with duplicates.
            onSelect?.();
          }}
        />
      ))
    ) : displayResults.length === 0 ? (
      <NoResults
        query={effectiveQuery}
        onChangeQuery={onChangeQuery}
        variant={variant}
      />
    ) : (
      <View className={resultsListClass({ variant })}>
        {displayResults.map((result) => (
          <SearchResultItem
            key={
              result.kind === `libraryDirect`
                ? `libraryDirect:${result.hanzi}`
                : result.hanziWord
            }
            result={result}
            variant={variant}
            onSelect={onSelectResult}
          />
        ))}
      </View>
    );

  if (!scrollable) {
    return <>{content}</>;
  }

  return (
    <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
      {content}
    </ScrollView>
  );
}

function SearchResultItem({
  result,
  variant,
  onSelect,
}: {
  result: DisplayQuickSearchResult;
  variant: QuickSearchResultsVariant;
  onSelect: (result: DisplayQuickSearchResult) => void;
}) {
  switch (result.kind) {
    case `hanziWord`:
      return (
        <SearchResultRow
          variant={variant}
          href={`/library/${encodeURIComponent(result.hanzi)}`}
          onPress={() => {
            onSelect(result);
          }}
          trailingAction={
            <SearchResultBookmarkButton hanziWord={result.hanziWord} />
          }
        >
          <HanziWordSearchRowContent hanziWord={result.hanziWord} />
        </SearchResultRow>
      );

    case `libraryDirect`:
      return (
        <SearchResultRow
          variant={variant}
          href={`/library/${encodeURIComponent(result.hanzi)}`}
          onPress={() => {
            onSelect(result);
          }}
        >
          <Text className="font-sans text-2xl font-semibold text-fg-loud">
            {result.hanzi}
          </Text>
          <View className="min-w-0 flex-1">
            <Text className="font-sans text-sm">Open library page</Text>
          </View>
        </SearchResultRow>
      );

    default:
      result satisfies never;
  }
}

function HanziWordSearchRowContent({ hanziWord }: { hanziWord: HanziWord }) {
  const db = useDb();
  const { data: dictionaryEntry } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => eq(entry.hanziWord, hanziWord))
        .select(({ entry }) => ({ gloss: entry.gloss, pinyin: entry.pinyin }))
        .findOne(),
  });

  const hanzi = hanziFromHanziWord(hanziWord);
  const gloss = dictionaryEntry?.gloss[0];
  const pinyin = dictionaryEntry?.pinyin?.[0];

  return (
    <>
      <Text className="font-sans text-2xl font-semibold text-fg-loud">
        {hanzi}
      </Text>
      <View className="min-w-0 flex-1">
        {gloss == null ? null : (
          <Text className="font-sans text-sm">{gloss}</Text>
        )}
        {pinyin == null ? null : (
          <Text className="font-sans text-xs text-muted-fg">{pinyin}</Text>
        )}
      </View>
    </>
  );
}

function SearchResultBookmarkButton({ hanziWord }: { hanziWord: HanziWord }) {
  const { isBookmarked, isLoading, toggle } = useBookmarkToggle(hanziWord);

  return (
    <Tooltip>
      <Tooltip.Trigger asChild>
        <RectButton
          variant="bare"
          iconStart={isBookmarked ? `bookmark-filled` : `bookmark`}
          iconSize={20}
          accessibilityLabel={isBookmarked ? `Bookmarked` : `Bookmark`}
          className="text-muted-fg"
          disabled={isLoading}
          onPress={(event) => {
            event.stopPropagation();
            event.preventDefault();
            toggle();
          }}
        />
      </Tooltip.Trigger>
      <Tooltip.Content>
        <Text className="font-sans text-sm">
          {isBookmarked ? `Bookmarked` : `Bookmark`}
        </Text>
      </Tooltip.Content>
    </Tooltip>
  );
}

function RecentQueries({
  variant,
  onSelect,
}: {
  variant: QuickSearchResultsVariant;
  onSelect: () => void;
}) {
  const quickSearchHistory = useUserSettingHistory(quickSearchPickSetting);
  const items = quickSearchHistory.entries;

  if (items.length === 0) {
    return (
      <View className="items-center px-4 py-16">
        <Text className="font-sans text-lg text-muted-fg">
          No recent searches
        </Text>
      </View>
    );
  }

  return (
    <View className={resultsListClass({ variant })}>
      <Text className="px-5 pt-6 pb-4 font-sans text-base font-semibold uppercase">
        Recent
      </Text>
      {items.map((item) => {
        const objectId = item.value?.objectId;
        if (objectId == null) {
          return null;
        }

        const kind = pinyinlyObjectIdKind(objectId);

        if (kind == null) {
          return null;
        }

        switch (kind) {
          case hanziWordPinyinlyObjectIdKind: {
            const hanziWord = hanziWordFromPinyinlyObjectId(objectId);
            if (hanziWord == null) {
              return null;
            }

            return (
              <SearchResultRow
                key={item.id}
                variant={variant}
                onPress={onSelect}
                href={`/library/${encodeURIComponent(hanziFromHanziWord(hanziWord))}`}
                trailingAction={
                  <SearchResultBookmarkButton hanziWord={hanziWord} />
                }
              >
                <HanziWordSearchRowContent hanziWord={hanziWord} />
              </SearchResultRow>
            );
          }

          case pinyinSoundIdPinyinlyObjectIdKind: {
            const soundId = soundIdFromPinyinlyObjectId(objectId);
            if (soundId == null) {
              return null;
            }

            return (
              <SearchResultRow
                key={item.id}
                variant={variant}
                onPress={onSelect}
                href={`/sounds/${encodeURIComponent(soundId)}`}
              >
                <Text className="font-sans text-lg font-semibold text-fg-loud">
                  {soundId}
                </Text>
                <View className="min-w-0 flex-1">
                  <Text className="font-sans text-sm">Sound</Text>
                </View>
              </SearchResultRow>
            );
          }

          case skillPinyinlyObjectIdKind: {
            const skillId = skillIdFromPinyinlyObjectId(objectId);
            if (skillId == null) {
              return null;
            }

            return (
              <SearchResultRow
                key={item.id}
                variant={variant}
                onPress={onSelect}
                href={`/skills`}
              >
                <Text className="font-sans text-lg font-semibold text-fg-loud">
                  {skillId}
                </Text>
                <View className="min-w-0 flex-1">
                  <Text className="font-sans text-sm">Skill</Text>
                </View>
              </SearchResultRow>
            );
          }

          case assetIdPinyinlyObjectIdKind: {
            const assetId = assetIdFromPinyinlyObjectId(objectId);
            if (assetId == null) {
              return null;
            }

            return (
              <SearchResultRow
                key={item.id}
                variant={variant}
                onPress={onSelect}
                href={`./`}
              >
                <Text className="font-sans text-lg font-semibold text-fg-loud">
                  {assetId}
                </Text>
                <View className="min-w-0 flex-1">
                  <Text className="font-sans text-sm">Asset</Text>
                </View>
              </SearchResultRow>
            );
          }

          default:
            kind satisfies never;
        }

        return null;
      })}
    </View>
  );
}

function SearchResultRow({
  children,
  href,
  onPress,
  trailingAction,
  variant,
}: {
  children: ViewProps[`children`];
  href: Href;
  onPress?: () => void;
  trailingAction?: ReactNode;
  variant: QuickSearchResultsVariant;
}) {
  const hasTrailingAction = trailingAction != null;

  return (
    <View className={resultRowClass({ variant })}>
      <Link href={href} asChild>
        <Pressable
          onPress={onPress}
          className={resultRowLinkClass({ variant, hasTrailingAction })}
        >
          {children}
        </Pressable>
      </Link>
      {hasTrailingAction ? (
        <View className={resultRowTrailingClass({ variant })}>
          {trailingAction}
        </View>
      ) : null}
    </View>
  );
}

function NoResults({
  query,
  onChangeQuery,
  variant,
}: {
  query: string;
  onChangeQuery: (newQuery: string) => void;
  variant: QuickSearchResultsVariant;
}) {
  return (
    <View className={noResultsClass({ variant })}>
      <Text className={noResultsHeadingClass({ variant })}>
        No results for &quot;<Text className={``}>{query}</Text>&quot;
      </Text>

      <View className="w-full items-start gap-2">
        <Text className="font-sans text-sm font-semibold uppercase">
          Try searching for
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {[`learn`, `学`, `good`, `coffee`].map((suggestion) => (
            <RectButton
              key={suggestion}
              onPress={() => {
                onChangeQuery(suggestion);
              }}
              variant="rounded"
            >
              {suggestion}
            </RectButton>
          ))}
        </View>
      </View>
    </View>
  );
}

const resultsListClass = tv({
  variants: {
    variant: {
      list: ``,
      cards: `gap-2`,
    },
  },
});

const resultRowClass = tv({
  base: `
    flex-row items-center

    hover:bg-fg/5
  `,
  variants: {
    variant: {
      list: `border-t border-t-fg/10`,
      cards: `rounded-xl border border-fg/10 bg-bg-high`,
    },
  },
});

const resultRowLinkClass = tv({
  base: `min-w-0 flex-1 flex-row items-center gap-3`,
  variants: {
    variant: {
      list: `py-3.5 pl-5`,
      cards: `py-3 pl-4`,
    },
    hasTrailingAction: {
      true: `pr-2`,
      false: ``,
    },
  },
  compoundVariants: [
    {
      variant: `list`,
      hasTrailingAction: false,
      class: `pr-5`,
    },
    {
      variant: `cards`,
      hasTrailingAction: false,
      class: `pr-4`,
    },
  ],
});

const resultRowTrailingClass = tv({
  variants: {
    variant: {
      list: `pr-4`,
      cards: `pr-3`,
    },
  },
});

const noResultsClass = tv({
  base: `items-center`,
  variants: {
    variant: {
      list: `px-4 pt-10 pb-8`,
      cards: `rounded-xl border border-fg/10 bg-bg-high px-4 py-6`,
    },
  },
});

const noResultsHeadingClass = tv({
  base: `font-sans text-lg font-medium text-muted-fg`,
  variants: {
    variant: {
      list: `mb-10`,
      cards: `mb-6`,
    },
  },
});
