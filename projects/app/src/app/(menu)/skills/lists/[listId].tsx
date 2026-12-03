import { DropdownMenu2 } from "@/client/ui/DropdownMenu2";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { Icon } from "@/client/ui/Icon";
import { LibraryHanziMeaningBookmarkButton } from "@/client/ui/LibraryHanziBookmarkMenu";
import { PageSheetModal } from "@/client/ui/PageSheetModal";
import { RectButton } from "@/client/ui/RectButton";
import { SectionTitle } from "@/client/ui/SectionTitle";
import { SkillWordRows } from "@/client/ui/SkillWordRows";
import { StudyListFormModal } from "@/client/ui/StudyListFormModal";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { useStudyLists } from "@/client/ui/hooks/useStudyLists";
import { customStudyListIdSchema } from "@/data/model";
import type { CustomStudyListId } from "@/data/model";
import {
  findStudyListNode,
  getSubtreeListIds,
  groupBookmarkedWordsByAddedDate,
} from "@/data/studyLists";
import { format } from "date-fns/format";
import { isToday } from "date-fns/isToday";
import { isYesterday } from "date-fns/isYesterday";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { Fragment, useState } from "react";
import { Pressable } from "react-native";

function formatStudyListSummary(
  sublistCount: number,
  wordCount: number,
): string {
  const wordsLabel = wordCount === 1 ? `1 word` : `${wordCount} words`;
  if (sublistCount === 0) {
    return wordsLabel;
  }
  const sublistsLabel =
    sublistCount === 1 ? `1 sublist` : `${sublistCount} sublists`;
  return `${sublistsLabel} · ${wordsLabel}`;
}

