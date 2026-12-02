import { useSkillQueue } from "@/client/ui/hooks/useSkillQueue";
import type { UserSettingEntityLike } from "@/client/ui/hooks/useUserSetting";
import { useUserSettingToggle } from "@/client/ui/hooks/useUserSettingToggle";
import { QuizQueueLozenge } from "@/client/ui/QuizQueueLozenge";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import type { UserSettingToggleableEntity } from "@/data/userSettings";
import { soundEffectsUserToggleSetting } from "@/data/userSettings";
import { useRouter } from "expo-router";
import { cn } from "tailwind-variants";
import { DropdownMenu2 } from "./DropdownMenu2";
import { Icon } from "./Icon";
import {
  practiceCategorySettings,
  studySourceSettings,
} from "./quizSettingsConfig";
import { RectButton } from "./RectButton";

export function QuizQueueButton() {
  const skillQueue = useSkillQueue();
  const router = useRouter();

  const overDueCount = skillQueue.loading
    ? null
    : skillQueue.reviewQueue.overDueCount;
  const dueCount = skillQueue.loading ? null : skillQueue.reviewQueue.dueCount;
  const newCount = skillQueue.loading
    ? null
    : skillQueue.reviewQueue.newContentCount;

  return (
    <View className="relative size-8">
      <DropdownMenu2>
        <DropdownMenu2.Trigger asChild>
          <RectButton
            variant="bare"
            iconStart="inbox-filled"
            iconSize={32}
            accessibilityLabel="Quiz queue"
            className="size-8 p-0"
          />
        </DropdownMenu2.Trigger>
        <DropdownMenu2.Content align="end" sideOffset={10} className="w-60">
          <View className="flex-row items-center rounded-lg bg-fg/5 p-2">
            <QueueCountStat
              label="Overdue"
              count={overDueCount}
              dotClassName="bg-brick"
            />
            <QueueCountStat
              label="Due"
              count={dueCount}
              dotClassName="bg-cyanold"
            />
            <QueueCountStat
              label="New"
              count={newCount}
              dotClassName="bg-[var(--color-success)]"
            />
          </View>

          <DropdownMenu2.Separator />

          <DropdownMenu2.Label className="px-2 py-1 text-xs font-semibold tracking-wide text-muted-fg uppercase">
            Skills
          </DropdownMenu2.Label>

          {practiceCategorySettings.map(({ title, entity }) => (
            <UserSettingCheckboxItem
              key={title}
              setting={entity}
              label={title}
            />
          ))}

          {skillQueue.listId == null ? (
            <DropdownMenu2.Sub>
              <DropdownMenu2.SubTrigger inset>
                <Text>Study sources</Text>
              </DropdownMenu2.SubTrigger>
              <DropdownMenu2.SubContent>
                {studySourceSettings.map(({ title, entity }) => (
                  <UserSettingCheckboxItem
                    key={title}
                    setting={entity}
                    label={title}
                  />
                ))}
              </DropdownMenu2.SubContent>
            </DropdownMenu2.Sub>
          ) : null}

          <DropdownMenu2.Separator />

          <UserSettingCheckboxItem
            setting={soundEffectsUserToggleSetting}
            label="Sound effects"
          />

          <DropdownMenu2.Separator />

          <DropdownMenu2.Item
            onPress={() => {
              router.push(`/history`);
            }}
          >
            <Icon icon="time-circled" size={16} />
            <Text>Review history</Text>
          </DropdownMenu2.Item>

          <DropdownMenu2.Item
            onPress={() => {
              router.push(`/settings`);
            }}
          >
            <Icon icon="settings" size={16} />
            <Text>All settings</Text>
          </DropdownMenu2.Item>
        </DropdownMenu2.Content>
      </DropdownMenu2>

      <View pointerEvents="none" className="absolute top-[60%] left-[52%]">
        <QuizQueueLozenge className="border-2 border-solid border-bg" />
      </View>
    </View>
  );
}

function QueueCountStat({
  label,
  count,
  dotClassName,
}: {
  label: string;
  count: number | null;
  dotClassName: string;
}) {
  const displayCount = count == null ? `–` : count >= 999 ? `999+` : `${count}`;
  return (
    <View className="flex-1 items-center gap-0.5">
      <View className="flex-row items-center gap-1.5">
        <View className={cn(`size-2 rounded-full`, dotClassName)} />
        <Text
          className={cn(
            `font-sans text-sm font-bold tabular-nums`,
            count != null && count > 0 ? `text-fg-loud` : `text-muted-fg`,
          )}
        >
          {displayCount}
        </Text>
      </View>
      <Text className="font-sans text-xs text-muted-fg">{label}</Text>
    </View>
  );
}

function UserSettingCheckboxItem({
  setting,
  label,
}: {
  setting: UserSettingEntityLike<UserSettingToggleableEntity>;
  label: string;
}) {
  const { isLoading, isEnabled, setEnabled } = useUserSettingToggle(setting);

  return (
    <DropdownMenu2.CheckboxItem
      checked={isEnabled}
      disabled={isLoading}
      closeOnPress={false}
      onCheckedChange={setEnabled}
    >
      <Text>{label}</Text>
    </DropdownMenu2.CheckboxItem>
  );
}
