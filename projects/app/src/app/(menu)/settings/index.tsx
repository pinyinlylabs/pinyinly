import { AiImageStyleSettingControl } from "@/client/ui/AiImageStyleSettingControl";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { SectionTitle } from "@/client/ui/SectionTitle";
import { UserSettingToggleGuard } from "@/client/ui/UserSettingToggleGuard";
import {
  ColorSchemeOverrideKind,
  colorSchemeOverrideSetting,
} from "@/client/theme";
import { DeviceStoreSelect } from "@/client/ui/DeviceStoreSelect";
import { UserSettingToggleButton } from "@/client/ui/UserSettingToggleButton";
import { Select } from "@/client/ui/Select";
import { ToggleButton } from "@/client/ui/ToggleButton";
import { useStudyLists } from "@/client/ui/hooks/useStudyLists";
import { useUserSetting } from "@/client/ui/hooks/useUserSetting";
import {
  practiceCategorySettings,
  studySourceSettings,
} from "@/client/ui/quizSettingsConfig";
import {
  getNextSubtreeToggleEnabled,
  getSubtreeToggleState,
} from "@/data/studyLists";
import {
  autoCheckUserToggleSetting,
  soundEffectsUserToggleSetting,
  defaultMeaningWeakWordRepeatCount,
  meaningWeakWordRepeatCountSetting,
  defaultPronunciationWeakWordRepeatCount,
  pronunciationWeakWordRepeatCountSetting,
  defaultWritingWeakWordRepeatCount,
  soundMnemonicsUserToggleSetting,
  studyIncludeOtherDueReviewsUserToggleSetting,
  writingWeakWordRepeatCountSetting,
} from "@/data/userSettings";
import { RectButton } from "@/client/ui/RectButton";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";

const colorSchemeOverrideOptions = [
  { value: `auto`, label: `System default` },
  { value: ColorSchemeOverrideKind.Light, label: `Light` },
  { value: ColorSchemeOverrideKind.Dark, label: `Dark` },
] as const;

const weakWordRepeatCountOptions = [
  { value: `1`, label: `1` },
  { value: `2`, label: `2` },
  { value: `3`, label: `3` },
  { value: `4`, label: `4` },
  { value: `5`, label: `5` },
] as const;

