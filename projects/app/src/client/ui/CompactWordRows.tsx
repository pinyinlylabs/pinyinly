import type { DictionaryCollectionEntry } from "@/client/db";
import { Link } from "expo-router";
import { Pressable } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { HanziPinyinText } from "./HanziPinyinText";
import { HskLozengeWithTooltip } from "./HskLozengeWithTooltip";
import { Icon } from "./Icon";
import { useLibraryNavigation } from "./LibraryNavigationContext";
import { libraryEntryHref, libraryHanziWordHref } from "./libraryRoutes";

export interface CompactWordRowsEntry {
  hanzi: DictionaryCollectionEntry[`hanzi`];
  hanziWord: DictionaryCollectionEntry[`hanziWord`] | undefined | null;
  hsk: DictionaryCollectionEntry[`hsk`] | undefined | null;
  hskFirstAppearance:
    | DictionaryCollectionEntry[`hskFirstAppearance`]
    | undefined
    | null;
  gloss: DictionaryCollectionEntry[`gloss`] | undefined | null;
  pinyin: DictionaryCollectionEntry[`pinyin`] | undefined | null;
}

export function CompactWordRows({
  dictionaryEntries,
}: {
  dictionaryEntries: readonly CompactWordRowsEntry[];
}) {
  const { presentation } = useLibraryNavigation();
  const isModal = presentation === `modal`;

  return (
    <View className="-my-1.5 gap-1">
      {dictionaryEntries.map((entry, i) => {
        const hanzi = entry.hanzi;
        const pinyin = entry.pinyin?.[0];
        const gloss = entry.gloss?.[0];
        const href =
          entry.hanziWord == null
            ? libraryEntryHref({ hanzi, modal: isModal })
            : libraryHanziWordHref(entry.hanziWord, { modal: isModal });

        return (
          <Link href={href} push={isModal} asChild key={i}>
            <Pressable className="flex flex-row items-center gap-2 py-1.5">
              <HanziPinyinText
                hanzi={hanzi}
                pinyin={pinyin}
                lozenges={<HskLozengeWithTooltip entries={[entry]} size="sm" />}
              />

              <View className="flex-1" />

              {gloss == null ? null : (
                <Text
                  className="ml-4 flex-1 text-right font-sans text-base"
                  numberOfLines={2}
                >
                  {gloss}
                </Text>
              )}

              <Icon
                icon="chevron-right"
                size={12}
                className="ml-2"
                tintColorClassName="accent-muted-fg"
              />
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}
