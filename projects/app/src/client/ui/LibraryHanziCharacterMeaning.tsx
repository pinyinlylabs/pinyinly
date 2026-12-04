import { useUserSetting } from "@/client/ui/hooks/useUserSetting";
import { useHanziWordMeaningHint } from "@/client/ui/hooks/useHanziWordMeaningHint";
import { useLibraryHanziCharacterMeaning } from "@/client/ui/hooks/useLibraryHanziCharacterMeaning";
import type {
  ActiveLibraryCharacterMeaning,
  LibraryHanziCharacterMeaningData,
} from "@/client/ui/hooks/useLibraryHanziCharacterMeaning";
import type { HanziCharacter, HanziText, HanziWord } from "@/data/model";
import {
  hanziWordMeaningHintCaptionSetting,
  hanziWordMeaningHintImagePromptSetting,
  hanziWordMeaningHintImageSetting,
  hanziWordMeaningHintTextSetting,
} from "@/data/userSettings";
import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { AiMeaningHintModal } from "./AiMeaningHintModal";
import type { MeaningHintComponent } from "./AiMeaningHintModal";
import { HanziDecompositionEditor } from "./HanziDecompositionEditor";
import { InlineEditableSettingImage } from "./InlineEditableSettingImage";
import { InlineEditableSettingText } from "./InlineEditableSettingText";
import { Pylymark } from "./Pylymark";
import { RectButton } from "./RectButton";
import { LibraryHanziCharacterMeaningBreakdown } from "./LibraryHanziCharacterMeaningBreakdown";
import { LibraryTitledBox } from "./LibraryTitledBox";
import {
  composeHintText,
  hintFirstLineLength,
  parseHintText,
} from "./hintText";

export function LibraryHanziCharacterMeaning({
  hanzi,
  hanziWord,
}: {
  hanzi: HanziCharacter;
  hanziWord: HanziWord | null;
}) {
  const [isEditMode, setIsEditMode] = useState(false);
  const data = useLibraryHanziCharacterMeaning(hanzi, hanziWord);

  return (
    <LibraryTitledBox
      title="Recognize the meaning"
      onEditingChange={setIsEditMode}
      bottomCaption={data.bottomCaption}
      className={hanziWord == null ? `opacity-50` : undefined}
    >
      <LibraryHanziCharacterMeaningContent
        hanzi={hanzi}
        isEditMode={isEditMode}
        {...data}
      />
    </LibraryTitledBox>
  );
}

export function LibraryHanziCharacterMeaningContent({
  hanzi,
  isEditMode,
  mnemonicDecompositionComponents,
  glossByHanzi,
  activeMeaning,
  primaryMeaningGloss,
}: {
  hanzi: HanziCharacter;
  isEditMode: boolean;
} & Pick<
  LibraryHanziCharacterMeaningData,
  | `mnemonicDecompositionComponents`
  | `glossByHanzi`
  | `activeMeaning`
  | `primaryMeaningGloss`
>) {
  const aiComponents: MeaningHintComponent[] = (
    mnemonicDecompositionComponents ?? []
  ).map((component) => ({
    hanzi: component.hanzi ?? undefined,
    label: component.label ?? undefined,
    meaning:
      component.label ??
      (component.hanzi == null ? undefined : glossByHanzi.get(component.hanzi)),
  }));

  return (
    <>
      <View className="gap-4 p-4">
        {isEditMode ? <HanziDecompositionEditor hanzi={hanzi} /> : null}

        <LibraryHanziCharacterMeaningBreakdown
          glossByHanzi={glossByHanzi}
          hanzi={hanzi}
          primaryMeaningGloss={primaryMeaningGloss}
          hanziComponents={mnemonicDecompositionComponents}
        />
      </View>

      <ExperimentalContent hanzi={hanzi} />

      {activeMeaning == null ? null : (
        <ActiveMeaningHintSection
          key={activeMeaning.hanziWord}
          hanzi={hanzi}
          activeMeaning={activeMeaning}
          aiComponents={aiComponents}
          isEditMode={isEditMode}
        />
      )}
    </>
  );
}

