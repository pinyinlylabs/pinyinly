import { useEffect, useRef, useState } from "react";
import type { TextInputInstance } from "react-native";
import { Icon } from "./Icon";
import { PageSheetModal } from "./PageSheetModal";
import { QuickSearchResults } from "./QuickSearchResults";
import { RectButton } from "./RectButton";
import { TextInputSingle } from "./TextInputSingle";
import { View } from "./View";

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
      <View className="relative size-8">
        <Icon
          icon="search"
          size={24}
          className="pointer-events-none absolute inset-0 m-auto"
        />
        <TextInputSingle
          ref={triggerInputRef}
          accessibilityLabel="Open search"
          placeholder={undefined}
          value={query}
          onChangeText={setQuery}
          onFocus={handleTriggerFocus}
          autoCorrect={false}
          caretHidden
          className="size-8 cursor-pointer px-0 text-transparent outline-none"
          variant="bare"
        />
      </View>

      {isOpen ? (
        <PageSheetModal onDismiss={closeSearch} suspenseFallback={null}>
          {({ dismiss }) => (
            <View className="size-full bg-bg px-4 pt-4">
              <View className="flex-row items-center gap-2 pb-2">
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
                    onChangeText={setQuery}
                    autoCorrect={false}
                    className="pl-10"
                  />
                </View>
                <RectButton
                  variant="bare"
                  iconStart="close"
                  iconSize={32}
                  accessibilityLabel="Close search"
                  onPress={dismiss}
                  className="size-8 p-0"
                />
              </View>
              <View className="flex-1">
                <QuickSearchResults
                  query={query}
                  onChangeQuery={setQuery}
                  onSelect={() => {
                    dismiss();
                    onSelect?.();
                  }}
                />
              </View>
            </View>
          )}
        </PageSheetModal>
      ) : null}
    </>
  );
}
