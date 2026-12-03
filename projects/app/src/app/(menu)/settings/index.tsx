import { AiImageStyleSettingControl } from "@/client/ui/AiImageStyleSettingControl";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { SettingsRow, SettingsSection } from "@/client/ui/SettingsSection";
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

      <View className="gap-6 pb-7">
        <SettingsSection title="Theme">
          <SettingsRow
            title="Dark mode"
            description="Auto follows your device's appearance."
            control={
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
            }
          />
        </SettingsSection>

        <SettingsSection title="Sound">
          <SettingsRow
            title="Sound effects"
            description="Play sounds when interacting with audio controls."
            control={
              <UserSettingToggleButton
                entity={soundEffectsUserToggleSetting}
                accessibilityLabel="Sound effects"
              />
            }
          />
        </SettingsSection>

        <SettingsSection title="Learning">
          <SettingsRow
            title="Auto check answers"
            description='Automatically check the answer rather than needing to press "Check".'
            control={
              <UserSettingToggleButton entity={autoCheckUserToggleSetting} />
            }
          />
          <SettingsRow
            title="Repeat meaning after a mistake"
            description="Number of correct meaning answers required for a weak word."
            control={
              <Select
                accessibilityLabel="Meaning repeat count"
                options={weakWordRepeatCountOptions}
                value={String(
                  meaningWeakWordRepeatSetting.value?.count ??
                    defaultMeaningWeakWordRepeatCount,
                )}
                onValueChange={(value) => {
                  meaningWeakWordRepeatSetting.setValue({
                    count: Number(value),
                  });
                }}
                placeholder="Choose a repeat count"
                disabled={meaningWeakWordRepeatSetting.isLoading}
              />
            }
          />
          <SettingsRow
            title="Repeat pronunciation after a mistake"
            description="Number of correct pinyin answers required for a weak word."
            control={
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
            }
          />
          <SettingsRow
            title="Repeat writing after a mistake"
            description="Number of correct writing answers required for a weak word."
            control={
              <Select
                accessibilityLabel="Writing repeat count"
                options={weakWordRepeatCountOptions}
                value={String(
                  writingWeakWordRepeatSetting.value?.count ??
                    defaultWritingWeakWordRepeatCount,
                )}
                onValueChange={(value) => {
                  writingWeakWordRepeatSetting.setValue({
                    count: Number(value),
                  });
                }}
                placeholder="Choose a repeat count"
                disabled={writingWeakWordRepeatSetting.isLoading}
              />
            }
          />
        </SettingsSection>

        <SettingsSection title="Skills to practice">
          {practiceCategorySettings.map(({ title, description, entity }) => (
            <SettingsRow
              key={title}
              title={title}
              description={description}
              control={
                <UserSettingToggleButton
                  entity={entity}
                  accessibilityLabel={title}
                />
              }
            />
          ))}
        </SettingsSection>

        <SettingsSection title="Dictionary entries to study">
          {studySourceSettings.map(({ title, entity }) => (
            <SettingsRow
              key={title}
              title={title}
              control={
                <UserSettingToggleButton
                  entity={entity}
                  accessibilityLabel={title}
                />
              }
            />
          ))}
          {flatTree.map((node) => {
            const { state, enabledCount, totalCount } = getSubtreeToggleState(
              node.list.listId,
              lists,
              enabledByListId,
            );
            return (
              <SettingsRow
                key={node.list.listId}
                title={node.list.name}
                titleNumberOfLines={1}
                description={
                  state === `some`
                    ? `${enabledCount} of ${totalCount} lists enabled`
                    : undefined
                }
                contentStyle={
                  node.depth > 0 ? { paddingLeft: node.depth * 20 } : undefined
                }
                control={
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
                }
              />
            );
          })}
          <SettingsRow
            title="Include due reviews from other lists"
            description="Still review due and overdue words outside your selected study lists."
            control={
              <UserSettingToggleButton
                entity={studyIncludeOtherDueReviewsUserToggleSetting}
                accessibilityLabel="Include due reviews from other lists"
              />
            }
          />
        </SettingsSection>

        <UserSettingToggleGuard setting={soundMnemonicsUserToggleSetting}>
          <SettingsSection title="Images">
            <AiImageStyleSettingControl />
          </SettingsSection>
        </UserSettingToggleGuard>

        <View className="items-start">
          <RectButton href="/settings/developer" variant="bare">
            Developer settings
          </RectButton>
        </View>
      </View>
    </>
  );
}
