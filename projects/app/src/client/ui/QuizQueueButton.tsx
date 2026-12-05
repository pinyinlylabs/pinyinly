import { CheckboxIndicator } from "@/client/ui/Checkbox";
import { useBookmarksList } from "@/client/ui/hooks/useBookmarksList";
import { useSkillQueue } from "@/client/ui/hooks/useSkillQueue";
import { useStudyLists } from "@/client/ui/hooks/useStudyLists";
import type { UserSettingEntityLike } from "@/client/ui/hooks/useUserSetting";
import { useUserSettingToggle } from "@/client/ui/hooks/useUserSettingToggle";
import { QuizQueueLozenge } from "@/client/ui/QuizQueueLozenge";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import type { CustomStudyListId } from "@/data/model";
import type { CustomStudyList, StudyListTreeNode } from "@/data/studyLists";
import {
  getNextSubtreeToggleEnabled,
  getSubtreeListIds,
  getSubtreeToggleState,
  hasNestedStudyLists,
  summarizeActiveStudyLists,
} from "@/data/studyLists";
import type { UserSettingToggleableEntity } from "@/data/userSettings";
import {
  soundEffectsUserToggleSetting,
  studyBookmarksUserToggleSetting,
  studyIncludeOtherDueReviewsUserToggleSetting,
} from "@/data/userSettings";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView } from "react-native";
import { cn } from "tailwind-variants";
import { DropdownMenu } from "./DropdownMenu";
import { Icon } from "./Icon";
import type { IconName } from "./iconRegistry";
import { practiceCategorySettings } from "./quizSettingsConfig";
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
      <DropdownMenu>
        <DropdownMenu.Trigger asChild>
          <RectButton
            variant="bare"
            iconStart="inbox-filled"
            iconSize={32}
            accessibilityLabel="Quiz queue"
            className="size-8 p-0"
          />
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end" sideOffset={10} className="w-60">
          <View
            className="
              -mx-3 -mt-3 mb-1 flex-row items-center rounded-t-overlay border-b border-border
              bg-fg/5 p-3
            "
          >
            <QueueCountStat
              label="Overdue"
              count={overDueCount}
              icon="alarm-filled"
              activeTintClassName="accent-brick"
            />
            <QueueCountStat
              label="Due"
              count={dueCount}
              icon="inbox-filled"
              activeTintClassName="accent-cyanold"
            />
            <QueueCountStat
              label="New"
              count={newCount}
              icon="plant-filled"
              activeTintClassName="accent-success"
            />
          </View>

          <DropdownMenu.Label className="px-2 py-1 text-xs font-semibold tracking-wide text-muted-fg uppercase">
            Skills
          </DropdownMenu.Label>

          {practiceCategorySettings.map(({ title, entity }) => (
            <UserSettingCheckboxItem
              key={title}
              setting={entity}
              label={title}
            />
          ))}

          {skillQueue.listId == null ? (
            <>
              <DropdownMenu.Separator />
              <StudyListsSubmenu
                otherDueReviewCount={
                  skillQueue.loading
                    ? undefined
                    : skillQueue.otherDueReviewCount
                }
              />
            </>
          ) : null}

          <DropdownMenu.Separator />

          <SoundEffectsMenuItem />

          <DropdownMenu.Separator />

          <DropdownMenu.Item
            onPress={() => {
              router.push(`/history`);
            }}
          >
            <Icon icon="time-circled" size={16} />
            <Text>History</Text>
          </DropdownMenu.Item>

          <DropdownMenu.Item
            onPress={() => {
              router.push(`/settings`);
            }}
          >
            <Icon icon="settings" size={16} />
            <Text>All settings</Text>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu>

      <View pointerEvents="none" className="absolute top-[60%] left-[52%]">
        <QuizQueueLozenge className="border-2 border-solid border-bg" />
      </View>
    </View>
  );
}

