import type { RefObject } from "react";
import { useEffect, useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import { CloseButton } from "./CloseButton";
import { Icon } from "./Icon";
import { PageSheetModal } from "./PageSheetModal";
import { QuickSearchResults } from "./QuickSearchResults";
import { TextInputSingle } from "./TextInputSingle";
import { View } from "./View";

export function MobileSearchTrigger({
  query,
  onChangeQuery,
  onOpen,
  inputRef,
}: {
  query: string;
  onChangeQuery: (query: string) => void;
  onOpen: () => void;
  inputRef?: RefObject<TextInputInstance | null>;
}) {
  return (
    <View className="relative size-8">
      <Icon
        icon="search"
        size={24}
        className="pointer-events-none absolute inset-0 m-auto"
      />
      <TextInputSingle
        ref={inputRef}
        accessibilityLabel="Open search"
        placeholder={undefined}
        value={query}
        onChangeText={onChangeQuery}
        onFocus={onOpen}
        autoCorrect={false}
        caretHidden
        className="size-8 cursor-pointer px-0 text-transparent outline-none"
        variant="bare"
      />
    </View>
  );
}

export function MobileSearchModal({
  isOpen,
  query,
  onChangeQuery,
  onClose,
  onSelect,
}: {
  isOpen: boolean;
  query: string;
  onChangeQuery: (query: string) => void;
  onClose: () => void;
  onSelect?: () => void;
}) {
  if (!isOpen) {
    return null;
  }

  return (
    <PageSheetModal onDismiss={onClose} suspenseFallback={null}>
      {({ dismiss }) => (
        <View
          className="
            flex-1 bg-bg px-4 pt-4

            sm:min-h-100
          "
        >
          <View className="flex-row items-center gap-2 pb-2">
            <CloseButton accessibilityLabel="Close search" onPress={dismiss} />
            <View className="relative flex-1">
              <Icon
                icon="search"
                size={20}
                tintColorClassName="accent-muted-fg"
                className="pointer-events-none absolute top-1/2 left-3 z-10 -translate-y-1/2"
              />
              <TextInputSingle
                autoFocus
                accessibilityLabel="Search"
                placeholder="Search dictionary"
                value={query}
                onChangeText={onChangeQuery}
                autoCorrect={false}
                className="pl-10"
              />
            </View>
          </View>
          <View className="min-h-0 flex-1">
            <QuickSearchResults
              query={query}
              onChangeQuery={onChangeQuery}
              onSelect={() => {
                dismiss();
                onSelect?.();
              }}
            />
          </View>
        </View>
      )}
    </PageSheetModal>
  );
}

export function MobileSearchControl({
  onSelect,
}: {
  onSelect?: () => void;
} = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState(``);
  const triggerInputRef = useRef<TextInputInstance>(null);
  const suppressFocusOpenRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      suppressFocusOpenRef.current = false;
    }
  }, [isOpen]);

  function closeSearch() {
    suppressFocusOpenRef.current = true;
    setQuery(``);
    setIsOpen(false);
  }

  function handleTriggerFocus() {
    if (suppressFocusOpenRef.current) {
      suppressFocusOpenRef.current = false;
      triggerInputRef.current?.blur();
      return;
    }
    setIsOpen(true);
  }

  return (
    <>
      <MobileSearchTrigger
        inputRef={triggerInputRef}
        query={query}
        onChangeQuery={setQuery}
        onOpen={handleTriggerFocus}
      />

      <MobileSearchModal
        isOpen={isOpen}
        query={query}
        onChangeQuery={setQuery}
        onClose={closeSearch}
        onSelect={onSelect}
      />
    </>
  );
}
