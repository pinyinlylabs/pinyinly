import { use } from "react";
import { useRouter } from "expo-router";
import { useBookmarkToggle } from "@/client/ui/hooks/useBookmarkToggle";
import type { UseBookmarkToggleResult } from "@/client/ui/hooks/useBookmarkToggle";
import type { HanziText, HanziWord } from "@/data/model";
import { DropdownMenu2 } from "./DropdownMenu2";
import { RectButton } from "./RectButton";
import { Text } from "./Text";
import { WikiHanziModalContext } from "./WikiHanziModalContext";
import type { WikiPageEditModeContextValue } from "./WikiPageEditModeContext";

export function WikiHanziBookmarkMenu({
  hanzi,
  onModalDismiss,
  wikiPageEditMode,
}: {
  hanzi: HanziText;
  onModalDismiss?: () => void;
  wikiPageEditMode?: WikiPageEditModeContextValue | null;
}) {
  const modalContext = use(WikiHanziModalContext);
  const router = useRouter();

  if (modalContext != null && onModalDismiss == null) {
    throw new Error(`WikiHanziBookmarkMenu in a modal requires onModalDismiss`);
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
        {wikiPageEditMode?.isEditPageEnabled === true ? (
          <DropdownMenu2.CheckboxItem
            checked={wikiPageEditMode.isEditMode}
            onCheckedChange={wikiPageEditMode.setIsEditMode}
          >
            <Text>Edit page</Text>
          </DropdownMenu2.CheckboxItem>
        ) : null}
        {modalContext == null ? null : (
          <DropdownMenu2.Item
            onPress={() => {
              onModalDismiss?.();
              router.push(`/wiki/${encodeURIComponent(hanzi)}`);
            }}
          >
            <Text>Open page</Text>
          </DropdownMenu2.Item>
        )}
      </DropdownMenu2.Content>
    </DropdownMenu2>
  );
}

function BookmarkMenuItem({ hanziWord }: { hanziWord: HanziWord }) {
  return <BookmarkMenuItemDisplay {...useBookmarkToggle(hanziWord)} />;
}

export function WikiHanziMeaningMenu({ hanziWord }: { hanziWord: HanziWord }) {
  return (
    <DropdownMenu2>
      <DropdownMenu2.Trigger asChild>
        <RectButton
          variant="bare"
          iconStart="more-horizontal"
          iconSize={16}
          accessibilityLabel="More options"
          className="size-[28px] p-0 text-muted-fg"
          onPress={(event) => {
            event.stopPropagation();
          }}
        />
      </DropdownMenu2.Trigger>
      <DropdownMenu2.Content align="end" sideOffset={4}>
        <BookmarkMenuItem hanziWord={hanziWord} />
      </DropdownMenu2.Content>
    </DropdownMenu2>
  );
}

export function BookmarkMenuItemDisplay({
  isBookmarked,
  isLoading,
  toggle,
}: Pick<UseBookmarkToggleResult, `isBookmarked` | `isLoading` | `toggle`>) {
  return (
    <DropdownMenu2.CheckboxItem
      checked={isBookmarked}
      disabled={isLoading}
      onCheckedChange={toggle}
    >
      <Text>Bookmark</Text>
    </DropdownMenu2.CheckboxItem>
  );
}
