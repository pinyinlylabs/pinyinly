// oxlint-disable import/namespace -- See https://github.com/oxc-project/oxc/issues/13258#issuecomment-4582968867
import * as DropdownMenuPrimitive from "@rn-primitives/dropdown-menu";
import { Text } from "./Text";
import { Platform, Pressable, StyleSheet } from "react-native";
import { View } from "@/client/ui/View";
import type { StyleProp, ViewStyle } from "react-native";
import { FadeIn, ReduceMotion } from "react-native-reanimated";
import { FullWindowOverlay as RNFullWindowOverlay } from "react-native-screens";
import { cn } from "tailwind-variants";
import { Icon } from "./Icon";
import type { IconName } from "./iconRegistry";
import { NativeOnlyAnimatedView } from "./NativeOnlyAnimatedView";
import type { PropsOf } from "@pinyinly/lib/types";
import type {
  ComponentProps,
  PropsWithChildren,
  ReactElement,
  ReactNode,
} from "react";
import React, { cloneElement, isValidElement } from "react";
import { Portal } from "./Portal";
import { Theme } from "./Theme";
import { overlayBackdropClass, overlaySurfaceClass } from "./overlayStyles";
import { Slot } from "@rn-primitives/slot";
import { useAccessibilityFocus, useComposedRefs } from "@rn-primitives/hooks";
import * as RadixDropdownMenu from "@radix-ui/react-dropdown-menu";

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  iconClassName,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & {
  children?: ReactNode;
  iconClassName?: string;
  inset?: boolean;
}) {
  const { open } = DropdownMenuPrimitive.useSubContext();
  const icon: IconName =
    Platform.OS === `web`
      ? `chevron-right`
      : open
        ? `chevron-up`
        : `chevron-down`;
  return (
    <Text.ClassContext.Provider
      value={cn(
        `
          font-sans text-sm font-semibold text-fg select-none

          group-active:text-accent-fg
        `,
        open && `text-accent-fg`,
      )}
    >
      <DropdownMenuPrimitive.SubTrigger
        className={cn(
          `
            group flex flex-row items-center justify-between rounded p-2

            active:bg-accent

            sm:py-1.5

            web:cursor-default web:outline-none

            web:focus:bg-accent web:focus:text-accent-fg

            web:[&_svg]:pointer-events-none
          `,
          className,
          open && `bg-accent`,
          inset && `pl-8`,
        )}
        {...props}
      >
        {children}
        <Icon
          icon={icon}
          tintColorClassName="accent-fg"
          size={16}
          className={cn(`shrink-0`, iconClassName)}
        />
      </DropdownMenuPrimitive.SubTrigger>
    </Text.ClassContext.Provider>
  );
}

type SubContentComponentProps = PropsOf<
  typeof DropdownMenuPrimitive.SubContent
>;

function SubContentWeb({
  asChild = false,
  forceMount,
  ref,
  ...props
}: SubContentComponentProps) {
  const Component = asChild ? Slot : Pressable;
  // Keep Radix's DOM wrapper: React Native Web drops its focus-capture handlers.
  return (
    <Portal>
      <RadixDropdownMenu.SubContent forceMount={forceMount} className="z-50">
        <Component ref={ref} {...props} />
      </RadixDropdownMenu.SubContent>
    </Portal>
  );
}

function SubContentNative({
  asChild = false,
  forceMount,
  ref,
  ...props
}: SubContentComponentProps) {
  const { open, onOpenChange } = DropdownMenuPrimitive.useSubContext();
  const accessibilityFocusRef = useAccessibilityFocus(open);
  const composedRef = useComposedRefs(ref, accessibilityFocusRef);
  if (!forceMount && !open) {
    return null;
  }
  const Component = asChild ? Slot : Pressable;
  return (
    <Component
      ref={composedRef}
      accessible={false}
      role="menu"
      onAccessibilityEscape={() => {
        onOpenChange(false);
      }}
      {...props}
    />
  );
}

