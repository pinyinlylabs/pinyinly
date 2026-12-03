import { DeviceStoreToggleButton } from "@/client/ui/DeviceStoreToggleButton";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import {
  SimpleCronIntervalKind,
  devThemeSwapIntervalSetting,
} from "@/client/theme";
import { DeviceStoreSelect } from "@/client/ui/DeviceStoreSelect";
import {
  DebuggerHotkey,
  isDebuggerHotkeyAvailable,
} from "@/client/ui/DebuggerHotkey.utils";
import { Kbd } from "@/client/ui/Kbd";
import { UserSettingToggleButton } from "@/client/ui/UserSettingToggleButton";
import { useShortcutDisplayLabel } from "@/client/ui/hooks/useShortcut";
import {
  characterStrokeConformanceUserToggleSetting,
  newSkillLessonUserToggleSetting,
  profileOverviewUserToggleSetting,
  soundMnemonicsUserToggleSetting,
  hanziWritingIssuesUserToggleSetting,
  quizResultTooSlowUserToggleSetting,
  libraryAiExplanationUserToggleSetting,
  libraryPageEditingUserToggleSetting,
} from "@/data/userSettings";
import { slowQueriesSetting } from "@/util/devtools";
import { Link } from "expo-router";
import { RectButton } from "@/client/ui/RectButton";
import { SettingsRow, SettingsSection } from "@/client/ui/SettingsSection";
import { View } from "@/client/ui/View";

const themeSwapIntervalOptions = [
  { value: null, label: `—` },
  { value: SimpleCronIntervalKind.Every5Seconds, label: `Every 5 seconds` },
  { value: SimpleCronIntervalKind.Every2Minutes, label: `Every 2 minutes` },
  { value: SimpleCronIntervalKind.Every5Minutes, label: `Every 5 minutes` },
  { value: SimpleCronIntervalKind.Hourly, label: `Hourly` },
  { value: SimpleCronIntervalKind.Daily, label: `Daily` },
] as const;

export default function DeveloperSettingsPage() {
  const debuggerHotkeyLabel = useShortcutDisplayLabel(DebuggerHotkey);

  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/settings">
          Settings
        </HeaderProvider.Breadcrumbs.Item>
        <HeaderProvider.Breadcrumbs.Item>
          Developer
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>
      <HeaderProvider.ScrollTrigger title="Developer" />

      <View className="gap-6 pb-7">
        <SettingsSection title="Appearance">
          <SettingsRow
            title="Theme swapping"
            description="Override the selected theme by alternating light and dark."
            control={
              <DeviceStoreSelect
                entity={devThemeSwapIntervalSetting}
                entityFromValue={(value) =>
                  value == null ? null : { interval: value }
                }
                valueFromEntity={(value) => value?.interval ?? null}
                accessibilityLabel="Theme swap interval"
                options={themeSwapIntervalOptions}
                placeholder="Choose a theme swap interval"
              />
            }
          />
        </SettingsSection>

        <SettingsSection title="Network">
          <SettingsRow
            title="Slow queries"
            description="Artificially increase local and network query latency by 1000 ms."
            control={<DeviceStoreToggleButton entity={slowQueriesSetting} />}
          />
        </SettingsSection>

        <SettingsSection title="Experimental">
          <SettingsRow
            title="New skill lesson"
            description="Show a lesson modal when you encounter a new word."
            control={
              <UserSettingToggleButton
                entity={newSkillLessonUserToggleSetting}
                accessibilityLabel="New skill lesson"
              />
            }
          />
          <SettingsRow
            title="Sound mnemonics"
            description="Show the Sounds page and pronunciation mnemonics on library pages."
            control={
              <UserSettingToggleButton
                entity={soundMnemonicsUserToggleSetting}
                accessibilityLabel="Sound mnemonics"
              />
            }
          />
          <SettingsRow
            title="Profile overview"
            description="Show the Overview section on your profile page."
            control={
              <UserSettingToggleButton
                entity={profileOverviewUserToggleSetting}
                accessibilityLabel="Profile overview"
              />
            }
          />
          <SettingsRow
            title="Hanzi writing issues"
            description="Highlight missing, extra, hook, and placement stroke issues on the writing canvas."
            control={
              <UserSettingToggleButton
                entity={hanziWritingIssuesUserToggleSetting}
                accessibilityLabel="Hanzi writing issues"
              />
            }
          />
          <SettingsRow
            title="Too slow quiz result"
            description="Show a “Too slow” result when an answer takes too long."
            control={
              <UserSettingToggleButton
                entity={quizResultTooSlowUserToggleSetting}
                accessibilityLabel="Too slow quiz result"
              />
            }
          />
          <SettingsRow
            title="Library page editing"
            description="Allow the Edit page menu option to show section edit buttons on library pages."
            control={
              <UserSettingToggleButton
                entity={libraryPageEditingUserToggleSetting}
                accessibilityLabel="Library page editing"
              />
            }
          />
          <SettingsRow
            title="Library AI explanation"
            description="Show the AI explanation box on library pages."
            control={
              <UserSettingToggleButton
                entity={libraryAiExplanationUserToggleSetting}
                accessibilityLabel="Library AI explanation"
              />
            }
          />
          <SettingsRow
            title="Character stroke conformance"
            description="Highlight component strokes that differ from the standalone component on library pages."
            control={
              <UserSettingToggleButton
                entity={characterStrokeConformanceUserToggleSetting}
                accessibilityLabel="Character stroke conformance"
              />
            }
          />
        </SettingsSection>

        {isDebuggerHotkeyAvailable ? (
          <SettingsSection title="Hotkeys">
            <SettingsRow
              title="Debugger"
              control={<Kbd>{debuggerHotkeyLabel}</Kbd>}
            />
          </SettingsSection>
        ) : null}

        {__DEV__ ? (
          <View className="items-start">
            <Link href="/dev/demo" asChild>
              <RectButton variant="bare">Dev demo</RectButton>
            </Link>
          </View>
        ) : null}
      </View>
    </>
  );
}
