import { use } from "react";
import { useRouter } from "expo-router";
import { useBookmarkToggle } from "@/client/ui/hooks/useBookmarkToggle";
import type { HanziText, HanziWord } from "@/data/model";
import { DropdownMenu2 } from "./DropdownMenu2";
import { RectButton } from "./RectButton";
import { Text } from "./Text";
import { LibraryHanziModalContext } from "./LibraryHanziModalContext";
import type { LibraryPageEditModeContextValue } from "./LibraryPageEditModeContext";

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
  const { isBookmarked, isLoading, add, remove } = useBookmarkToggle(hanziWord);

  return (
    <LibraryHanziMeaningBookmarkButtonDisplay
      isBookmarked={isBookmarked}
      isLoading={isLoading}
      onAdd={add}
      onRemove={remove}
    />
  );
}

export function LibraryHanziMeaningBookmarkButtonDisplay({
  isBookmarked,
  isLoading,
  onAdd,
  onRemove,
}: {
  isBookmarked: boolean;
  isLoading: boolean;
  onAdd: () => void;
  onRemove: () => void;
}) {
  if (!isBookmarked) {
    return (
      <RectButton
        variant="bareDim"
        iconStart="bookmark"
        iconSize={20}
        accessibilityLabel="Bookmark"
        className="size-9 p-0"
        disabled={isLoading}
        onPress={(event) => {
          event.stopPropagation();
          onAdd();
        }}
      />
    );
  }

  return (
    <DropdownMenu2>
      <DropdownMenu2.Trigger asChild disabled={isLoading}>
        <RectButton
          variant="bare"
          color="blue"
          iconStart="bookmark-filled"
          iconSize={20}
          accessibilityLabel="Bookmarked"
          className="size-9 p-0"
          disabled={isLoading}
          onPress={(event) => {
            event.stopPropagation();
          }}
        />
      </DropdownMenu2.Trigger>
      <DropdownMenu2.Content
        align="end"
        sideOffset={4}
        onPress={(event) => {
          event.stopPropagation();
        }}
      >
        <DropdownMenu2.Item disabled={isLoading} onPress={onRemove}>
          <Text>Remove bookmark</Text>
        </DropdownMenu2.Item>
      </DropdownMenu2.Content>
    </DropdownMenu2>
  );
}