export default function SettingsPage() {
  const writingWeakWordRepeatSetting = useUserSetting({
    setting: writingWeakWordRepeatCountSetting,
  });
  const meaningWeakWordRepeatSetting = useUserSetting({
    setting: meaningWeakWordRepeatCountSetting,
  });
  const pronunciationWeakWordRepeatSetting = useUserSetting({
    setting: pronunciationWeakWordRepeatCountSetting,
  });
  const { lists, flatTree, enabledByListId, setSubtreeStudyEnabled } =
    useStudyLists();

  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/settings">
          Settings
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>
      <HeaderProvider.ScrollTrigger title="Settings" />

      <View className="gap-5">
        <View className="gap-2">
          <SectionTitle>Theme</SectionTitle>
          <View className="flex-row items-center gap-4">
            <View className="flex-1">
              <Text className="pyly-body-heading text-fg-loud">Dark mode</Text>
              <Text className="pyly-body-caption text-muted-fg">
                Auto follows your device&apos;s appearance.
              </Text>
            </View>
            <DeviceStoreSelect
              entity={colorSchemeOverrideSetting}
              entityFromValue={(value) =>
                value === `auto` ? null : { mode: value }
              }
              errorMessage="Could not save your color scheme override. Please try again."
              valueFromEntity={(value) => value?.mode ?? `auto`}
              accessibilityLabel="Color scheme"
              options={colorSchemeOverrideOptions}
              placeholder="Choose a color scheme"
            />
          </View>
        </View>
        <View className="gap-2">
          <SectionTitle>Sound</SectionTitle>
          <View className="flex-row items-center gap-4">
            <View className="flex-1">
              <Text className="pyly-body-heading text-fg-loud">
                Sound effects
              </Text>
              <Text className="pyly-body-caption text-muted-fg">
                Play sounds when interacting with audio controls.
              </Text>
            </View>
            <View>
              <UserSettingToggleButton
                entity={soundEffectsUserToggleSetting}
                accessibilityLabel="Sound effects"
              />
            </View>
          </View>
        </View>
        <View className="gap-2">
          <SectionTitle>Learning</SectionTitle>

          <View className="flex-row gap-4">
            <View className="flex-1">
              <Text className="pyly-body-heading text-fg-loud">
                Auto check answers
              </Text>
              <Text className="pyly-body-caption text-muted-fg">
                Automatically check the answer rather than needing to press
                &quot;Check&quot;.
              </Text>
            </View>
            <View>
              <UserSettingToggleButton entity={autoCheckUserToggleSetting} />
            </View>
          </View>

          <View className="flex-row items-center gap-4">
            <View className="flex-1">
              <Text className="pyly-body-heading text-fg-loud">
                Repeat meaning after a mistake
              </Text>
              <Text className="pyly-body-caption text-muted-fg">
                Number of correct meaning answers required for a weak word.
              </Text>
            </View>
            <Select
              accessibilityLabel="Meaning repeat count"
              options={weakWordRepeatCountOptions}
              value={String(
                meaningWeakWordRepeatSetting.value?.count ??
                  defaultMeaningWeakWordRepeatCount,
              )}
              onValueChange={(value) => {
                meaningWeakWordRepeatSetting.setValue({ count: Number(value) });
              }}
              placeholder="Choose a repeat count"
              disabled={meaningWeakWordRepeatSetting.isLoading}
            />
          </View>

          <View className="flex-row items-center gap-4">
            <View className="flex-1">
              <Text className="pyly-body-heading text-fg-loud">
                Repeat pronunciation after a mistake
              </Text>
              <Text className="pyly-body-caption text-muted-fg">
                Number of correct pinyin answers required for a weak word.
              </Text>
            </View>
            <Select
              accessibilityLabel="Pronunciation repeat count"
              options={weakWordRepeatCountOptions}
              value={String(
                pronunciationWeakWordRepeatSetting.value?.count ??
                  defaultPronunciationWeakWordRepeatCount,
              )}
              onValueChange={(value) => {
                pronunciationWeakWordRepeatSetting.setValue({
                  count: Number(value),
                });
              }}
              placeholder="Choose a repeat count"
              disabled={pronunciationWeakWordRepeatSetting.isLoading}
            />
          </View>

          <View className="flex-row items-center gap-4">
            <View className="flex-1">
              <Text className="pyly-body-heading text-fg-loud">
                Repeat writing after a mistake
              </Text>
              <Text className="pyly-body-caption text-muted-fg">
                Number of correct writing answers required for a weak word.
              </Text>
            </View>
            <Select
              accessibilityLabel="Writing repeat count"
              options={weakWordRepeatCountOptions}
              value={String(
                writingWeakWordRepeatSetting.value?.count ??
                  defaultWritingWeakWordRepeatCount,
              )}
              onValueChange={(value) => {
                writingWeakWordRepeatSetting.setValue({ count: Number(value) });
              }}
              placeholder="Choose a repeat count"
              disabled={writingWeakWordRepeatSetting.isLoading}
            />
          </View>

          <View className="gap-2 pt-6">
            <SectionTitle>Skills to practice</SectionTitle>
            {practiceCategorySettings.map(({ title, description, entity }) => (
              <View key={title} className="flex-row items-center gap-4">
                <View className="flex-1">
                  <Text className="pyly-body-heading text-fg-loud">
                    {title}
                  </Text>
                  <Text className="pyly-body-caption text-muted-fg">
                    {description}
                  </Text>
                </View>
                <View>
                  <UserSettingToggleButton
                    entity={entity}
                    accessibilityLabel={title}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>

        <View className="gap-2 pt-6">
          <SectionTitle>Dictionary entries to study</SectionTitle>
          {studySourceSettings.map(({ title, entity }) => (
            <View key={title} className="flex-row items-center gap-4">
              <View className="flex-1">
                <Text className="pyly-body-heading text-fg-loud">{title}</Text>
              </View>
              <View>
                <UserSettingToggleButton
                  entity={entity}
                  accessibilityLabel={title}
                />
              </View>
            </View>
          ))}
          {flatTree.map((node) => {
            const { state, enabledCount, totalCount } = getSubtreeToggleState(
              node.list.listId,
              lists,
              enabledByListId,
            );
            return (
              <View
                key={node.list.listId}
                className="flex-row items-center gap-4"
                style={
                  node.depth > 0 ? { paddingLeft: node.depth * 20 } : undefined
                }
              >
                <View className="min-w-0 flex-1">
                  <Text
                    className="pyly-body-heading text-fg-loud"
                    numberOfLines={1}
                  >
                    {node.list.name}
                  </Text>
                  {state === `some` ? (
                    <Text className="pyly-body-caption text-muted-fg">
                      {enabledCount} of {totalCount} lists enabled
                    </Text>
                  ) : null}
                </View>
                <View>
                  <ToggleButton
                    isActive={state === `all`}
                    onPress={() => {
                      setSubtreeStudyEnabled(
                        node.list.listId,
                        getNextSubtreeToggleEnabled(state),
                      );
                    }}
                    accessibilityLabel={node.path}
                  />
                </View>
              </View>
            );
          })}
          <View className="flex-row items-center gap-4 pt-2">
            <View className="flex-1">
              <Text className="pyly-body-heading text-fg-loud">
                Include due reviews from other lists
              </Text>
              <Text className="pyly-body-caption text-muted-fg">
                Still review due and overdue words outside your selected study
                lists.
              </Text>
            </View>
            <View>
              <UserSettingToggleButton
                entity={studyIncludeOtherDueReviewsUserToggleSetting}
                accessibilityLabel="Include due reviews from other lists"
              />
            </View>
          </View>
        </View>

        <UserSettingToggleGuard setting={soundMnemonicsUserToggleSetting}>
          <View className="gap-2 pt-6">
            <SectionTitle>Images</SectionTitle>
            <AiImageStyleSettingControl />
          </View>
        </UserSettingToggleGuard>

        <View className="pt-6">
          <RectButton href="/settings/developer" variant="bare">
            Developer settings
          </RectButton>
        </View>
      </View>
    </>
  );
}
