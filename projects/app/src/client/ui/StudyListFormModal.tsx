import { PageSheetModal } from "@/client/ui/PageSheetModal";
import { RectButton } from "@/client/ui/RectButton";
import { Select } from "@/client/ui/Select";
import { Text } from "@/client/ui/Text";
import { TextInputSingle } from "@/client/ui/TextInputSingle";
import { View } from "@/client/ui/View";
import { useStudyLists } from "@/client/ui/hooks/useStudyLists";
import type { CustomStudyListId } from "@/data/model";
import type { CustomStudyList } from "@/data/studyLists";
import { getSubtreeListIds } from "@/data/studyLists";
import { useState } from "react";
import { ScrollView } from "react-native";

const ROOT_PARENT_VALUE = `__root__` as const;

export type StudyListFormModeKind = `create` | `edit`;

export interface StudyListFormCreateMode {
  kind: `create`;
  initialParentId?: CustomStudyListId | null;
  onCreated?: (listId: CustomStudyListId) => void;
}

export interface StudyListFormEditMode {
  kind: `edit`;
  list: CustomStudyList;
}

export type StudyListFormMode = StudyListFormCreateMode | StudyListFormEditMode;

export function StudyListFormModal({
  mode,
  onDismiss,
}: {
  mode: StudyListFormMode;
  onDismiss: () => void;
}) {
  return (
    <PageSheetModal onDismiss={onDismiss} suspenseFallback={null}>
      {({ dismiss }) => (
        <StudyListFormModalContent mode={mode} onDismiss={dismiss} />
      )}
    </PageSheetModal>
  );
}

function StudyListFormModalContent({
  mode,
  onDismiss,
}: {
  mode: StudyListFormMode;
  onDismiss: () => void;
}) {
  const { lists, flatTree, createList, updateList } = useStudyLists();
  const [name, setName] = useState(mode.kind === `edit` ? mode.list.name : ``);
  const [parentId, setParentId] = useState<CustomStudyListId | null>(
    mode.kind === `edit` ? mode.list.parentId : (mode.initialParentId ?? null),
  );

  const trimmedName = name.trim();
  const canSave = trimmedName.length > 0;

  const excludedParentIds =
    mode.kind === `edit`
      ? new Set(getSubtreeListIds(mode.list.listId, lists))
      : null;

  const parentCandidates = flatTree.filter(
    (node) =>
      excludedParentIds == null || !excludedParentIds.has(node.list.listId),
  );

  const parentOptions = [
    { value: ROOT_PARENT_VALUE, label: `None (top-level list)` },
    ...parentCandidates.map((node) => ({
      value: node.list.listId,
      label: node.path,
    })),
  ];

  const selectedParentValue =
    parentId != null &&
    parentCandidates.some((node) => node.list.listId === parentId)
      ? parentId
      : ROOT_PARENT_VALUE;

  const handleSubmit = () => {
    if (!canSave) {
      return;
    }

    const resolvedParentId =
      selectedParentValue === ROOT_PARENT_VALUE ? null : selectedParentValue;

    if (mode.kind === `create`) {
      const createdId = createList({
        name: trimmedName,
        parentId: resolvedParentId,
      });
      onDismiss();
      mode.onCreated?.(createdId);
      return;
    }

    updateList({
      listId: mode.list.listId,
      name: trimmedName,
      parentId: resolvedParentId,
    });
    onDismiss();
  };

  return (
    <View className="flex-1 bg-bg">
      <View className="flex-row items-center justify-between border-b border-fg/10 px-4 py-3">
        <RectButton variant="bare" onPress={onDismiss}>
          Cancel
        </RectButton>
        <Text className="font-sans text-[17px] font-semibold text-fg-loud">
          {mode.kind === `create` ? `New list` : `Edit list`}
        </Text>
        <RectButton variant="bare" onPress={handleSubmit} disabled={!canSave}>
          {mode.kind === `create` ? `Create` : `Save`}
        </RectButton>
      </View>

      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <View className="gap-4 p-4">
          <View className="gap-2">
            <Text className="font-sans text-[14px] font-medium">Name</Text>
            <TextInputSingle
              placeholder="e.g. Integrated Chinese Ch. 3"
              value={name}
              onChangeText={setName}
              onSubmitEditing={handleSubmit}
              returnKeyType="done"
              autoFocus
            />
          </View>

          {(mode.kind === `edit` || mode.initialParentId != null) &&
          parentCandidates.length > 0 ? (
            <View className="gap-2">
              <Text className="font-sans text-[14px] font-medium">
                Parent list
              </Text>
              <Select
                accessibilityLabel="Parent list"
                options={parentOptions}
                value={selectedParentValue}
                onValueChange={(value) => {
                  setParentId(value === ROOT_PARENT_VALUE ? null : value);
                }}
                placeholder="None (top-level list)"
              />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