export default function CustomStudyListPage() {
  const { listId: rawListId } = useLocalSearchParams<{ listId?: string }>();
  const router = useRouter();
  const { lists, words, tree, isLoading, deleteList } = useStudyLists();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCreateSublistModalOpen, setIsCreateSublistModalOpen] =
    useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const parsedListId =
    rawListId == null ? null : customStudyListIdSchema.safeParse(rawListId);
  const listId: CustomStudyListId | null = parsedListId?.success
    ? parsedListId.data
    : null;
  const node = listId == null ? null : findStudyListNode(tree, listId);

  if (listId != null && isLoading && node == null) {
    return (
      <>
        <HeaderProvider.Breadcrumbs>
          <HeaderProvider.Breadcrumbs.Item href="/skills">
            Skills
          </HeaderProvider.Breadcrumbs.Item>
        </HeaderProvider.Breadcrumbs>
        <Text className="pyly-body-caption text-muted-fg">Loading...</Text>
      </>
    );
  }

  if (node == null) {
    return (
      <>
        <HeaderProvider.Breadcrumbs>
          <HeaderProvider.Breadcrumbs.Item href="/skills">
            Skills
          </HeaderProvider.Breadcrumbs.Item>
        </HeaderProvider.Breadcrumbs>
        <View className="items-center gap-4 rounded-lg bg-fg/5 p-6">
          <Text className="pyly-body-title text-fg-loud">
            Study list not found
          </Text>
          <RectButton href="/skills" iconStart="chevron-left">
            Back to Skills
          </RectButton>
        </View>
      </>
    );
  }

  const directWords = words.filter((word) => word.listId === node.list.listId);
  const wordGroups = groupBookmarkedWordsByAddedDate(directWords);

  const subtreeIds = new Set(getSubtreeListIds(node.list.listId, lists));
  const descendantSublistCount = Math.max(0, subtreeIds.size - 1);
  const affectedMembershipCount = words.filter((word) =>
    subtreeIds.has(word.listId),
  ).length;

  const handleConfirmDelete = async (dismiss: () => void) => {
    setIsDeleting(true);
    try {
      const parentId = node.list.parentId;
      await deleteList(node.list.listId);
      dismiss();
      router.replace(
        parentId == null
          ? `/skills`
          : `/skills/lists/${encodeURIComponent(parentId)}`,
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/skills">
          Skills
        </HeaderProvider.Breadcrumbs.Item>
        {node.ancestors.map((ancestor) => (
          <Fragment key={ancestor.listId}>
            <HeaderProvider.Breadcrumbs.Item
              href={`/skills/lists/${encodeURIComponent(ancestor.listId)}`}
            >
              {ancestor.name}
            </HeaderProvider.Breadcrumbs.Item>
          </Fragment>
        ))}
        <HeaderProvider.Breadcrumbs.Item
          href={`/skills/lists/${encodeURIComponent(node.list.listId)}`}
        >
          {node.list.name}
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>

      <HeaderProvider.ActionsPortal>
        <DropdownMenu2>
          <DropdownMenu2.Trigger asChild>
            <RectButton
              variant="bare"
              iconStart="more-horizontal"
              accessibilityLabel="Study list options"
            />
          </DropdownMenu2.Trigger>
          <DropdownMenu2.Content align="end" sideOffset={4}>
            <DropdownMenu2.Item
              onPress={() => {
                setIsEditModalOpen(true);
              }}
            >
              <Icon icon="pencil" size={16} />
              <Text>Edit list</Text>
            </DropdownMenu2.Item>
            <DropdownMenu2.Item
              onPress={() => {
                setIsCreateSublistModalOpen(true);
              }}
            >
              <Icon icon="plus" size={16} />
              <Text>New sublist</Text>
            </DropdownMenu2.Item>
            <DropdownMenu2.Separator />
            <DropdownMenu2.Item
              variant="destructive"
              onPress={() => {
                setIsDeleteModalOpen(true);
              }}
            >
              <Icon
                icon="trash"
                size={16}
                tintColorClassName="accent-destructive-fg"
              />
              <Text>Delete list</Text>
            </DropdownMenu2.Item>
          </DropdownMenu2.Content>
        </DropdownMenu2>
      </HeaderProvider.ActionsPortal>

      <HeaderProvider.ScrollTrigger title={node.list.name} />

      <View className="gap-6">
        <View className="gap-1">
          <Text className="pyly-body-title text-fg-loud">{node.list.name}</Text>
          <Text className="pyly-body-caption text-muted-fg">
            {formatStudyListSummary(
              node.children.length,
              node.recursiveWordCount,
            )}
          </Text>
        </View>

        {node.children.length > 0 ? (
          <View className="gap-2">
            <View className="flex-row items-center justify-between gap-2">
              <SectionTitle>Sublists</SectionTitle>
              <RectButton
                variant="bare"
                iconStart="plus"
                iconSize={16}
                onPress={() => {
                  setIsCreateSublistModalOpen(true);
                }}
              >
                New sublist
              </RectButton>
            </View>
            {node.children.map((child) => (
              <Link
                href={`/skills/lists/${encodeURIComponent(child.list.listId)}`}
                asChild
                key={child.list.listId}
              >
                <Pressable
                  className={`
                    flex-row items-center justify-between rounded-lg border border-fg/10 bg-bg-high
                    px-4 py-3

                    hover:bg-fg/5
                  `}
                >
                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text
                      className="pyly-body-title text-fg-loud"
                      numberOfLines={1}
                    >
                      {child.list.name}
                    </Text>
                    <Text className="pyly-body-caption text-muted-fg">
                      {formatStudyListSummary(
                        child.children.length,
                        child.recursiveWordCount,
                      )}
                    </Text>
                  </View>
                  <Icon icon="chevron-right" size={16} />
                </Pressable>
              </Link>
            ))}
          </View>
        ) : null}

        <View className="gap-3">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="pyly-body-heading">
              Words ({directWords.length})
            </Text>
            {node.children.length === 0 ? (
              <RectButton
                variant="bare"
                iconStart="plus"
                iconSize={16}
                onPress={() => {
                  setIsCreateSublistModalOpen(true);
                }}
              >
                New sublist
              </RectButton>
            ) : null}
          </View>

          {directWords.length === 0 ? (
            node.recursiveWordCount > 0 ? (
              <View className="rounded-lg bg-fg/5 p-6">
                <Text className="pyly-body text-center text-muted-fg">
                  All {node.recursiveWordCount} words are organized in sublists
                  above.
                </Text>
              </View>
            ) : (
              <View className="items-center gap-3 rounded-lg bg-fg/5 p-6">
                <Text className="pyly-body text-center text-muted-fg">
                  No words in this list yet. Bookmark words from the Library or
                  Search to add them here.
                </Text>
              </View>
            )
          ) : (
            <View className="gap-10 pt-3">
              {wordGroups.map((group) => (
                <View key={group.date.getTime()} className="gap-3">
                  <Text className="pyly-body-caption font-semibold text-muted-fg">
                    {isToday(group.date)
                      ? `Today`
                      : isYesterday(group.date)
                        ? `Yesterday`
                        : format(group.date, `MMM d, yyyy`)}
                  </Text>
                  <SkillWordRows
                    hanziWords={group.hanziWords}
                    sortByProgress={false}
                    renderTrailingAction={(hanziWord) => (
                      <LibraryHanziMeaningBookmarkButton
                        hanziWord={hanziWord}
                      />
                    )}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
      </View>

      {isEditModalOpen ? (
        <StudyListFormModal
          mode={{ kind: `edit`, list: node.list }}
          onDismiss={() => {
            setIsEditModalOpen(false);
          }}
        />
      ) : null}

      {isCreateSublistModalOpen ? (
        <StudyListFormModal
          mode={{ kind: `create`, initialParentId: node.list.listId }}
          onDismiss={() => {
            setIsCreateSublistModalOpen(false);
          }}
        />
      ) : null}

      {isDeleteModalOpen ? (
        <PageSheetModal
          onDismiss={() => {
            if (!isDeleting) {
              setIsDeleteModalOpen(false);
            }
          }}
          disableBackgroundDismiss={isDeleting}
          suspenseFallback={null}
        >
          {({ dismiss }) => (
            <View
              className="
                gap-4 p-5

                sm:p-6
              "
            >
              <Text className="pyly-body-title">
                Delete &ldquo;{node.list.name}&rdquo;?
              </Text>
              <Text className="text-muted-fg">
                {descendantSublistCount > 0
                  ? `This will delete this list, ${descendantSublistCount} ${descendantSublistCount === 1 ? `sublist` : `sublists`}, and ${affectedMembershipCount} saved ${affectedMembershipCount === 1 ? `entry` : `entries`} from ${descendantSublistCount === 1 ? `these lists` : `this list tree`}. Your review history and words in other lists will not be affected.`
                  : affectedMembershipCount > 0
                    ? `This will remove ${affectedMembershipCount} saved ${affectedMembershipCount === 1 ? `entry` : `entries`} from this list. Your review history and words in other lists will not be affected.`
                    : `This empty list will be deleted.`}
              </Text>
              <View className="flex-row justify-end gap-2">
                <RectButton disabled={isDeleting} onPress={dismiss}>
                  Cancel
                </RectButton>
                <RectButton
                  color="danger"
                  variant="filled"
                  disabled={isDeleting}
                  onPress={() => {
                    void handleConfirmDelete(dismiss);
                  }}
                >
                  Delete list
                </RectButton>
              </View>
            </View>
          )}
        </PageSheetModal>
      ) : null}
    </>
  );
}