function StudyListsSubmenu({
  otherDueReviewCount,
}: {
  otherDueReviewCount?: number;
}) {
  const {
    lists,
    tree,
    enabledByListId,
    isLoading: isStudyListsLoading,
    commitStudyListSettings,
  } = useStudyLists();
  const bookmarksList = useBookmarksList();
  const bookmarksToggle = useUserSettingToggle(studyBookmarksUserToggleSetting);
  const includeOtherDueToggle = useUserSettingToggle(
    studyIncludeOtherDueReviewsUserToggleSetting,
  );
  const activeListSummary = summarizeActiveStudyLists({
    bookmarksEnabled: bookmarksToggle.isEnabled,
    tree,
    lists,
    enabledByListId,
  });

  return (
    <DropdownMenu.Sub>
      <DropdownMenu.SubTrigger>
        <View className="min-w-0 flex-1 flex-row items-center justify-between gap-2 pr-1">
          <Text>Lists</Text>
          <Text
            className="shrink truncate font-sans text-xs font-normal text-muted-fg"
            numberOfLines={1}
          >
            {activeListSummary}
          </Text>
        </View>
      </DropdownMenu.SubTrigger>
      <DropdownMenu.SubContent hideDefaultHeader className="w-64">
        <StudyListsPickerContent
          bookmarksEnabled={bookmarksToggle.isEnabled}
          bookmarksWordCount={
            bookmarksList.isLoading ? undefined : bookmarksList.words.length
          }
          otherDueReviewCount={otherDueReviewCount}
          includeOtherDue={includeOtherDueToggle.isEnabled}
          lists={lists}
          tree={tree}
          enabledByListId={enabledByListId}
          disabled={
            isStudyListsLoading ||
            bookmarksToggle.isLoading ||
            includeOtherDueToggle.isLoading
          }
          onCommit={commitStudyListSettings}
        />
      </DropdownMenu.SubContent>
    </DropdownMenu.Sub>
  );
}