function ActiveMeaningHintSection({
  hanzi,
  activeMeaning,
  aiComponents,
  isEditMode,
}: {
  hanzi: HanziText;
  activeMeaning: ActiveLibraryCharacterMeaning;
  aiComponents: readonly MeaningHintComponent[];
  isEditMode: boolean;
}) {
  const { hanziWord } = activeMeaning;
  const hintState = useHanziWordMeaningHint(hanziWord);
  const hintSetting = useUserSetting({
    setting: hanziWordMeaningHintTextSetting,
    key: { hanziWord },
  });
  const imageSetting = useUserSetting({
    setting: hanziWordMeaningHintImageSetting,
    key: { hanziWord },
  });
  const imagePromptSetting = useUserSetting({
    setting: hanziWordMeaningHintImagePromptSetting,
    key: { hanziWord },
  });
  const captionSetting = useUserSetting({
    setting: hanziWordMeaningHintCaptionSetting,
    key: { hanziWord },
  });

  const [showHintEditor, setShowHintEditor] = useState<boolean | null>(null);
  const [showImageEditor, setShowImageEditor] = useState<boolean | null>(null);
  const [hintEditRequest, setHintEditRequest] = useState(0);
  const [showAiModal, setShowAiModal] = useState(false);

  const hasHint = hintState.hasText;
  const hasImage = imageSetting.value?.imageId != null;
  const captionText = captionSetting.value?.text.trim() ?? ``;
  const hasCaption = captionText.length > 0;

  const isHintSectionVisible = isEditMode
    ? (showHintEditor ?? hasHint)
    : hasHint;
  const isImageSectionVisible = isEditMode
    ? (showImageEditor ?? hasImage)
    : hasImage;

  if (!isHintSectionVisible && !isImageSectionVisible && !isEditMode) {
    return null;
  }

  const handleUploadError = (error: string) => {
    console.error(`Upload error:`, error);
  };

  return (
    <View
      className={`
        border-t border-surface-border bg-fg/[0.03]

        dark:border-fg/10 dark:bg-black/15
      `}
    >
      {isHintSectionVisible ? (
        <View className="px-6 py-4">
          <InlineEditableSettingText
            setting={hanziWordMeaningHintTextSetting}
            settingKey={{ hanziWord }}
            readonly={!isEditMode}
            editRequest={hintEditRequest}
            fallbackText={hintState.text ?? undefined}
            placeholder="Add a hint on the first line. Add details after a blank line."
            textClassName="font-sans text-[15px]/relaxed text-fg"
            maxLength={80}
            multiline
            showCounterAtRatio={0.8}
            counterLength={hintFirstLineLength}
            overLimitMessage="Keep the first line under 80 characters. Add details after a blank line."
            renderDisplay={(value) => (
              <MergedHintDisplay value={value} hanzi={hanzi} />
            )}
            onSaveValue={(nextHintText) => {
              setShowHintEditor((nextHintText?.length ?? 0) > 0);
            }}
          />
        </View>
      ) : null}

      {isImageSectionVisible ? (
        <View
          className={
            isHintSectionVisible ? `w-full gap-2 pb-4` : `w-full gap-2 py-4`
          }
        >
          <InlineEditableSettingImage
            readonly={!isEditMode}
            setting={hanziWordMeaningHintImageSetting}
            settingKey={{ hanziWord }}
            presetImageIds={/* TODO */ []}
            previewHeight={200}
            tileSize={64}
            enableAiGeneration
            initialAiPrompt={
              imagePromptSetting.value?.text ??
              hintState.text ??
              `Create an image representing ${activeMeaning.gloss[0] ?? hanzi}`
            }
            aspectRatio={`5:4`}
            onUploadError={handleUploadError}
            onSaveAiPrompt={(prompt) => {
              imagePromptSetting.setValue({
                hanziWord,
                text: prompt,
              });
            }}
            onChangeImageId={(nextImageId) => {
              setShowImageEditor(nextImageId != null);
            }}
          />

          {isEditMode ? (
            <View className="px-6">
              <InlineEditableSettingText
                setting={hanziWordMeaningHintCaptionSetting}
                settingKey={{ hanziWord }}
                readonly={false}
                placeholder="Add a caption for this image."
                textClassName="pyly-body-caption"
                maxLength={120}
              />
            </View>
          ) : hasCaption ? (
            <Text className="px-6 text-left pyly-body-caption text-muted-fg">
              {captionText}
            </Text>
          ) : null}
        </View>
      ) : null}

      {isEditMode ? (
        <View className="flex-row flex-wrap items-center gap-4 px-6 py-3">
          {isHintSectionVisible ? null : (
            <RectButton
              variant="bare"
              iconStart="keyboard"
              iconSize={20}
              className="opacity-80"
              onPress={() => {
                setShowHintEditor(true);
                setHintEditRequest((count) => count + 1);
              }}
            >
              Add hint
            </RectButton>
          )}
          {isImageSectionVisible ? null : (
            <RectButton
              variant="bare"
              iconStart="photos-filled"
              iconSize={20}
              className="opacity-80"
              onPress={() => {
                setShowImageEditor(true);
              }}
            >
              Add image
            </RectButton>
          )}
          <RectButton
            variant="bare"
            iconStart="ai"
            iconSize={20}
            className="opacity-80"
            onPress={() => {
              setShowAiModal(true);
            }}
          >
            Use AI
          </RectButton>
        </View>
      ) : null}

      {showAiModal ? (
        <AiMeaningHintModal
          hanzi={hanzi}
          meaning={{
            hanziWord,
            glosses: activeMeaning.gloss,
          }}
          components={aiComponents}
          onApplyHint={({ text, explanation }) => {
            const mergedHintText = composeHintText(text, explanation);
            hintSetting.setValue(
              mergedHintText == null
                ? null
                : {
                    hanziWord,
                    text: mergedHintText,
                  },
            );
            setShowHintEditor(mergedHintText != null);
          }}
          onDismiss={() => {
            setShowAiModal(false);
          }}
        />
      ) : null}
    </View>
  );
}

