import type { Href } from "expo-router";
import type { ReactNode } from "react";
import { Children } from "react";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { DropdownMenu } from "./DropdownMenu";
import { RectButton } from "./RectButton";

export interface BreadcrumbsItemProps {
  children?: ReactNode;
  href?: Href;
  menu?: ReactNode;
}

function BreadcrumbsItem({ children, href, menu }: BreadcrumbsItemProps) {
  const trigger = (
    <RectButton
      href={menu == null ? href : undefined}
      variant="bare"
      iconSize={16}
      iconEnd={menu == null ? undefined : `chevron-up-down`}
    >
      {children}
    </RectButton>
  );

  if (menu == null) {
    return trigger;
  }

  return (
    <DropdownMenu hideIfEmpty={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      {menu}
    </DropdownMenu>
  );
}

export interface BreadcrumbsProps {
  children?: ReactNode;
}

function Breadcrumbs({ children }: BreadcrumbsProps) {
  const items = Children.toArray(children);
  return (
    <View className="min-w-0 flex-row items-center gap-1">
      {items.flatMap((item, index) =>
        index === 0
          ? [item]
          : [
              <Text key={`sep-${index}`} className="text-muted-fg">
                /
              </Text>,
              item,
            ],
      )}
    </View>
  );
}

Breadcrumbs.Item = BreadcrumbsItem;

export { Breadcrumbs };
