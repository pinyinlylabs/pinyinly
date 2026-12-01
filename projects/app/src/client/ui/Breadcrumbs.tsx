import type { Href } from "expo-router";
import type { ReactElement, ReactNode } from "react";
import { Children } from "react";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import type { FloatingMenuModalMenuProps } from "./FloatingMenuModal";
import { FloatingMenuModal } from "./FloatingMenuModal";
import { RectButton } from "./RectButton";

export interface BreadcrumbsItemProps {
  children?: ReactNode;
  href?: Href;
  menu?: ReactElement<FloatingMenuModalMenuProps>;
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

  return <FloatingMenuModal menu={menu}>{trigger}</FloatingMenuModal>;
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