const SubContent: React.ComponentType<SubContentComponentProps> =
  Platform.select({
    web: SubContentWeb,
    default: SubContentNative,
  });

function DropdownMenuSubContent({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent>) {
  return (
    <NativeOnlyAnimatedView entering={FadeIn.reduceMotion(ReduceMotion.System)}>
      <SubContent
        className={cn(
          overlaySurfaceClass({ kind: `floating` }),
          `
            min-w-[190px] gap-1 bg-bg-high p-3 animate-in

            web:z-50 web:origin-(--radix-context-menu-content-transform-origin) web:bg-bg-high/80
            web:backdrop-blur-md web:animate-in web:fade-in-0 web:zoom-in-95

            web:data-[side=bottom]:slide-in-from-top-2

            web:data-[side=left]:slide-in-from-right-2

            web:data-[side=right]:slide-in-from-left-2

            web:data-[side=top]:slide-in-from-bottom-2

            web:data-[state=closed]:animate-out web:data-[state=closed]:fade-out-0
            web:data-[state=closed]:zoom-out-95
          `,
          className,
        )}
        {...props}
      />
    </NativeOnlyAnimatedView>
  );
}

const FullWindowOverlay =
  Platform.OS === `ios` ? RNFullWindowOverlay : React.Fragment;

function DropdownMenuContent({
  className,
  overlayClassName,
  overlayStyle,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content> & {
  overlayStyle?: StyleProp<ViewStyle>;
  overlayClassName?: string;
}) {
  const { open } = DropdownMenuPrimitive.useRootContext();

  if (Platform.OS === `web` && !open && !props.forceMount) {
    return null;
  }

  return (
    <Theme theme="default">
      <DropdownPortal>
        <FullWindowOverlay>
          <DropdownMenuPrimitive.Overlay
            style={Platform.select<StyleProp<ViewStyle>>({
              web: overlayStyle ?? undefined,
              native:
                overlayStyle == null
                  ? StyleSheet.absoluteFill
                  : StyleSheet.flatten([
                      StyleSheet.absoluteFill as ViewStyle,
                      overlayStyle as ViewStyle,
                    ]),
            })}
            className={cn(
              `web:fixed web:inset-0 web:z-40`,
              overlayBackdropClass({ visible: open }),
              overlayClassName,
            )}
            asChild={Platform.OS !== `web`}
          >
            <NativeOnlyAnimatedView
              entering={FadeIn.reduceMotion(ReduceMotion.System)}
              as="Pressable"
            >
              <Text.ClassContext.Provider value="text-fg">
                <Theme theme="popover">
                  <DropdownMenuPrimitive.Content
                    className={cn(
                      overlaySurfaceClass({ kind: `floating` }),
                      `
                        min-w-[190px] gap-1 bg-bg-high p-3

                        web:z-50 web:max-h-(--radix-context-menu-content-available-height)
                        web:origin-(--radix-context-menu-content-transform-origin)
                        web:cursor-default web:bg-bg-high/80 web:backdrop-blur-md web:animate-in
                        web:fade-in-0 web:zoom-in-95
                      `,
                      props.side === `bottom` && `web:slide-in-from-top-2`,
                      props.side === `top` && `web:slide-in-from-bottom-2`,
                      className,
                    )}
                    {...props}
                  />
                </Theme>
              </Text.ClassContext.Provider>
            </NativeOnlyAnimatedView>
          </DropdownMenuPrimitive.Overlay>
        </FullWindowOverlay>
      </DropdownPortal>
    </Theme>
  );
}

function DropdownMenuTrigger({
  asChild = false,
  children,
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  const { open } = DropdownMenuPrimitive.useRootContext();

  return (
    <DropdownMenuPrimitive.Trigger
      asChild={asChild}
      {...props}
      className={cn(`web:select-none`, className)}
    >
      {asChild && isValidElement(children)
        ? cloneElement(children as ReactElement<{ pressed?: boolean }>, {
            pressed: open,
          })
        : children}
    </DropdownMenuPrimitive.Trigger>
  );
}

function DropdownMenuItem({
  className,
  inset,
  variant,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  className?: string;
  inset?: boolean;
  variant?: `default` | `destructive`;
}) {
  return (
    <Text.ClassContext.Provider
      value={cn(
        `
          font-sans text-sm font-semibold text-fg select-none

          group-active:text-fg
        `,
        variant === `destructive` &&
          `
            text-destructive-fg

            group-active:text-destructive-fg
          `,
      )}
    >
      <DropdownMenuPrimitive.Item
        className={cn(
          `
            group relative flex flex-row items-center gap-2 rounded p-2

            active:bg-accent

            sm:py-1.5

            web:cursor-default web:outline-none

            web:focus:bg-accent web:focus:text-accent-fg

            web:data-[disabled]:pointer-events-none
          `,
          variant === `destructive` &&
            `
              web:focus:bg-destructive/10

              web:dark:focus:bg-destructive/20
            `,

          variant === `destructive` &&
            `
              active:bg-destructive/10

              dark:active:bg-destructive/20
            `,
          props.disabled && `opacity-50`,
          inset && `pl-8`,
          className,
        )}
        {...props}
      />
    </Text.ClassContext.Provider>
  );
}

function DropdownMenuCheckboxItem({
  className,
  children,
  asChild = false,
  indeterminate = false,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem> & {
  children?: React.ReactNode;
  indeterminate?: boolean;
}) {
  // The primitive's web adapter does not forward disabled to its Pressable.
  const Component = asChild ? Slot : Pressable;
  return (
    <Text.ClassContext.Provider value="font-sans text-sm font-semibold text-fg select-none group-active:text-accent-fg">
      <DropdownMenuPrimitive.CheckboxItem
        {...props}
        checked={indeterminate ? false : props.checked}
        asChild
      >
        <Component
          disabled={props.disabled}
          role={Platform.OS === `web` ? `menuitemcheckbox` : `checkbox`}
          aria-checked={indeterminate ? `mixed` : props.checked}
          className={cn(
            `
              group relative flex flex-row items-center gap-2 rounded py-2 pr-2 pl-8

              active:bg-accent

              sm:py-1.5

              web:cursor-default web:outline-none

              web:focus:bg-accent web:focus:text-accent-fg

              web:data-[disabled]:pointer-events-none
            `,
            props.disabled && `opacity-50`,
            className,
          )}
        >
          <View className="absolute left-2 flex size-3.5 items-center justify-center">
            {indeterminate ? (
              <Icon
                icon="minus"
                tintColorClassName="accent-fg"
                size={16}
                className={`web:pointer-events-none`}
              />
            ) : (
              <DropdownMenuPrimitive.ItemIndicator>
                <Icon
                  icon="check"
                  tintColorClassName="accent-fg"
                  size={16}
                  className={`web:pointer-events-none`}
                />
              </DropdownMenuPrimitive.ItemIndicator>
            )}
          </View>
          {children}
        </Component>
      </DropdownMenuPrimitive.CheckboxItem>
    </Text.ClassContext.Provider>
  );
}

function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem> & {
  children?: React.ReactNode;
}) {
  return (
    <Text.ClassContext.Provider value="font-sans text-sm font-semibold text-fg select-none group-active:text-accent-fg">
      <DropdownMenuPrimitive.RadioItem
        className={cn(
          `
            group relative flex flex-row items-center gap-2 rounded py-2 pr-2 pl-8

            active:bg-accent

            sm:py-1.5

            web:cursor-default web:outline-none

            web:focus:bg-accent web:focus:text-accent-fg

            web:data-[disabled]:pointer-events-none
          `,
          props.disabled && `opacity-50`,
          className,
        )}
        {...props}
      >
        <View className="absolute left-2 flex size-3.5 items-center justify-center">
          <DropdownMenuPrimitive.ItemIndicator>
            <View className="size-2 rounded-full bg-fg" />
          </DropdownMenuPrimitive.ItemIndicator>
        </View>
        {children}
      </DropdownMenuPrimitive.RadioItem>
    </Text.ClassContext.Provider>
  );
}

function DropdownMenuLabel({
  className,
  inset = false,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & {
  className?: string;
  inset?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.Label
      className={cn(
        `
          p-2 text-sm font-semibold text-fg

          sm:py-1.5
        `,
        inset ? `pl-8` : null,
        className,
      )}
      {...props}
    />
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      className={cn(`-mx-1 my-1 h-px bg-border`, className)}
      {...props}
    />
  );
}

function DropdownMenuShortcut({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      className={cn(`ml-auto text-xs tracking-widest text-muted-fg`, className)}
      {...props}
    />
  );
}

function DropdownPortal({ children }: PropsWithChildren) {
  const value = DropdownMenuPrimitive.useRootContext();
  // if (!value.triggerPosition) {
  //   return null;
  // }
  return (
    <Portal>
      <DropdownMenuPrimitive.RootContext.Provider value={value}>
        {children}
      </DropdownMenuPrimitive.RootContext.Provider>
    </Portal>
  );
}

export function DropdownMenu(
  props: PropsOf<typeof DropdownMenuPrimitive.Root> & {
    hideIfEmpty?: boolean;
  },
) {
  const { hideIfEmpty = true, ...rootProps } = props;
  if (hideIfEmpty && !dropdownMenuHasItems(props.children)) {
    return null;
  }

  return <DropdownMenuPrimitive.Root {...rootProps} />;
}

function dropdownMenuHasItems(children: ReactNode): boolean {
  if (Array.isArray(children)) {
    return children.some((child: unknown) =>
      dropdownMenuHasItems(child as ReactNode),
    );
  }
  if (!isValidElement(children)) {
    return false;
  }

  const element = children as ReactElement<{ children?: ReactNode }>;
  if (element.type === DropdownMenuContent) {
    return dropdownMenuContentHasItems(element.props.children ?? null);
  }
  if (
    element.type !== DropdownMenuTrigger &&
    typeof element.type === `function`
  ) {
    return true;
  }

  return dropdownMenuHasItems(element.props.children ?? null);
}

function dropdownMenuContentHasItems(children: ReactNode): boolean {
  if (Array.isArray(children)) {
    return children.some((child: unknown) =>
      dropdownMenuContentHasItems(child as ReactNode),
    );
  }
  if (!isValidElement(children)) {
    return false;
  }

  const element = children as ReactElement<{ children?: ReactNode }>;
  if (
    element.type === DropdownMenuItem ||
    element.type === DropdownMenuCheckboxItem ||
    element.type === DropdownMenuRadioItem ||
    element.type === DropdownMenuSubTrigger
  ) {
    return true;
  }

  if (typeof element.type === `function`) {
    return true;
  }

  return dropdownMenuContentHasItems(element.props.children ?? null);
}

DropdownMenu.Trigger = DropdownMenuTrigger;
DropdownMenu.CheckboxItem = DropdownMenuCheckboxItem;
DropdownMenu.Content = DropdownMenuContent;
DropdownMenu.Group = DropdownMenuPrimitive.Group;
DropdownMenu.Item = DropdownMenuItem;
DropdownMenu.Label = DropdownMenuLabel;
DropdownMenu.Portal = DropdownMenuPrimitive.Portal;
DropdownMenu.RadioGroup = DropdownMenuPrimitive.RadioGroup;
DropdownMenu.RadioItem = DropdownMenuRadioItem;
DropdownMenu.Separator = DropdownMenuSeparator;
DropdownMenu.Shortcut = DropdownMenuShortcut;
DropdownMenu.Sub = DropdownMenuPrimitive.Sub;
DropdownMenu.SubContent = DropdownMenuSubContent;
DropdownMenu.SubTrigger = DropdownMenuSubTrigger;