function ExperimentalContent({ hanzi }: { hanzi: HanziText }) {
  const [isPathExpanded, setIsPathExpanded] = useState(false);

  const data = experimentalDataByHanzi[hanzi];
  if (data == null) {
    return null;
  }

  const pathSteps = data.mentalPath;
  const hasIntermediateSteps = pathSteps.length > 2;
  const hiddenStepCount = hasIntermediateSteps ? pathSteps.length - 2 : 0;
  const isCollapsedWithHiddenSteps = hasIntermediateSteps && !isPathExpanded;

  const firstStep = pathSteps.at(0);
  const lastStep = pathSteps.at(-1);

  return (
    <View className="gap-4 px-10 pt-4">
      <View className="gap-1">
        <Text className="pyly-body">{data.coreIdea}</Text>
      </View>

      {isCollapsedWithHiddenSteps && firstStep != null && lastStep != null ? (
        <View className="gap-0 pt-4">
          <View className="min-w-0 flex-row gap-3">
            <View className="w-3 items-center pt-2">
              <View className="size-1.5 rounded-full bg-muted-fg" />
            </View>
            <View className="min-w-0 flex-1 gap-0.5 pb-1">
              <View className="flex-row flex-wrap items-start justify-start gap-1">
                <Text className="pyly-body text-left">
                  {renderMentalPathThought(firstStep.thought)}
                </Text>
              </View>
            </View>
          </View>

          <Pressable
            className="min-w-0 flex-row gap-3"
            onPress={() => {
              setIsPathExpanded(true);
            }}
          >
            <View className="w-3 items-center">
              <View className="h-5 w-px bg-muted-fg/35" />
              <Text className="-mt-0.5 pyly-body-caption text-muted-fg/70">
                {`↓`}
              </Text>
            </View>
            <View className="min-w-0 flex-1 justify-center">
              <Text className="text-left pyly-body-caption text-muted-fg/70">
                {`Show ${hiddenStepCount} hidden steps`}
              </Text>
            </View>
          </Pressable>

          <View className="min-w-0 flex-row gap-3">
            <View className="w-3 items-center pt-2">
              <View className="size-1.5 rounded-full bg-muted-fg" />
            </View>
            <View className="min-w-0 flex-1 gap-0.5 pb-2">
              <View className="flex-row flex-wrap items-start justify-start gap-1">
                <Text className="pyly-body text-left">
                  {renderMentalPathThought(lastStep.thought)}
                </Text>
              </View>
            </View>
          </View>
        </View>
      ) : (
        <View className="gap-1 pt-4">
          {pathSteps.map((step, stepIndex) => {
            const linkReason = step.reason ?? null;
            const isIntermediateStep =
              stepIndex > 0 && stepIndex < pathSteps.length - 1;
            const isLastStep = stepIndex === pathSteps.length - 1;

            return (
              <View
                className="min-w-0 flex-row gap-3"
                key={`mental:${stepIndex}`}
              >
                <Pressable
                  className="w-3 items-center pt-2"
                  onPress={
                    isLastStep
                      ? undefined
                      : () => {
                          setIsPathExpanded(false);
                        }
                  }
                >
                  <View
                    className={
                      isIntermediateStep
                        ? `size-1.5 rounded-full bg-muted-fg/70`
                        : `size-1.5 rounded-full bg-muted-fg`
                    }
                  />
                  {isLastStep ? null : (
                    <>
                      <View className="mt-1 w-px flex-1 bg-muted-fg/35" />
                      <Text className="-mt-1 pyly-body-caption text-muted-fg/70">
                        {`↓`}
                      </Text>
                    </>
                  )}
                </Pressable>

                <View className="min-w-0 flex-1 gap-0.5 pb-2">
                  <View className="flex-row flex-wrap items-start justify-start gap-1">
                    <Text
                      className={
                        isIntermediateStep
                          ? `pyly-body text-left text-muted-fg`
                          : `pyly-body text-left`
                      }
                    >
                      {renderMentalPathThought(step.thought)}
                    </Text>
                  </View>
                  {linkReason == null || !isPathExpanded ? null : (
                    <Text className="text-left pyly-body-caption text-muted-fg">
                      {linkReason}
                    </Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

function renderMentalPathThought(thought: string): ReactNode {
  return thought;
}

function MergedHintDisplay({
  value,
  hanzi,
}: {
  value: string;
  hanzi: HanziText;
}) {
  const parsed = parseHintText(value);

  if (parsed.hint.length === 0 && parsed.description == null) {
    return null;
  }

  return (
    <>
      <Text className={parsed.description == null ? undefined : `font-medium`}>
        <Pylymark source={parsed.hint} highlightToken={hanzi} />
      </Text>
      {parsed.description == null ? null : (
        <Text className="mt-2 block text-sm/relaxed font-normal text-muted-fg">
          <Pylymark source={parsed.description} highlightToken={hanzi} />
        </Text>
      )}
    </>
  );
}

interface ExperimentalCharacterData {
  readonly coreIdea: string;
  readonly mentalPath: readonly {
    readonly thought: string;
    readonly reason?: string;
  }[];
  readonly scene: string;
  readonly strength: string;
  readonly why: string;
}

const experimentalDataByHanzi: Readonly<
  Partial<Record<string, ExperimentalCharacterData>>
> = {
  表: {
    coreIdea: `A stack of ornate cloth is something you put on display, which leads naturally to showing or expressing something.`,
    mentalPath: [
      {
        thought: `a stack of ornate cloth`,
        reason: `Ornate cloth is usually meant to be displayed rather than hidden.`,
      },
      {
        thought: `put it on display`,
        reason: `Putting something on display means showing it openly.`,
      },
      {
        thought: `show openly`,
        reason: `Showing something openly easily extends to showing what you think.`,
      },
      {
        thought: `to express (one's opinion)`,
      },
    ],
    scene: `A shopkeeper arranges a stack of ornate cloth and puts it on display.`,
    strength: `strong`,
    why: `The path is short and concrete: stacked decorative cloth suggests display, and display leads naturally to showing or expressing.`,
  },
  春: {
    coreIdea: `Open hands held in the sun suggest warmer weather, which naturally brings spring.`,
    mentalPath: [
      {
        thought: `open hands in the sun`,
        reason: `People naturally picture feeling warmth from the sun on their hands.`,
      },
      {
        thought: `warm day`,
        reason: `A warm day is a familiar sign that winter is ending and spring is arriving.`,
      },
      {
        thought: `spring`,
      },
    ],
    scene: `I hold my open hands in the sun on a warm day, and it feels like spring.`,
    strength: `strong`,
    why: `This path uses a very familiar everyday experience: sunshine on your hands suggests warmer weather, which strongly cues spring.`,
  },
};
