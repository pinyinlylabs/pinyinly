import { CheckboxIndicator } from "@/client/ui/Checkbox";
import { Icon } from "@/client/ui/Icon";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import type { CustomStudyListId } from "@/data/model";
import type { CustomStudyList, StudyListTreeNode } from "@/data/studyLists";
import {
  getNextSubtreeToggleEnabled,
  getSubtreeToggleState,
  hasNestedStudyLists,
} from "@/data/studyLists";
import { useState } from "react";
import { Pressable } from "react-native";
import { cn, tv } from "tailwind-variants";

export type StudyListCheckboxTreeVariant = `menu` | `settings`;

export function StudyListCheckboxTree({
  bookmarksEnabled,
  bookmarksWordCount,
  lists,
  tree,
  enabledByListId,
  disabled = false,
  variant = `menu`,
  onToggleBookmarks,
  onToggleSubtree,
}: {
  bookmarksEnabled: boolean;
  bookmarksWordCount?: number;
  lists: readonly CustomStudyList[];
  tree: readonly StudyListTreeNode[];
  enabledByListId: ReadonlyMap<CustomStudyListId, boolean>;
  disabled?: boolean;
  variant?: StudyListCheckboxTreeVariant;
  onToggleBookmarks: (nextEnabled: boolean) => void;
  onToggleSubtree: (listId: CustomStudyListId, nextEnabled: boolean) => void;
}) {
  const [expandedIds, setExpandedIds] = useState(
    () => new Set<CustomStudyListId>(),
  );
  const hasNested = hasNestedStudyLists(lists);
  const checkboxSize = variant === `settings` ? `md` : `sm`;
  const chevronIconSize = variant === `settings` ? 16 : 12;
  const slotWidthClass = slotWidthClasses({ variant });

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

  const renderTreeNodes = (
    nodes: readonly StudyListTreeNode[],
    ancestorHasMoreSiblings: readonly boolean[] = [],
  ) =>
    nodes.map((node, index) => {
      const { state } = getSubtreeToggleState(
        node.list.listId,
        lists,
        enabledByListId,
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
                    className={cn(
                      `shrink-0 items-center self-stretch`,
                      slotWidthClass,
                    )}
                  >
                    {hasMore ? (
                      <View className="w-px flex-1 bg-border" />
                    ) : null}
                  </View>
                ))}
                <View
                  className={cn(
                    `relative shrink-0 self-stretch`,
                    slotWidthClass,
                  )}
                >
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
                disabled={disabled}
                onPress={(event) => {
                  event.stopPropagation();
                  toggleExpanded(node.list.listId);
                }}
                className={chevronButtonClasses({ variant })}
              >
                <Icon
                  icon={isExpanded ? `chevron-down` : `chevron-right`}
                  size={chevronIconSize}
                  tintColorClassName="accent-muted-fg"
                />
              </Pressable>
            ) : node.depth > 0 ? (
              <View
                className={cn(`relative shrink-0 self-stretch`, slotWidthClass)}
              >
                <View className="absolute top-0 right-0 bottom-1/2 left-0 border-b border-border" />
              </View>
            ) : hasNested ? (
              <View className={cn(`shrink-0`, slotWidthClass)} />
            ) : null}

            <Pressable
              role="checkbox"
              accessibilityRole="checkbox"
              aria-checked={state === `some` ? `mixed` : state === `all`}
              accessibilityState={{
                checked: state === `some` ? `mixed` : state === `all`,
                disabled,
              }}
              disabled={disabled}
              onPress={() => {
                onToggleSubtree(
                  node.list.listId,
                  getNextSubtreeToggleEnabled(state),
                );
              }}
              className={rowPressableClasses({ variant, disabled })}
            >
              <CheckboxIndicator
                checked={state === `all`}
                indeterminate={state === `some`}
                disabled={disabled}
                size={checkboxSize}
              />
              <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
                <Text
                  className={rowTitleClasses({ variant })}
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

  return (
    <View>
      <View className="flex-row items-center">
        {hasNested ? <View className={cn(`shrink-0`, slotWidthClass)} /> : null}
        <Pressable
          role="checkbox"
          accessibilityRole="checkbox"
          aria-checked={bookmarksEnabled}
          accessibilityState={{
            checked: bookmarksEnabled,
            disabled,
          }}
          disabled={disabled}
          onPress={() => {
            onToggleBookmarks(!bookmarksEnabled);
          }}
          className={rowPressableClasses({ variant, disabled })}
        >
          <CheckboxIndicator
            checked={bookmarksEnabled}
            disabled={disabled}
            size={checkboxSize}
          />
          <View className="min-w-0 flex-1 flex-row items-center gap-1.5">
            <Text className={rowTitleClasses({ variant })} numberOfLines={1}>
              Bookmarks
            </Text>
            {bookmarksWordCount == null ? null : (
              <CountPill count={bookmarksWordCount} />
            )}
          </View>
        </Pressable>
      </View>

      {renderTreeNodes(tree)}
    </View>
  );
}

