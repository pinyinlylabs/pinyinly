import { Children, Fragment } from "react";
import type { ReactNode } from "react";
import type { ViewProps } from "react-native";
import { Text } from "@/client/ui/Text";
import { TitledBox } from "@/client/ui/TitledBox";
import { View } from "@/client/ui/View";
import { cn } from "tailwind-variants";

export function SettingsSection({
  title,
  children,
  bottomCaption,
  className,
}: {
  title: string;
  children: ReactNode;
  bottomCaption?: string;
  className?: ViewProps[`className`];
}) {
  const items = Children.toArray(children);

  return (
    <TitledBox
      title={title}
      bottomCaption={bottomCaption}
      className={className}
    >
      {items.map((item, index) => (
        <Fragment key={index}>
          {index === 0 ? null : (
            <View testID="settings-section-divider" className="h-px bg-fg/10" />
          )}
          {item}
        </Fragment>
      ))}
    </TitledBox>
  );
}

export function SettingsRow({
  title,
  description,
  control,
  className,
}: {
  title: string;
  description?: string;
  control: ReactNode;
  className?: ViewProps[`className`];
}) {
  return (
    <View className={cn(`flex-row items-center gap-4 px-4 py-3.5`, className)}>
      <View className="min-w-0 flex-1">
        <Text className="pyly-body-heading text-fg-loud">{title}</Text>
        {description == null ? null : (
          <Text className="pyly-body-caption text-muted-fg">{description}</Text>
        )}
      </View>
      <View className="shrink-0 items-end">{control}</View>
    </View>
  );
}
