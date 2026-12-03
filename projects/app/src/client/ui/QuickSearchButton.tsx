import { useState } from "react";
import type { ViewProps } from "react-native";
import { Pressable } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import {
  useShortcut,
  useShortcutDisplayLabel,
} from "@/client/ui/hooks/useShortcut";
import { cn } from "tailwind-variants";
import { Icon } from "./Icon";
import { QuickSearchModal } from "./QuickSearchModal";
import { surfaceClass } from "./surfaceStyles";

const searchShortcut = `Mod+K`;

export function QuickSearchButton({
  className,
}: {
  className?: ViewProps[`className`];
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const searchShortcutLabel = useShortcutDisplayLabel(searchShortcut);

  useShortcut(searchShortcut, () => {
    setIsModalOpen(true);
  });

  return (
    <>
      <Pressable
        onPress={() => {
          setIsModalOpen(true);
        }}
        collapsable={false}
        className={cn(
          surfaceClass({ interactive: true }),
          `w-full flex-row items-center justify-between gap-6 px-3 py-2`,
          className,
        )}
      >
        <View className="flex-row items-center gap-2">
          <Icon icon="search" size={16} tintColorClassName="accent-muted-fg" />
          <Text className="font-sans text-base font-medium text-muted-fg">
            Search…
          </Text>
        </View>

        <Text className="font-sans text-sm font-semibold text-muted-fg">
          {searchShortcutLabel}
        </Text>
      </Pressable>
      {isModalOpen ? (
        <QuickSearchModal
          onDismiss={() => {
            setIsModalOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