export function StudyListOtherDueReviewsCheckbox({
  checked,
  count,
  disabled = false,
  variant = `menu`,
  onToggle,
}: {
  checked: boolean;
  count?: number;
  disabled?: boolean;
  variant?: StudyListCheckboxTreeVariant;
  onToggle: (nextEnabled: boolean) => void;
}) {
  const checkboxSize = variant === `settings` ? `md` : `sm`;

  return (
    <Pressable
      role="checkbox"
      accessibilityRole="checkbox"
      aria-checked={checked}
      accessibilityState={{
        checked,
        disabled,
      }}
      disabled={disabled}
      onPress={() => {
        onToggle(!checked);
      }}
      className={otherDuePressableClasses({ variant, disabled })}
    >
      <View className={otherDueCheckboxWrapClasses({ variant })}>
        <CheckboxIndicator
          checked={checked}
          disabled={disabled}
          size={checkboxSize}
        />
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <View className="flex-row items-start gap-1.5">
          <Text className={rowTitleClasses({ variant })}>
            Due reviews from other lists
          </Text>
          {count == null ? null : (
            <View className={otherDuePillWrapClasses({ variant })}>
              <CountPill count={count} />
            </View>
          )}
        </View>
        <Text className={otherDueSubtitleClasses({ variant })}>
          Still review learned words from unchecked lists
        </Text>
      </View>
    </Pressable>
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

const slotWidthClasses = tv({
  variants: {
    variant: {
      menu: `w-5`,
      settings: `w-6`,
    },
  },
});

const chevronButtonClasses = tv({
  base: `
    shrink-0 items-center justify-center rounded

    active:bg-fg/10

    web:hover:bg-fg/10
  `,
  variants: {
    variant: {
      menu: `size-5`,
      settings: `size-6`,
    },
  },
});

const rowPressableClasses = tv({
  base: `
    min-w-0 flex-1 flex-row items-center

    active:bg-fg/10

    web:cursor-default web:outline-none

    web:hover:bg-fg/10

    web:focus-visible:bg-fg/10
  `,
  variants: {
    variant: {
      menu: `
        gap-2 rounded p-2

        sm:py-1.5
      `,
      settings: `gap-3 rounded-lg px-2 py-2.5`,
    },
    disabled: {
      true: `opacity-50`,
    },
  },
});

const otherDuePressableClasses = tv({
  base: `
    flex-row items-start

    active:bg-fg/10

    web:cursor-default web:outline-none

    web:hover:bg-fg/10

    web:focus-visible:bg-fg/10
  `,
  variants: {
    variant: {
      menu: `
        gap-2 rounded p-2

        sm:py-1.5
      `,
      settings: `gap-3 rounded-lg px-2 py-2.5`,
    },
    disabled: {
      true: `opacity-50`,
    },
  },
});

const rowTitleClasses = tv({
  base: `shrink select-none`,
  variants: {
    variant: {
      menu: `font-sans text-sm font-semibold text-fg`,
      settings: `pyly-body-heading text-fg-loud`,
    },
  },
});

const otherDueCheckboxWrapClasses = tv({
  variants: {
    variant: {
      menu: `pt-0.5`,
      settings: `pt-1`,
    },
  },
});

const otherDuePillWrapClasses = tv({
  variants: {
    variant: {
      menu: `mt-0.5`,
      settings: `mt-1`,
    },
  },
});

const otherDueSubtitleClasses = tv({
  base: `select-none`,
  variants: {
    variant: {
      menu: `font-sans text-xs font-normal text-muted-fg`,
      settings: `pyly-body-caption text-muted-fg`,
    },
  },
});
