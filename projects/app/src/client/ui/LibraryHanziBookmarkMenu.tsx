import { lazy, Suspense, use, useState } from "react";
import { ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { useWordStudyLists } from "@/client/ui/hooks/useWordStudyLists";
import type { QuickAddBookmarkTarget } from "@/client/ui/hooks/useWordStudyLists";
import type { CustomStudyListId, HanziText, HanziWord } from "@/data/model";
import type { StudyListTreeNode } from "@/data/studyLists";
import { DropdownMenu2 } from "./DropdownMenu2";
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
    <DropdownMenu2>
      <DropdownMenu2.Trigger asChild>
        <RectButton
          variant="bare"
          iconStart="more-horizontal"
          accessibilityLabel="More options"
        />
      </DropdownMenu2.Trigger>
      <DropdownMenu2.Content align="end" sideOffset={4}>
        {libraryPageEditMode?.isEditPageEnabled === true ? (
          <DropdownMenu2.CheckboxItem
            checked={libraryPageEditMode.isEditMode}
            onCheckedChange={libraryPageEditMode.setIsEditMode}
          >
            <Text>Edit page</Text>
          </DropdownMenu2.CheckboxItem>
        ) : null}
        {modalContext == null ? null : (
          <DropdownMenu2.Item
            onPress={() => {
              onModalDismiss?.();
              router.push(`/library/${encodeURIComponent(hanzi)}`);
            }}
          >
            <Text>Open page</Text>
          </DropdownMenu2.Item>
        )}
      </DropdownMenu2.Content>
    </DropdownMenu2>
  );
}

export function LibraryHanziMeaningBookmarkButton({
  hanziWord,
}: {
  hanziWord: HanziWord;
}) {
  const {
    isInGlobalBookmarks,
    memberListIds,
    listCount,
    isBookmarked,
    hasCustomLists,
    flatTree,
    quickAddTarget,
    isLoading,
    quickAdd,
    toggleGlobalBookmark,
    toggleCustomList,
    removeFromAllLists,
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
        quickAddTarget={quickAddTarget}
        isLoading={isLoading}
        onQuickAdd={quickAdd}
        onToggleGlobalBookmark={toggleGlobalBookmark}
        onToggleCustomList={toggleCustomList}
        onOpenCreateList={() => {
          setIsCreateModalOpen(true);
        }}
        onRemoveAll={removeFromAllLists}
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
  quickAddTarget = { kind: `bookmarks` },
  isLoading,
  onQuickAdd,
  onToggleGlobalBookmark,
  onToggleCustomList,
  onOpenCreateList,
  onRemoveAll,
}: {
  isBookmarked: boolean;
  isInGlobalBookmarks?: boolean;
  memberListIds?: ReadonlySet<CustomStudyListId>;
  listCount?: number;
  hasCustomLists?: boolean;
  flatTree?: readonly StudyListTreeNode[];
  quickAddTarget?: QuickAddBookmarkTarget;
  isLoading: boolean;
  onQuickAdd: () => void;
  onToggleGlobalBookmark: () => void;
  onToggleCustomList: (listId: CustomStudyListId) => void;
  onOpenCreateList: () => void;
  onRemoveAll: () => void;
}) {
  if (!isBookmarked) {
    const accessibilityLabel =
      quickAddTarget.kind === `custom`
        ? `Bookmark to ${quickAddTarget.list.name}`
        : `Bookmark`;

    return (
      <RectButton
        variant="bareDim"
        iconStart="bookmark"
        iconSize={20}
        accessibilityLabel={accessibilityLabel}
        className="size-9 p-0"
        disabled={isLoading}
        onPress={(event) => {
          event.stopPropagation();
          onQuickAdd();
        }}
      />
    );
  }

  const bookmarkedLabel =
    listCount >= 2 ? `Bookmarked in ${listCount} lists` : `Bookmarked`;

  return (
    <DropdownMenu2>
      <DropdownMenu2.Trigger asChild disabled={isLoading}>
        <RectButton
          variant="bare"
          color="blue"
          iconStart="bookmark-filled"
          iconSize={20}
          accessibilityLabel={bookmarkedLabel}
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
      </DropdownMenu2.Trigger>
      <DropdownMenu2.Content
        align="end"
        sideOffset={4}
        className="min-w-56"
        onPress={(event) => {
          event.stopPropagation();
        }}
      >
        {hasCustomLists ? (
          <>
            <DropdownMenu2.Label className="px-2 py-1 text-xs font-semibold tracking-wide text-muted-fg uppercase">
              Study lists
            </DropdownMenu2.Label>
            <ScrollView className="max-h-64">
              <DropdownMenu2.CheckboxItem
                checked={isInGlobalBookmarks}
                disabled={isLoading}
                closeOnPress={false}
                onCheckedChange={onToggleGlobalBookmark}
              >
                <Text>Bookmarks</Text>
              </DropdownMenu2.CheckboxItem>
              {flatTree.map((node) => (
                <DropdownMenu2.CheckboxItem
                  key={node.list.listId}
                  checked={memberListIds.has(node.list.listId)}
                  disabled={isLoading}
                  closeOnPress={false}
                  onCheckedChange={() => {
                    onToggleCustomList(node.list.listId);
                  }}
                >
                  <Text
                    style={
                      node.depth > 0
                        ? { paddingLeft: node.depth * 14 }
                        : undefined
                    }
                    numberOfLines={1}
                  >
                    {node.list.name}
                  </Text>
                </DropdownMenu2.CheckboxItem>
              ))}
            </ScrollView>
            <DropdownMenu2.Separator />
            <DropdownMenu2.Item disabled={isLoading} onPress={onOpenCreateList}>
              <Icon icon="plus" size={16} />
              <Text>New list...</Text>
            </DropdownMenu2.Item>
          </>
        ) : (
          <DropdownMenu2.Item disabled={isLoading} onPress={onOpenCreateList}>
            <Icon icon="plus" size={16} />
            <Text>Add to new list...</Text>
          </DropdownMenu2.Item>
        )}
        <DropdownMenu2.Separator />
        <DropdownMenu2.Item disabled={isLoading} onPress={onRemoveAll}>
          <Text>
            {listCount > 1 ? `Remove from all lists` : `Remove bookmark`}
          </Text>
        </DropdownMenu2.Item>
      </DropdownMenu2.Content>
    </DropdownMenu2>
  );
}

const emptyListIdSet = new Set<CustomStudyListId>();
