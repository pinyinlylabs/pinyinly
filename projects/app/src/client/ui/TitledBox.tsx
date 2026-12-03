import { hapticImpactIfMobile } from "@/client/ui/hooks/hapticImpactIfMobile";
import type { ReactNode } from "react";
import { useState } from "react";
import type { ViewProps } from "react-native";
import { Pressable } from "react-native";
import { SectionTitle } from "@/client/ui/SectionTitle";
import { surfaceClass } from "@/client/ui/surfaceStyles";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { cn, tv } from "tailwind-variants";

export interface TitledBoxTab<T extends string = string> {
  id: T;
  label: string;
  content: ReactNode;
  /** Title shown in SectionTitle when this is the only visible tab (defaults to `label`). */
  standaloneTitle?: string;
  /** Overrides `TitledBox.bottomCaption` when this tab is active. */
  bottomCaption?: string;
  /** Overrides `TitledBox.headerAction` when this tab is active. */
  headerAction?: ReactNode;
}

interface TitledBoxBaseProps {
  title: string;
  headerAction?: ReactNode;
  bottomCaption?: string;
  className?: ViewProps[`className`];
  boxClassName?: ViewProps[`className`];
  onLayout?: ViewProps[`onLayout`];
}

export type TitledBoxProps<T extends string = string> = TitledBoxBaseProps &
  (
    | {
        children: ReactNode;
        tabs?: undefined;
        defaultTabId?: undefined;
        activeTabId?: undefined;
        onTabChange?: undefined;
      }
    | {
        tabs: readonly TitledBoxTab<T>[];
        defaultTabId?: T;
        activeTabId?: T;
        onTabChange?: (tabId: T) => void;
        children?: undefined;
      }
  );

export function TitledBox<T extends string = string>(props: TitledBoxProps<T>) {
  const {
    title,
    headerAction,
    bottomCaption,
    className,
    boxClassName,
    onLayout,
    tabs,
    defaultTabId,
    activeTabId,
    onTabChange,
    children,
  } = props;

  const [uncontrolledTabId, setUncontrolledTabId] = useState<
    string | undefined
  >(defaultTabId);

  if (tabs != null) {
    const [firstTab] = tabs;
    if (firstTab == null) {
      return null;
    }

    if (tabs.length === 1) {
      return renderTitledBoxFrame({
        title: firstTab.standaloneTitle ?? firstTab.label,
        headerAction: firstTab.headerAction ?? headerAction,
        bottomCaption: firstTab.bottomCaption ?? bottomCaption,
        className,
        boxClassName,
        onLayout,
        body: firstTab.content,
      });
    }

    const currentTabId = activeTabId ?? uncontrolledTabId;
    const activeTab = tabs.find((tab) => tab.id === currentTabId) ?? firstTab;

    return renderTitledBoxFrame({
      title,
      headerAction: activeTab.headerAction ?? headerAction,
      bottomCaption: activeTab.bottomCaption ?? bottomCaption,
      className,
      boxClassName,
      onLayout,
      body: (
        <>
          <View role="tablist" className="flex-row border-b border-fg/10">
            {tabs.map((tab) => (
              <TitledBoxTabButton
                key={tab.id}
                label={tab.label}
                isActive={tab.id === activeTab.id}
                onPress={() => {
                  if (activeTabId === undefined) {
                    setUncontrolledTabId(tab.id);
                  }
                  onTabChange?.(tab.id);
                }}
              />
            ))}
          </View>
          <View role="tabpanel">{activeTab.content}</View>
        </>
      ),
    });
  }

  return renderTitledBoxFrame({
    title,
    headerAction,
    bottomCaption,
    className,
    boxClassName,
    onLayout,
    body: children,
  });
}

function renderTitledBoxFrame({
  title,
  headerAction,
  bottomCaption,
  className,
  boxClassName,
  onLayout,
  body,
}: TitledBoxBaseProps & { body: ReactNode }) {
  return (
    <View className={cn(`gap-2`, className)} onLayout={onLayout}>
      <View className="flex-row items-center">
        <SectionTitle className="flex-1">{title}</SectionTitle>
        {headerAction}
      </View>

      <View
        className={cn(
          surfaceClass({ edge: boxClassName == null ? `outline` : `none` }),
          `relative overflow-hidden`,
          boxClassName == null ? undefined : `outline -outline-offset-1`,
          boxClassName,
        )}
      >
        {body}
      </View>

      {bottomCaption == null ? null : (
        <Text className="pyly-body-caption text-muted-fg">{bottomCaption}</Text>
      )}
    </View>
  );
}

function TitledBoxTabButton({
  label,
  isActive,
  onPress,
}: {
  label: string;
  isActive: boolean;
  onPress: () => void;
}) {
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      role="tab"
      aria-selected={isActive}
      className={`
        flex-1

        web:focus-visible:outline-2 web:focus-visible:-outline-offset-2
        web:focus-visible:outline-blue
      `}
      onPress={onPress}
      onHoverIn={() => {
        setHovered(true);
      }}
      onHoverOut={() => {
        setHovered(false);
      }}
      onPressIn={() => {
        setPressed(true);
        hapticImpactIfMobile();
      }}
      onPressOut={() => {
        setPressed(false);
      }}
    >
      <View
        className={tabInnerClass({
          isActive,
          hoveredOrPressed: pressed || hovered,
        })}
      >
        <Text
          className={tabTextClass({
            isActive,
            hoveredOrPressed: pressed || hovered,
          })}
        >
          {label}
        </Text>
        {isActive ? (
          <View className="absolute inset-x-0 bottom-0 h-0.5 bg-fg-loud" />
        ) : null}
      </View>
    </Pressable>
  );
}

const tabInnerClass = tv({
  base: `
    relative items-center justify-center px-3 py-2.5 select-none

    web:transition-colors
  `,
  variants: {
    isActive: {
      true: ``,
      false: ``,
    },
    hoveredOrPressed: {
      true: ``,
      false: ``,
    },
  },
  compoundVariants: [
    {
      isActive: false,
      hoveredOrPressed: true,
      class: `bg-fg/5`,
    },
    {
      isActive: true,
      hoveredOrPressed: true,
      class: `bg-fg/3`,
    },
  ],
});

const tabTextClass = tv({
  base: `font-sans text-sm/normal font-semibold`,
  variants: {
    isActive: {
      true: `text-fg-loud`,
      false: `text-muted-fg`,
    },
    hoveredOrPressed: {
      true: ``,
      false: ``,
    },
  },
  compoundVariants: [
    {
      isActive: false,
      hoveredOrPressed: true,
      class: `text-fg`,
    },
  ],
});