function StudyListsPickerContent({
  bookmarksEnabled,
  bookmarksWordCount,
  otherDueReviewCount,
  includeOtherDue,
  lists,
  tree,
  enabledByListId,
  disabled,
  onCommit,
}: {
  bookmarksEnabled: boolean;
  bookmarksWordCount?: number;
  otherDueReviewCount?: number;
  includeOtherDue: boolean;
  lists: readonly CustomStudyList[];
  tree: readonly StudyListTreeNode[];
  enabledByListId: ReadonlyMap<CustomStudyListId, boolean>;
  disabled: boolean;
  onCommit: (input: {
    bookmarksEnabled?: boolean;
    listEnabledChanges?: ReadonlyMap<CustomStudyListId, boolean>;
    includeOtherDueReviews?: boolean;
  }) => Promise<void>;
}) {
  const submenu = DropdownMenu.useSubmenu();
  const [draftBookmarksEnabled, setDraftBookmarksEnabled] =
    useState(bookmarksEnabled);
  const [draftEnabledByListId, setDraftEnabledByListId] = useState(
    () => new Map(enabledByListId),
  );
  const [draftIncludeOtherDue, setDraftIncludeOtherDue] =
    useState(includeOtherDue);
  const [expandedIds, setExpandedIds] = useState(
    () => new Set<CustomStudyListId>(),
  );
  const [isSaving, setIsSaving] = useState(false);

  const isDisabled = disabled || isSaving;
  const hasNested = hasNestedStudyLists(lists);

  const hasChanges =
    draftBookmarksEnabled !== bookmarksEnabled ||
    draftIncludeOtherDue !== includeOtherDue ||
    lists.some(
      (list) =>
        (draftEnabledByListId.get(list.listId) ?? true) !==
        (enabledByListId.get(list.listId) ?? true),
    );

  const toggleExpanded = (listId: CustomStudyListId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(listId)) {
        next.delete(listId);
      } else {
        next.add(listId);
      }
      return next;
    });
  };

  const toggleSubtree = (listId: CustomStudyListId, nextEnabled: boolean) => {
    setDraftEnabledByListId((prev) => {
      const next = new Map(prev);
      for (const id of getSubtreeListIds(listId, lists)) {
        next.set(id, nextEnabled);
      }
      return next;
    });
  };

  const handleCancel = () => {
    setDraftBookmarksEnabled(bookmarksEnabled);
    setDraftEnabledByListId(new Map(enabledByListId));
    setDraftIncludeOtherDue(includeOtherDue);
    submenu.goBack();
  };

  const handleSave = async () => {
    if (!hasChanges || isDisabled) {
      return;
    }
    setIsSaving(true);
    try {
      const listEnabledChanges = new Map<CustomStudyListId, boolean>();
      for (const list of lists) {
        const initial = enabledByListId.get(list.listId) ?? true;
        const draft = draftEnabledByListId.get(list.listId) ?? true;
        if (draft !== initial) {
          listEnabledChanges.set(list.listId, draft);
        }
      }

      await onCommit({
        ...(draftBookmarksEnabled === bookmarksEnabled
          ? {}
          : { bookmarksEnabled: draftBookmarksEnabled }),
        ...(listEnabledChanges.size === 0 ? {} : { listEnabledChanges }),
        ...(draftIncludeOtherDue === includeOtherDue
          ? {}
          : { includeOtherDueReviews: draftIncludeOtherDue }),
      });
      submenu.close();
    } finally {
      setIsSaving(false);
    }
  };

  const renderTreeNodes = (
    nodes: readonly StudyListTreeNode[],
    ancestorHasMoreSiblings: readonly boolean[] = [],
  ) => {
    const anySiblingHasChildren = nodes.some(
      (node) => node.children.length > 0,
    );

    return nodes.map((node, index) => {
      const { state } = getSubtreeToggleState(
        node.list.listId,
        lists,
        draftEnabledByListId,
      );
      const hasChildren = node.children.length > 0;
      const isExpanded = expandedIds.has(node.list.listId);
      const isLast = index === nodes.length - 1;

      return (
        <View key={node.list.listId}>
          <View className="flex-row items-center">
            {node.depth > 0 ? (
              <>
                {ancestorHasMoreSiblings.map((hasMore, depthIndex) => (
                  <View
                    key={depthIndex}
                    className="w-5 shrink-0 items-center self-stretch"
                  >
                    {hasMore ? (
                      <View className="w-px flex-1 bg-border" />
                    ) : null}
                  </View>
                ))}
                <View className="relative w-5 shrink-0 self-stretch">
                  <View
                    className="
                      absolute top-0 right-0 bottom-1/2 left-1/2 border-b border-l border-border
                    "
                  />
                  {isLast ? null : (
                    <View className="absolute top-1/2 bottom-0 left-1/2 w-px bg-border" />
                  )}
                </View>
              </>
            ) : null}

            {hasChildren ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  isExpanded
                    ? `Collapse ${node.list.name}`
                    : `Expand ${node.list.name}`
                }
                disabled={isDisabled}
                onPress={(event) => {
                  event.stopPropagation();
                  toggleExpanded(node.list.listId);
                }}
                className={`
                  size-5 shrink-0 items-center justify-center rounded

                  active:bg-fg/10

                  web:hover:bg-fg/10
                `}
              >
                <Icon
                  icon={isExpanded ? `chevron-down` : `chevron-right`}
                  size={12}
                  tintColorClassName="accent-muted-fg"
                />
              </Pressable>
            ) : anySiblingHasChildren ? (
              node.depth > 0 ? (
                <View className="w-5 shrink-0 items-center justify-center self-stretch">
                  <View className="h-px w-full bg-border" />
                </View>
              ) : (
                <View className="w-5 shrink-0" />
              )
            ) : null}

            <Pressable
              role="checkbox"
              accessibilityRole="checkbox"
              aria-checked={state === `some` ? `mixed` : state === `all`}
              accessibilityState={{
                checked: state === `some` ? `mixed` : state === `all`,
                disabled: isDisabled,
              }}
              disabled={isDisabled}
              onPress={() => {
                toggleSubtree(
                  node.list.listId,
                  getNextSubtreeToggleEnabled(state),
                );
              }}
              className={cn(
                `
                  min-w-0 flex-1 flex-row items-center gap-2 rounded p-2

                  active:bg-fg/10

                  sm:py-1.5

                  web:cursor-default web:outline-none

                  web:hover:bg-fg/10

                  web:focus-visible:bg-fg/10
                `,
                isDisabled && `opacity-50`,
              )}
            >
              <CheckboxIndicator
                checked={state === `all`}
                indeterminate={state === `some`}
                disabled={isDisabled}
              />
              <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
                <Text
                  className="shrink font-sans text-sm font-semibold text-fg select-none"
                  numberOfLines={1}
                >
                  {node.list.name}
                </Text>
                <CountPill count={node.recursiveWordCount} />
              </View>
            </Pressable>
          </View>

          {hasChildren && isExpanded
            ? renderTreeNodes(
                node.children,
                node.depth > 0 ? [...ancestorHasMoreSiblings, !isLast] : [],
              )
            : null}
        </View>
      );
    });
  };

  return (
    <View className="gap-1">
      {submenu.isDrilldown || hasChanges ? (
        <View
          className="
            -mx-3 -mt-3 mb-1 flex-row items-center justify-between gap-2 rounded-t-overlay border-b
            border-border bg-fg/5 px-3 py-1.5
          "
        >
          {hasChanges ? (
            <>
              <RectButton
                variant="bareDim"
                className="normal-case"
                disabled={isDisabled}
                onPress={handleCancel}
              >
                Cancel
              </RectButton>
              <RectButton
                variant="barePrimary"
                className="px-2.5 py-1 normal-case"
                disabled={isDisabled}
                onPress={() => {
                  void handleSave();
                }}
              >
                Save
              </RectButton>
            </>
          ) : (
            <DropdownMenu.SubBackItem className="flex-1" />
          )}
        </View>
      ) : null}

      <ScrollView className="max-h-60">
        <View className="flex-row items-center">
          {hasNested ? <View className="w-5 shrink-0" /> : null}
          <Pressable
            role="checkbox"
            accessibilityRole="checkbox"
            aria-checked={draftBookmarksEnabled}
            accessibilityState={{
              checked: draftBookmarksEnabled,
              disabled: isDisabled,
            }}
            disabled={isDisabled}
            onPress={() => {
              setDraftBookmarksEnabled((prev) => !prev);
            }}
            className={cn(
              `
                min-w-0 flex-1 flex-row items-center gap-2 rounded p-2

                active:bg-fg/10

                sm:py-1.5

                web:cursor-default web:outline-none

                web:hover:bg-fg/10

                web:focus-visible:bg-fg/10
              `,
              isDisabled && `opacity-50`,
            )}
          >
            <CheckboxIndicator
              checked={draftBookmarksEnabled}
              disabled={isDisabled}
            />
            <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
              <Text
                className="shrink font-sans text-sm font-semibold text-fg select-none"
                numberOfLines={1}
              >
                Bookmarks
              </Text>
              {bookmarksWordCount == null ? null : (
                <CountPill count={bookmarksWordCount} />
              )}
            </View>
          </Pressable>
        </View>

        {renderTreeNodes(tree)}
      </ScrollView>

      <DropdownMenu.Separator />

      <Pressable
        role="checkbox"
        accessibilityRole="checkbox"
        aria-checked={draftIncludeOtherDue}
        accessibilityState={{
          checked: draftIncludeOtherDue,
          disabled: isDisabled,
        }}
        disabled={isDisabled}
        onPress={() => {
          setDraftIncludeOtherDue((prev) => !prev);
        }}
        className={cn(
          `
            flex-row items-start gap-2 rounded p-2

            active:bg-fg/10

            sm:py-1.5

            web:cursor-default web:outline-none

            web:hover:bg-fg/10

            web:focus-visible:bg-fg/10
          `,
          isDisabled && `opacity-50`,
        )}
      >
        <View className="pt-0.5">
          <CheckboxIndicator
            checked={draftIncludeOtherDue}
            disabled={isDisabled}
          />
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          <View className="flex-row items-start gap-1.5">
            <Text className="shrink font-sans text-sm font-semibold text-fg select-none">
              Due reviews from other lists
            </Text>
            {otherDueReviewCount == null ? null : (
              <View className="mt-0.5">
                <CountPill count={otherDueReviewCount} />
              </View>
            )}
          </View>
          <Text className="font-sans text-xs font-normal text-muted-fg select-none">
            Still review learned words from unchecked lists
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

function CountPill({ count }: { count: number }) {
  return (
    <View className="min-w-5 shrink-0 items-center justify-center rounded-full bg-fg/10 px-1.5 py-0.5">
      <Text className="font-sans text-[11px]/tight font-medium text-muted-fg tabular-nums select-none">
        {count >= 999 ? `999+` : `${count}`}
      </Text>
    </View>
  );
}

function QueueCountStat({
  label,
  count,
  icon,
  activeTintClassName,
}: {
  label: string;
  count: number | null;
  icon: IconName;
  activeTintClassName: string;
}) {
  const displayCount = count == null ? `–` : count >= 999 ? `999+` : `${count}`;
  const isZeroOrLoading = count == null || count === 0;

  return (
    <View
      className={cn(
        `flex-1 items-center gap-0.5`,
        isZeroOrLoading && `opacity-50`,
      )}
    >
      <View className="flex-row items-center gap-1">
        <Icon
          icon={icon}
          size={16}
          tintColorClassName={
            isZeroOrLoading ? `accent-muted-fg` : activeTintClassName
          }
        />
        <Text
          className={cn(
            `font-sans text-sm font-bold tabular-nums`,
            isZeroOrLoading ? `text-muted-fg` : `text-fg-loud`,
          )}
        >
          {displayCount}
        </Text>
      </View>
      <Text className="font-sans text-xs text-muted-fg">{label}</Text>
    </View>
  );
}

function SoundEffectsMenuItem() {
  const { isLoading, isEnabled, setEnabled } = useUserSettingToggle(
    soundEffectsUserToggleSetting,
  );

  return (
    <DropdownMenu.CheckboxItem
      checked={isEnabled}
      disabled={isLoading}
      closeOnPress={false}
      onCheckedChange={setEnabled}
      leadingIcon="speaker-2"
    >
      <View className="min-w-0 flex-1 flex-row items-center justify-between gap-2">
        <Text>Sound effects</Text>
        <Text className="font-sans text-xs font-normal text-muted-fg">
          {isEnabled ? `On` : `Off`}
        </Text>
      </View>
    </DropdownMenu.CheckboxItem>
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
    <DropdownMenu.CheckboxItem
      checked={isEnabled}
      disabled={isLoading}
      closeOnPress={false}
      onCheckedChange={setEnabled}
    >
      <Text>{label}</Text>
    </DropdownMenu.CheckboxItem>
  );
}
