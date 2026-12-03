import type { ReactNode } from "react";
import type { ViewProps } from "react-native";
import { SectionTitle } from "@/client/ui/SectionTitle";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { cn } from "tailwind-variants";

export function TitledBox({
  title,
  children,
  headerAction,
  bottomCaption,
  className,
  boxClassName,
  onLayout,
}: {
  title: string;
  children: ReactNode;
  headerAction?: ReactNode;
  bottomCaption?: string;
  className?: ViewProps[`className`];
  boxClassName?: ViewProps[`className`];
  onLayout?: ViewProps[`onLayout`];
}) {
  return (
    <View className={cn(`gap-2`, className)} onLayout={onLayout}>
      <View className="flex-row items-center">
        <SectionTitle className="flex-1">{title}</SectionTitle>
        {headerAction}
      </View>

      <View
        className={cn(
          `relative overflow-hidden rounded-lg bg-bg-high outline -outline-offset-1`,
          boxClassName ?? `outline-fg/10`,
        )}
      >
        {children}
      </View>

      {bottomCaption == null ? null : (
        <Text className="pyly-body-caption text-muted-fg">{bottomCaption}</Text>
      )}
    </View>
  );
}
