import { lazy, Suspense, use, useState } from "react";
import { ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useWordStudyLists } from "@/client/ui/hooks/useWordStudyLists";
import type { CustomStudyListId, HanziText, HanziWord } from "@/data/model";
import type { StudyListTreeNode } from "@/data/studyLists";
import { DropdownMenu } from "./DropdownMenu";
import { Icon } from "./Icon";
import { RectButton } from "./RectButton";
import { Text } from "./Text";
import { LibraryHanziModalContext } from "./LibraryHanziModalContext";
import type { LibraryPageEditModeContextValue } from "./LibraryPageEditModeContext";

const LazyStudyListFormModal = lazy(async () => {
  const mod = await import(`./StudyListFormModal`);
  return { default: mod.StudyListFormModal };
});

export function LibraryHanziBookmarkMenu({
  hanzi,
  onModalDismiss,
  libraryPageEditMode,
}: {
  hanzi: HanziText;
  onModalDismiss?: () => void;
  libraryPageEditMode?: LibraryPageEditModeContextValue | null;
}) {
  const modalContext = use(LibraryHanziModalContext);
  const router = useRouter();

  if (modalContext != null && onModalDismiss == null) {
    throw new Error(
      `LibraryHanziBookmarkMenu in a modal requires onModalDismiss`,
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <RectButton
          variant="bare"
          iconStart="more-horizontal"
          accessibilityLabel="More options"
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end" sideOffset={4}>
        {libraryPageEditMode?.isEditPageEnabled === true ? (
          <DropdownMenu.CheckboxItem
            checked={libraryPageEditMode.isEditMode}
            onCheckedChange={libraryPageEditMode.setIsEditMode}
          >
            <Text>Edit page</Text>
          </DropdownMenu.CheckboxItem>
        ) : null}
        {modalContext == null ? null : (
          <DropdownMenu.Item
            onPress={() => {
              onModalDismiss?.();
              router.push(`/library/${encodeURIComponent(hanzi)}`);
            }}
          >
            <Text>Open page</Text>
          </DropdownMenu.Item>
        )}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

export function LibraryHanziMeaningBookmarkButton({
  hanziWord,
  menuAlign = `end`,
}: {
  hanziWord: HanziWord;
  menuAlign?: `start` | `end`;
}) {
  const {
    isInGlobalBookmarks,
    memberListIds,
    listCount,
    isBookmarked,
    hasCustomLists,
    flatTree,
    isLoading,
    toggleGlobalBookmark,
    toggleCustomList,
  } = useWordStudyLists(hanziWord);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  return (
    <>
      <LibraryHanziMeaningBookmarkButtonDisplay
        isBookmarked={isBookmarked}
        isInGlobalBookmarks={isInGlobalBookmarks}
        memberListIds={memberListIds}
        listCount={listCount}
        hasCustomLists={hasCustomLists}
        flatTree={flatTree}
        menuAlign={menuAlign}
        isLoading={isLoading}
        onToggleGlobalBookmark={toggleGlobalBookmark}
        onToggleCustomList={toggleCustomList}
        onOpenCreateList={() => {
          setIsCreateModalOpen(true);
        }}
      />
      {isCreateModalOpen ? (
        <Suspense fallback={null}>
          <LazyStudyListFormModal
            mode={{
              kind: `create`,
              onCreated: (listId) => {
                toggleCustomList(listId);
              },
            }}
            onDismiss={() => {
              setIsCreateModalOpen(false);
            }}
          />
        </Suspense>
      ) : null}
    </>
  );
}

export function LibraryHanziMeaningBookmarkButtonDisplay({
  isBookmarked,
  isInGlobalBookmarks = false,
  memberListIds = emptyListIdSet,
  listCount = isBookmarked ? 1 : 0,
  hasCustomLists = false,
  flatTree = [],
  menuAlign = `end`,
  isLoading,
  onToggleGlobalBookmark,
  onToggleCustomList,
  onOpenCreateList,
}: {
  isBookmarked: boolean;
  isInGlobalBookmarks?: boolean;
  memberListIds?: ReadonlySet<CustomStudyListId>;
  listCount?: number;
  hasCustomLists?: boolean;
  flatTree?: readonly StudyListTreeNode[];
  menuAlign?: `start` | `end`;
  isLoading: boolean;
  onToggleGlobalBookmark: () => void;
  onToggleCustomList: (listId: CustomStudyListId) => void;
  onOpenCreateList: () => void;
}) {
  if (!hasCustomLists && !isBookmarked) {
    return (
      <RectButton
        variant="bareDim"
        iconStart="bookmark"
        iconSize={24}
        accessibilityLabel="Bookmark"
        className="size-9 p-0"
        disabled={isLoading}
        onPress={(event) => {
          event.stopPropagation();
          onToggleGlobalBookmark();
        }}
      />
    );
  }

  const triggerButton = isBookmarked ? (
    <RectButton
      variant="bare"
      color="blue"
      iconStart="bookmark-filled"
      iconSize={24}
      accessibilityLabel={
        listCount >= 2 ? `Bookmarked in ${listCount} lists` : `Bookmarked`
      }
      className={
        listCount >= 2
          ? `h-9 min-w-9 px-1.5 text-xs tabular-nums`
          : `size-9 p-0`
      }
      disabled={isLoading}
      onPress={(event) => {
        event.stopPropagation();
      }}
    >
      {listCount >= 2 ? listCount : undefined}
    </RectButton>
  ) : (
    <RectButton
      variant="bareDim"
      iconStart="bookmark"
      iconSize={24}
      accessibilityLabel="Add to study list"
      className="size-9 p-0"
      disabled={isLoading}
      onPress={(event) => {
        event.stopPropagation();
      }}
    />
  );

  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild disabled={isLoading}>
        {triggerButton}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        align={menuAlign}
        sideOffset={4}
        className="min-w-56"
        onPress={(event) => {
          event.stopPropagation();
        }}
      >
        {hasCustomLists ? (
          <>
            <DropdownMenu.Label className="px-2 py-1 text-xs font-semibold tracking-wide text-muted-fg uppercase">
              Study lists
            </DropdownMenu.Label>
            <ScrollView className="max-h-64">
              <StudyListBookmarkMenuItem
                name="Bookmarks"
                depth={0}
                isMember={isInGlobalBookmarks}
                disabled={isLoading}
                onPress={onToggleGlobalBookmark}
              />
              {flatTree.map((node) => (
                <StudyListBookmarkMenuItem
                  key={node.list.listId}
                  name={node.list.name}
                  depth={node.depth}
                  isMember={memberListIds.has(node.list.listId)}
                  disabled={isLoading}
                  onPress={() => {
                    onToggleCustomList(node.list.listId);
                  }}
                />
              ))}
            </ScrollView>
            <DropdownMenu.Separator />
            <DropdownMenu.Item disabled={isLoading} onPress={onOpenCreateList}>
              <Icon icon="plus" size={16} />
              <Text>New list...</Text>
            </DropdownMenu.Item>
          </>
        ) : (
          <>
            <DropdownMenu.Item disabled={isLoading} onPress={onOpenCreateList}>
              <Icon icon="plus" size={16} />
              <Text>Add to new list...</Text>
            </DropdownMenu.Item>
            <DropdownMenu.Separator />
            <DropdownMenu.Item
              disabled={isLoading}
              onPress={onToggleGlobalBookmark}
            >
              <Icon icon="minus" size={16} />
              <Text>Remove bookmark</Text>
            </DropdownMenu.Item>
          </>
        )}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

function StudyListBookmarkMenuItem({
  name,
  depth,
  isMember,
  disabled,
  onPress,
}: {
  name: string;
  depth: number;
  isMember: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <DropdownMenu.Item
      closeOnPress={false}
      disabled={disabled}
      onPress={onPress}
      accessibilityLabel={isMember ? `Remove from ${name}` : `Add to ${name}`}
      className={
        isMember ? `justify-between gap-3 bg-blue/10` : `justify-between gap-3`
      }
    >
      <Text
        className={isMember ? `min-w-0 flex-1 text-blue` : `min-w-0 flex-1`}
        style={depth > 0 ? { paddingLeft: depth * 14 } : undefined}
        numberOfLines={1}
      >
        {name}
      </Text>
      <Icon
        icon={isMember ? `minus` : `plus`}
        size={16}
        tintColorClassName={isMember ? `accent-blue` : `accent-muted-fg`}
        className="shrink-0"
      />
    </DropdownMenu.Item>
  );
}

const emptyListIdSet = new Set<CustomStudyListId>();
