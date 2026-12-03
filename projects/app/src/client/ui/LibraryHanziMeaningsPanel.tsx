import type { DictionaryCollectionEntry } from "@/client/db";
import type {
  CharacterExampleSentence,
  HanziText,
  HanziWord,
  Hsk30Level,
  PartOfSpeech,
  Skill,
  SrsStateType,
} from "@/data/model";
import {
  partOfSpeechAbbreviationByPartOfSpeech,
  partOfSpeechNameByPartOfSpeech,
} from "@/data/model";
import { libraryPayloadQuery } from "@/client/query";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Pressable } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { useDb } from "./hooks/useDb";
import { LibraryExampleSentence } from "./LibraryExampleSentence";
import { LibraryHanziProgressLozenge } from "./LibraryHanziProgressLozenge";
import { HskLozengeWithTooltip } from "./HskLozengeWithTooltip";
import { LibraryHanziMeaningBookmarkButton } from "./LibraryHanziBookmarkMenu";
import { Lozenge } from "./Lozenge";
import { Tooltip } from "./Tooltip";

interface LibraryHanziMeaningsPanelProps {
  hanzi: HanziText;
  selectedHanziWord?: HanziWord | null;
  onHanziWordSelected?: (hanziWord: HanziWord) => void;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
}

export function LibraryHanziMeaningsPanel({
  hanzi,
  selectedHanziWord,
  onHanziWordSelected,
  skillSrsStates,
}: LibraryHanziMeaningsPanelProps) {
  const db = useDb();

  const { data: meanings } = useLiveQuery({
    query: (q) =>
      q
        .from({ entry: db.dictionaryCollection })
        .where(({ entry }) => eq(entry.hanzi, hanzi)),
  });

  const { data: libraryPayload } = useQuery(libraryPayloadQuery(hanzi));

  const isMeaningPicker = meanings.length > 1;

  useEffect(() => {
    if (
      selectedHanziWord != null ||
      onHanziWordSelected == null ||
      meanings.length !== 1
    ) {
      return;
    }

    const meaning = meanings[0];
    if (meaning != null) {
      onHanziWordSelected(meaning.hanziWord);
    }
  }, [meanings, onHanziWordSelected, selectedHanziWord]);

  return (
    <View className="gap-4">
      {meanings.length === 0 ? (
        <Text className="font-sans text-base text-muted-fg">
          No definitions at the moment.
        </Text>
      ) : (
        <View className="gap-3">
          {meanings.map((meaning) => (
            <DictionaryMeaningListItem
              key={meaning.id}
              meaning={meaning}
              description={
                libraryPayload?.curriculumMeanings?.find(
                  ({ id }) => id === meaning.hanziWord,
                )?.description
              }
              exampleSentence={
                libraryPayload?.curriculumMeaningExamples?.find(
                  ({ id }) => id === meaning.hanziWord,
                )?.exampleSentence
              }
              selected={
                isMeaningPicker && selectedHanziWord === meaning.hanziWord
              }
              onSelect={isMeaningPicker ? onHanziWordSelected : undefined}
              skillSrsStates={skillSrsStates}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function DictionaryMeaningListItem({
  meaning,
  description,
  exampleSentence,
  selected,
  onSelect,
  skillSrsStates,
}: {
  meaning: DictionaryCollectionEntry;
  description?: string;
  exampleSentence?: CharacterExampleSentence;
  selected: boolean;
  onSelect?: (hanziWord: HanziWord) => void;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
}) {
  const primaryPinyin = meaning.pinyin?.[0];
  const secondaryPinyins = meaning.pinyin?.slice(1) ?? [];

  return (
    <MeaningSelection
      hanziWord={meaning.hanziWord}
      selected={selected}
      onSelect={onSelect}
      className="gap-3"
    >
      <MeaningCoreText
        pinyin={primaryPinyin}
        glosses={meaning.gloss}
        pos={meaning.pos}
        hsk={meaning.hsk}
        hskFirstAppearance={meaning.hskFirstAppearance}
        hanziWord={meaning.hanziWord}
        skillSrsStates={skillSrsStates}
        selected={selected}
        onSelect={onSelect}
      />

      {description == null || description.length === 0 ? null : (
        <LabeledText label="Description">{description}</LabeledText>
      )}

      {exampleSentence == null ? null : (
        <LibraryExampleSentence exampleSentence={exampleSentence} />
      )}

      {secondaryPinyins.length === 0 ? null : (
        <LabeledText label="Other pinyin">
          {secondaryPinyins.join(`; `)}
        </LabeledText>
      )}
    </MeaningSelection>
  );
}

function MeaningSelection({
  hanziWord,
  selected,
  onSelect,
  className,
  children,
}: {
  hanziWord: HanziWord;
  selected: boolean;
  onSelect?: (hanziWord: HanziWord) => void;
  className: string;
  children: React.ReactNode;
}) {
  if (onSelect == null) {
    return <View className={className}>{children}</View>;
  }

  return (
    <View
      className={`
        flex-row items-start rounded-lg border

        ${selected ? `border-blue bg-blue/10` : `border-fg/10 bg-muted`}
      `}
    >
      <Pressable
        accessible={false}
        focusable={false}
        className={`
          min-w-0 flex-1 p-3

          ${className}
        `}
        onPress={() => {
          onSelect(hanziWord);
        }}
      >
        {children}
      </Pressable>
    </View>
  );
}

function MeaningCoreText({
  glosses,
  pinyin,
  pos,
  hsk,
  hskFirstAppearance,
  hanziWord,
  skillSrsStates,
  selected,
  onSelect,
}: {
  glosses: string[];
  pinyin?: string;
  pos?: PartOfSpeech;
  hsk?: Hsk30Level;
  hskFirstAppearance?: Hsk30Level;
  hanziWord: HanziWord;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
  selected: boolean;
  onSelect?: (hanziWord: HanziWord) => void;
}) {
  const primaryGloss = glosses[0] ?? ``;
  const secondaryGlosses = glosses.slice(1);
  const gloss = (
    <Text className="min-w-0 shrink font-sans text-base leading-6">
      <Text className="text-fg-loud">{primaryGloss}</Text>
      {secondaryGlosses.length === 0 ? null : (
        <Text className="text-fg">{`; ${secondaryGlosses.join(`; `)}`}</Text>
      )}
    </Text>
  );

  return (
    <View className="gap-1">
      {pinyin == null || pinyin.length === 0 ? null : (
        <Text className="font-sans text-base text-muted-fg">{pinyin}</Text>
      )}
      <View className="ml-4 flex-row items-start gap-2">
        <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-x-2 gap-y-1">
          {onSelect == null ? (
            gloss
          ) : (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              className="min-w-0 shrink"
              onPress={(event) => {
                event.stopPropagation();
                onSelect(hanziWord);
              }}
            >
              {gloss}
            </Pressable>
          )}
          {pos == null ? null : <PartOfSpeechLozenge pos={pos} />}
          {hsk == null && hskFirstAppearance == null ? null : (
            <HskLozengeWithTooltip
              entries={[{ hsk, hskFirstAppearance }]}
              size="sm"
            />
          )}
          <LibraryHanziProgressLozenge
            hanziWord={hanziWord}
            skillSrsStates={skillSrsStates}
            hasPinyin={pinyin != null && pinyin.length > 0}
            size="sm"
          />
        </View>
        <View className="-my-1.5 shrink-0">
          <LibraryHanziMeaningBookmarkButton hanziWord={hanziWord} />
        </View>
      </View>
    </View>
  );
}

function formatPartOfSpeechAbbr(pos: PartOfSpeech): string {
  const abbr = partOfSpeechAbbreviationByPartOfSpeech[pos];
  return /^[a-z]+$/u.test(abbr) ? `${abbr}.` : abbr;
}

function PartOfSpeechLozenge({ pos }: { pos: PartOfSpeech }) {
  const abbr = formatPartOfSpeechAbbr(pos);
  const fullName = partOfSpeechNameByPartOfSpeech[pos];

  return (
    <Tooltip placement="top" sideOffset={6}>
      <Tooltip.Trigger asChild>
        <Lozenge
          color="muted-fg"
          size="sm"
          textClassName="text-muted-fg/70"
          accessibilityRole="button"
          accessibilityLabel={`Part of speech: ${fullName}`}
        >
          {abbr}
        </Lozenge>
      </Tooltip.Trigger>
      <Tooltip.Content>
        <Text className="font-sans text-xs">{fullName}</Text>
      </Tooltip.Content>
    </Tooltip>
  );
}

function LabeledText({ children, label }: { children: string; label: string }) {
  return (
    <View className="gap-1">
      <Text className="font-sans text-base font-medium text-muted-fg uppercase">
        {label}
      </Text>
      <Text className="font-sans text-base leading-6 text-muted-fg">
        {children}
      </Text>
    </View>
  );
}
