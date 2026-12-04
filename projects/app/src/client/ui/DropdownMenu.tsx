// oxlint-disable import/namespace -- See https://github.com/oxc-project/oxc/issues/13258#issuecomment-4582968867
import * as DropdownMenuPrimitive from "@rn-primitives/dropdown-menu";
import { mergeRefs } from "@/client/react";
import { breakpoints } from "@/client/ui/breakpoints";
import { useEventCallback } from "@/client/ui/hooks/useEventCallback";
import type { RadixWebPointerDownOutsideEvent } from "@/client/ui/hooks/useRadixWebBackdropDismiss";
import { useRadixWebBackdropDismiss } from "@/client/ui/hooks/useRadixWebBackdropDismiss";
import { useVisualViewportSize } from "@/client/ui/hooks/useVisualViewportSize";
import { Text } from "./Text";
import {
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { View } from "@/client/ui/View";
import type { StyleProp, ViewStyle } from "react-native";
import { FadeIn, ReduceMotion } from "react-native-reanimated";
import { FullWindowOverlay as RNFullWindowOverlay } from "react-native-screens";
import { Portal as TeleportPortal, PortalHost } from "react-native-teleport";
import { cn } from "tailwind-variants";
import { Icon } from "./Icon";
import type { IconName } from "./iconRegistry";
import { NativeOnlyAnimatedView } from "./NativeOnlyAnimatedView";
import type { PropsOf } from "@pinyinly/lib/types";
import type {
  ComponentProps,
  ComponentRef,
  PropsWithChildren,
  ReactElement,
  ReactNode,
  RefObject,
} from "react";
import React, {
  cloneElement,
  createContext,
  isValidElement,
  use,
  useEffect,
  useId,
  useInsertionEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Portal } from "./Portal";
import { ScopedVariables } from "./ScopedVariables";
import { Theme } from "./Theme";
import { overlayBackdropClass, overlaySurfaceClass } from "./overlayStyles";
import { Slot } from "@rn-primitives/slot";
import { useAccessibilityFocus, useComposedRefs } from "@rn-primitives/hooks";
import * as RadixDropdownMenu from "@radix-ui/react-dropdown-menu";

export type DropdownMenuSubmenuPresentation =
  | `responsive`
  | `drilldown`
  | `flyout`;

interface DrilldownEntry {
  id: string;
  title: string;
}

type DrilldownDirection = `forward` | `backward` | null;

interface TriggerSize {
  width: number;
  height: number;
}

interface DropdownDrilldownContextValue {
  isDrilldown: boolean;
  isCompactViewport: boolean;
  submenuHostName: string;
  stack: readonly DrilldownEntry[];
  direction: DrilldownDirection;
  triggerRefsRef: RefObject<Map<string, unknown>>;
  triggerSize: TriggerSize | null;
  setTriggerNode: (node: unknown) => void;
  setOpeningPointerDownPos: (pos: { x: number; y: number } | null) => void;
  getOpeningPointerDownPos: () => { x: number; y: number } | null;
  syncTriggerSize: () => void;
  setBackdropPointerDownOutside: (
    handler: ((event: RadixWebPointerDownOutsideEvent) => void) | null,
  ) => void;
  handleBackdropPointerDownOutside: (
    event: RadixWebPointerDownOutsideEvent,
  ) => void;
  pushSubmenu: (entry: DrilldownEntry) => void;
  popSubmenu: (expectedTopId?: string) => void;
  resetSubmenu: () => void;
}

const DropdownDrilldownContext =
  createContext<DropdownDrilldownContextValue | null>(null);

interface DropdownSubDrilldownContextValue {
  subId: string;
  explicitTitle?: string;
  isInStack: boolean;
  isActive: boolean;
}

const DropdownSubDrilldownContext =
  createContext<DropdownSubDrilldownContextValue | null>(null);

const DropdownSubCloseContext = createContext<(() => void) | null>(null);

const DropdownSubBackRefContext =
  createContext<RefObject<DropdownMenuItemRef | null> | null>(null);

function extractFirstText(node: ReactNode): string | null {
  if (typeof node === `string`) {
    const trimmed = node.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof node === `number`) {
    return String(node);
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const text = extractFirstText(item as ReactNode);
      if (text != null) {
        return text;
      }
    }
    return null;
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractFirstText(node.props.children ?? null);
  }
  return null;
}

function DropdownMenuSub(
  props: ComponentProps<typeof DropdownMenuPrimitive.Sub> & {
    title?: string;
  },
) {
  const drilldown = use(DropdownDrilldownContext);
  if (drilldown?.isDrilldown) {
    return <DropdownMenuSubDrilldown {...props} />;
  }
  const { title: _title, ...subProps } = props;
  return <DropdownMenuPrimitive.Sub {...subProps} />;
}

function DropdownMenuSubDrilldown({
  title,
  onOpenChange,
  children,
}: ComponentProps<typeof DropdownMenuPrimitive.Sub> & {
  title?: string;
}) {
  const drilldown = use(DropdownDrilldownContext);
  if (drilldown == null) {
    throw new Error(`DropdownMenu.Sub must be used within DropdownMenu`);
  }

  const subId = useId();
  const stackIndex = drilldown.stack.findIndex((entry) => entry.id === subId);
  const isInStack = stackIndex !== -1;
  const isActive = isInStack && stackIndex === drilldown.stack.length - 1;
  const prevIsInStackRef = useRef(isInStack);
  const onOpenChangeEvent = useEventCallback((nextOpen: boolean) => {
    onOpenChange?.(nextOpen);
  });

  useEffect(() => {
    if (prevIsInStackRef.current !== isInStack) {
      prevIsInStackRef.current = isInStack;
      onOpenChangeEvent(isInStack);
    }
  }, [isInStack, onOpenChangeEvent]);

  return (
    <DropdownSubDrilldownContext.Provider
      value={{
        subId,
        explicitTitle: title,
        isInStack,
        isActive,
      }}
    >
      {children}
    </DropdownSubDrilldownContext.Provider>
  );
}

type SubTriggerProps = ComponentProps<
  typeof DropdownMenuPrimitive.SubTrigger
> & {
  children?: ReactNode;
  iconClassName?: string;
  inset?: boolean;
};

function DropdownMenuSubTrigger(props: SubTriggerProps) {
  const drilldown = use(DropdownDrilldownContext);
  if (drilldown?.isDrilldown) {
    return <DropdownMenuSubTriggerDrilldown {...props} />;
  }
  return <DropdownMenuSubTriggerFlyout {...props} />;
}

function DropdownMenuSubTriggerFlyout({
  className,
  inset,
  children,
  iconClassName,
  ...props
}: SubTriggerProps) {
  const { open } = DropdownMenuPrimitive.useSubContext();
  const icon: IconName =
    Platform.OS === `web`
      ? `chevron-right`
      : open
        ? `chevron-up`
        : `chevron-down`;
  return (
    <Text.ClassContext.Provider value="font-sans text-sm font-semibold text-fg select-none group-active:text-fg">
      <DropdownMenuPrimitive.SubTrigger
        className={cn(
          `
            group flex flex-row items-center justify-between rounded p-2

            active:bg-fg/10

            sm:py-1.5

            web:cursor-default web:outline-none

            web:focus:bg-fg/10 web:focus:text-fg

            web:[&_svg]:pointer-events-none
          `,
          className,
          open && `bg-fg/10`,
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

type DropdownMenuItemRef = ComponentRef<typeof DropdownMenuPrimitive.Item>;

function DropdownMenuSubTriggerDrilldown({
  className,
  inset,
  children,
  iconClassName,
  ref,
  onPress,
  disabled,
  textValue,
  ...props
}: SubTriggerProps) {
  const drilldown = use(DropdownDrilldownContext);
  const subDrilldown = use(DropdownSubDrilldownContext);
  if (drilldown == null || subDrilldown == null) {
    throw new Error(
      `DropdownMenu.SubTrigger must be used within DropdownMenu.Sub`,
    );
  }

  const resolvedTitle =
    subDrilldown.explicitTitle ??
    extractFirstText(children) ??
    textValue ??
    `Back`;
  const localRef = useRef<DropdownMenuItemRef | null>(null);
  const composedRef = mergeRefs(ref, localRef);

  const openSubmenu = useEventCallback(() => {
    if (disabled) {
      return;
    }
    drilldown.pushSubmenu({
      id: subDrilldown.subId,
      title: resolvedTitle,
    });
  });

  useEffect(() => {
    const map = drilldown.triggerRefsRef.current;
    const node = localRef.current;
    map.set(subDrilldown.subId, node);
    return () => {
      if (map.get(subDrilldown.subId) === node) {
        map.delete(subDrilldown.subId);
      }
    };
  }, [drilldown.triggerRefsRef, subDrilldown.subId]);

  useEffect(() => {
    if (Platform.OS !== `web`) {
      return;
    }
    const node = localRef.current as unknown;
    if (typeof HTMLElement === `undefined` || !(node instanceof HTMLElement)) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === `ArrowRight`) {
        event.preventDefault();
        event.stopPropagation();
        openSubmenu();
      }
    };
    node.addEventListener(`keydown`, onKeyDown);
    return () => {
      node.removeEventListener(`keydown`, onKeyDown);
    };
  }, [openSubmenu]);

  return (
    <Text.ClassContext.Provider value="font-sans text-sm font-semibold text-fg select-none group-active:text-fg">
      <DropdownMenuPrimitive.Item
        ref={composedRef}
        textValue={textValue ?? resolvedTitle}
        disabled={disabled}
        closeOnPress={false}
        aria-haspopup="menu"
        aria-expanded={subDrilldown.isInStack}
        accessibilityState={{
          ...props.accessibilityState,
          disabled: Boolean(disabled),
          expanded: subDrilldown.isInStack,
        }}
        onPress={(event) => {
          onPress?.(event);
          openSubmenu();
        }}
        className={cn(
          `
            group flex flex-row items-center justify-between rounded p-2

            active:bg-fg/10

            sm:py-1.5

            web:cursor-default web:outline-none

            web:focus:bg-fg/10 web:focus:text-fg

            web:[&_svg]:pointer-events-none
          `,
          disabled && `opacity-50`,
          className,
          subDrilldown.isActive && `bg-fg/10`,
          inset && `pl-8`,
        )}
        {...props}
      >
        {children}
        <Icon
          icon="chevron-right"
          tintColorClassName="accent-fg"
          size={16}
          className={cn(`shrink-0`, iconClassName)}
        />
      </DropdownMenuPrimitive.Item>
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
  const rootContext = DropdownMenuPrimitive.useRootContext();
  const { onOpenChange: setSubOpen } = DropdownMenuPrimitive.useSubContext();
  const drilldown = use(DropdownDrilldownContext);
  const Component = asChild ? Slot : Pressable;
  // Keep Radix's DOM wrapper: React Native Web drops its focus-capture handlers.
  return (
    <Portal>
      <DropdownMenuPrimitive.RootContext.Provider value={rootContext}>
        <DropdownDrilldownContext.Provider value={drilldown}>
          <DropdownSubCloseContext.Provider
            value={() => {
              setSubOpen(false);
            }}
          >
            <RadixDropdownMenu.SubContent
              forceMount={forceMount}
              className="z-50"
              onPointerDownOutside={(event) => {
                drilldown?.handleBackdropPointerDownOutside(event);
              }}
            >
              <Component ref={ref} {...props} />
            </RadixDropdownMenu.SubContent>
          </DropdownSubCloseContext.Provider>
        </DropdownDrilldownContext.Provider>
      </DropdownMenuPrimitive.RootContext.Provider>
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
    <DropdownSubCloseContext.Provider
      value={() => {
        onOpenChange(false);
      }}
    >
      <Component
        ref={composedRef}
        accessible={false}
        role="menu"
        onAccessibilityEscape={() => {
          onOpenChange(false);
        }}
        {...props}
      />
    </DropdownSubCloseContext.Provider>
  );
}

const SubContent: React.ComponentType<SubContentComponentProps> =
  Platform.select({
    web: SubContentWeb,
    default: SubContentNative,
  });

type SubContentProps = Omit<
  React.ComponentProps<typeof DropdownMenuPrimitive.SubContent>,
  `children`
> & {
  children?: ReactNode;
  hideDefaultHeader?: boolean;
};

function DropdownMenuSubContent(props: SubContentProps) {
  const drilldown = use(DropdownDrilldownContext);
  if (drilldown?.isDrilldown) {
    return <DropdownMenuSubContentDrilldown {...props} />;
  }
  return <DropdownMenuSubContentFlyout {...props} />;
}

function DropdownMenuSubContentFlyout({
  className,
  hideDefaultHeader: _hideDefaultHeader,
  ...props
}: SubContentProps) {
  return (
    <NativeOnlyAnimatedView entering={FadeIn.reduceMotion(ReduceMotion.System)}>
      <SubContent
        className={cn(
          overlaySurfaceClass({ kind: `floating` }),
          `
            min-w-[190px] gap-1 bg-bg p-3 animate-in

            web:z-50 web:origin-(--radix-dropdown-menu-content-transform-origin) web:animate-in
            web:fade-in-0 web:zoom-in-95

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

function DropdownMenuSubBackItem({
  className,
  label = `Back`,
}: {
  className?: string;
  label?: string;
}) {
  const backButtonRef = use(DropdownSubBackRefContext);
  const goBack = use(DropdownSubCloseContext);

  return (
    <Text.ClassContext.Provider value="font-sans text-sm font-semibold text-fg select-none group-active:text-fg">
      <DropdownMenuPrimitive.Item
        ref={backButtonRef ?? undefined}
        textValue={label}
        closeOnPress={false}
        onPress={() => {
          goBack?.();
        }}
        className={cn(
          `
            group flex flex-row items-center gap-2 rounded p-2

            active:bg-fg/10

            sm:py-1.5

            web:cursor-default web:outline-none

            web:hover:bg-fg/10

            web:focus-visible:bg-fg/10 web:focus-visible:text-fg

            web:[&_svg]:pointer-events-none
          `,
          className,
        )}
      >
        <Icon
          icon="chevron-left"
          tintColorClassName="accent-fg"
          size={16}
          className="shrink-0"
        />
        <Text
          className="flex-1 truncate font-sans text-sm font-semibold text-fg"
          numberOfLines={1}
        >
          {label}
        </Text>
      </DropdownMenuPrimitive.Item>
    </Text.ClassContext.Provider>
  );
}

function DropdownMenuSubContentDrilldown({
  className: _className,
  forceMount: _forceMount,
  asChild: _asChild,
  ref: _ref,
  hideDefaultHeader = false,
  children,
  ...props
}: SubContentProps) {
  const drilldown = use(DropdownDrilldownContext);
  const subDrilldown = use(DropdownSubDrilldownContext);

  if (drilldown == null || subDrilldown == null) {
    throw new Error(
      `DropdownMenu.SubContent must be used within DropdownMenu.Sub`,
    );
  }

  const stackIndex = drilldown.stack.findIndex(
    (entry) => entry.id === subDrilldown.subId,
  );
  const isInStack = stackIndex !== -1;
  const isActive = isInStack && stackIndex === drilldown.stack.length - 1;

  const backButtonRef = useRef<DropdownMenuItemRef | null>(null);

  useEffect(() => {
    if (
      Platform.OS !== `web` ||
      !isActive ||
      drilldown.direction !== `forward`
    ) {
      return;
    }
    const frameId = requestAnimationFrame(() => {
      const node = backButtonRef.current as unknown;
      if (typeof HTMLElement !== `undefined` && node instanceof HTMLElement) {
        node.focus();
      }
    });
    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [drilldown.direction, isActive]);

  if (!isInStack) {
    return null;
  }

  const { testID, nativeID, id, accessibilityLabel, ...restProps } = props as {
    testID?: string;
    nativeID?: string;
    id?: string;
    accessibilityLabel?: string;
    [key: string]: unknown;
  };
  const dataTestId = restProps[`data-testid`] as string | undefined;

  return (
    <TeleportPortal hostName={drilldown.submenuHostName}>
      <DropdownSubCloseContext.Provider
        value={() => {
          drilldown.popSubmenu(subDrilldown.subId);
        }}
      >
        <DropdownSubBackRefContext.Provider value={backButtonRef}>
          <View
            testID={testID}
            nativeID={nativeID}
            id={id}
            data-testid={dataTestId}
            accessibilityLabel={accessibilityLabel}
            pointerEvents="auto"
            accessible={false}
            aria-hidden={!isActive || undefined}
            onAccessibilityEscape={() => {
              drilldown.popSubmenu(subDrilldown.subId);
            }}
            className={cn(
              `w-full gap-1`,
              !isActive && `hidden`,
              isActive &&
                drilldown.direction === `forward` &&
                `
                  web:duration-150 web:animate-in web:fade-in-0 web:slide-in-from-right-2

                  web:motion-reduce:animate-none
                `,
              isActive &&
                drilldown.direction === `backward` &&
                `
                  web:duration-150 web:animate-in web:fade-in-0 web:slide-in-from-left-2

                  web:motion-reduce:animate-none
                `,
            )}
          >
            {hideDefaultHeader ? null : (
              <View
                className="
                  -mx-3 -mt-3 mb-1 rounded-t-overlay border-b border-border bg-fg/5 px-3 py-1.5
                "
              >
                <DropdownMenuSubBackItem />
              </View>
            )}
            {children}
          </View>
        </DropdownSubBackRefContext.Provider>
      </DropdownSubCloseContext.Provider>
    </TeleportPortal>
  );
}

const FullWindowOverlay =
  Platform.OS === `ios` ? RNFullWindowOverlay : React.Fragment;

function DropdownMenuContent({
  className,
  overlayClassName,
  overlayStyle,
  children,
  onAccessibilityEscape,
  onPointerDownOutside,
  sideOffset,
  ...props
}: Omit<
  React.ComponentProps<typeof DropdownMenuPrimitive.Content>,
  `children`
> & {
  children?: ReactNode;
  overlayStyle?: StyleProp<ViewStyle>;
  overlayClassName?: string;
}) {
  const { open, onOpenChange, triggerPosition } =
    DropdownMenuPrimitive.useRootContext();
  const drilldown = use(DropdownDrilldownContext);
  const isDrilldown = drilldown?.isDrilldown ?? false;
  const isCompactViewport = drilldown?.isCompactViewport ?? false;
  const stackLength = drilldown?.stack.length ?? 0;

  const resetSubmenu = useEventCallback(() => {
    drilldown?.resetSubmenu();
  });

  const handleDrilldownBackKey = useEventCallback(() => {
    drilldown?.popSubmenu();
  });

  const syncTriggerSizeEvent = useEventCallback(() => {
    drilldown?.syncTriggerSize();
  });

  const backdropDismiss = useRadixWebBackdropDismiss({
    open,
    onDismiss: () => {
      onOpenChange(false);
    },
  });

  const latestDrilldownRef = useRef(drilldown);
  useInsertionEffect(() => {
    latestDrilldownRef.current = drilldown;
  }, [drilldown]);

  useEffect(() => {
    latestDrilldownRef.current?.setBackdropPointerDownOutside(
      backdropDismiss.onPointerDownOutside,
    );
    return () => {
      latestDrilldownRef.current?.setBackdropPointerDownOutside(null);
    };
  }, [backdropDismiss.onPointerDownOutside]);

  useEffect(() => {
    if (!open) {
      resetSubmenu();
    }
  }, [open, resetSubmenu]);

  useLayoutEffect(() => {
    if (Platform.OS !== `web` || !open || !isCompactViewport) {
      return;
    }
    syncTriggerSizeEvent();
  }, [isCompactViewport, open, syncTriggerSizeEvent]);

  useLayoutEffect(() => {
    if (
      Platform.OS !== `web` ||
      !open ||
      !isCompactViewport ||
      typeof document === `undefined`
    ) {
      return;
    }

    const startPos = latestDrilldownRef.current?.getOpeningPointerDownPos();
    if (startPos == null) {
      return;
    }

    let maxDelta = 0;
    let cleanupClickSuppressor: (() => void) | null = null;

    const onPointerMove = (event: PointerEvent) => {
      const delta = Math.hypot(
        event.clientX - startPos.x,
        event.clientY - startPos.y,
      );
      if (delta > maxDelta) {
        maxDelta = delta;
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      document.removeEventListener(`pointermove`, onPointerMove, true);
      document.removeEventListener(`pointerup`, onPointerUp, true);
      latestDrilldownRef.current?.setOpeningPointerDownPos(null);

      if (maxDelta > 10) {
        return;
      }

      // Radix MenuItem activates on pointerup when !isPointerDownRef.current.
      // Block the opening tap's release from immediately triggering an item.
      event.preventDefault();
      event.stopPropagation();

      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      const disarm = () => {
        if (timeoutId != null) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        document.removeEventListener(`click`, suppressClick, true);
        document.removeEventListener(`pointerdown`, disarm, true);
        document.removeEventListener(`touchstart`, disarm, true);
        document.removeEventListener(`keydown`, disarm, true);
        cleanupClickSuppressor = null;
      };
      const suppressClick = (clickEvent: MouseEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
        disarm();
      };

      cleanupClickSuppressor = disarm;
      document.addEventListener(`click`, suppressClick, true);
      document.addEventListener(`pointerdown`, disarm, true);
      document.addEventListener(`touchstart`, disarm, true);
      document.addEventListener(`keydown`, disarm, true);
      timeoutId = setTimeout(disarm, 400);
    };

    document.addEventListener(`pointermove`, onPointerMove, true);
    document.addEventListener(`pointerup`, onPointerUp, true);

    return () => {
      document.removeEventListener(`pointermove`, onPointerMove, true);
      document.removeEventListener(`pointerup`, onPointerUp, true);
      cleanupClickSuppressor?.();
    };
  }, [isCompactViewport, open]);

  useEffect(() => {
    if (
      !open ||
      Platform.OS !== `web` ||
      typeof window === `undefined` ||
      !isDrilldown ||
      stackLength === 0
    ) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === `Escape`) {
        event.preventDefault();
        event.stopPropagation();
        handleDrilldownBackKey();
        return;
      }

      if (
        event.key === `ArrowLeft` &&
        !(
          event.target instanceof HTMLInputElement ||
          event.target instanceof HTMLTextAreaElement ||
          (event.target instanceof HTMLElement &&
            event.target.isContentEditable)
        )
      ) {
        event.preventDefault();
        event.stopPropagation();
        handleDrilldownBackKey();
      }
    };

    window.addEventListener(`keydown`, onKeyDown, true);
    return () => {
      window.removeEventListener(`keydown`, onKeyDown, true);
    };
  }, [handleDrilldownBackKey, isDrilldown, open, stackLength]);

  if (Platform.OS === `web` && !open && !props.forceMount) {
    return null;
  }

  const isRootHidden = isDrilldown && stackLength > 0;
  const side: string = props.side ?? `bottom`;
  const isHorizontalSide = side === `left` || side === `right`;
  const triggerAxisSize =
    Platform.OS === `web`
      ? isHorizontalSide
        ? drilldown?.triggerSize?.width
        : drilldown?.triggerSize?.height
      : isHorizontalSide
        ? triggerPosition?.width
        : triggerPosition?.height;
  const resolvedSideOffset =
    isCompactViewport && triggerAxisSize != null && triggerAxisSize > 0
      ? -triggerAxisSize
      : sideOffset;

  const contentNode = (
    <Text.ClassContext.Provider value="text-fg">
      <DropdownMenuPrimitive.Content
        className={cn(
          overlaySurfaceClass({ kind: `floating` }),
          `
            min-w-[190px] bg-bg p-3

            web:z-50 web:max-h-(--radix-dropdown-menu-content-available-height)
            web:origin-(--radix-dropdown-menu-content-transform-origin) web:cursor-default
            web:overflow-y-auto web:animate-in web:fade-in-0 web:zoom-in-95
          `,
          !isDrilldown && `gap-1`,
          !isCompactViewport &&
            props.side === `bottom` &&
            `web:slide-in-from-top-2`,
          !isCompactViewport &&
            props.side === `top` &&
            `web:slide-in-from-bottom-2`,
          className,
        )}
        sideOffset={resolvedSideOffset}
        onPointerDownOutside={(event) => {
          onPointerDownOutside?.(event);
          backdropDismiss.onPointerDownOutside(event);
        }}
        onAccessibilityEscape={
          isRootHidden
            ? () => {
                drilldown?.popSubmenu();
              }
            : onAccessibilityEscape
        }
        {...props}
      >
        {isDrilldown && drilldown != null ? (
          <>
            <View
              className={cn(
                `gap-1`,
                isRootHidden && `hidden`,
                !isRootHidden &&
                  drilldown.direction === `backward` &&
                  `
                    web:duration-150 web:animate-in web:fade-in-0 web:slide-in-from-left-2

                    web:motion-reduce:animate-none
                  `,
              )}
              aria-hidden={isRootHidden || undefined}
            >
              {children}
            </View>
            <PortalHost name={drilldown.submenuHostName} />
          </>
        ) : (
          children
        )}
      </DropdownMenuPrimitive.Content>
    </Text.ClassContext.Provider>
  );

  return (
    <Theme theme="default">
      <DropdownPortal>
        {Platform.OS === `web` ? (
          <>
            <View
              ref={backdropDismiss.setBackdropRef}
              accessible={false}
              style={overlayStyle ?? undefined}
              className={cn(
                `fixed inset-0 z-40 cursor-default touch-none`,
                open && `pointer-events-auto`,
                overlayBackdropClass({ visible: open }),
                overlayClassName,
              )}
            />
            <View className="pointer-events-none fixed inset-0 z-50">
              {contentNode}
            </View>
          </>
        ) : (
          <FullWindowOverlay>
            <DropdownMenuPrimitive.Overlay
              style={
                overlayStyle == null
                  ? StyleSheet.absoluteFill
                  : StyleSheet.flatten([
                      StyleSheet.absoluteFill as ViewStyle,
                      overlayStyle as ViewStyle,
                    ])
              }
              className={cn(
                overlayBackdropClass({ visible: open }),
                overlayClassName,
              )}
              asChild
            >
              <NativeOnlyAnimatedView
                entering={FadeIn.reduceMotion(ReduceMotion.System)}
                as="Pressable"
              >
                {contentNode}
              </NativeOnlyAnimatedView>
            </DropdownMenuPrimitive.Overlay>
          </FullWindowOverlay>
        )}
      </DropdownPortal>
    </Theme>
  );
}

function DropdownMenuTrigger({
  asChild = false,
  children,
  className,
  ref,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  const { open } = DropdownMenuPrimitive.useRootContext();
  const drilldown = use(DropdownDrilldownContext);
  const [triggerEl, setTriggerEl] = useState<unknown>(null);

  const onTriggerPointerDown = useEventCallback((event: PointerEvent) => {
    if (drilldown == null || open || event.button !== 0 || event.ctrlKey) {
      return;
    }
    drilldown.setOpeningPointerDownPos({
      x: event.clientX,
      y: event.clientY,
    });
    drilldown.syncTriggerSize();
  });

  useEffect(() => {
    if (
      Platform.OS !== `web` ||
      typeof HTMLElement === `undefined` ||
      !(triggerEl instanceof HTMLElement)
    ) {
      return;
    }
    triggerEl.addEventListener(`pointerdown`, onTriggerPointerDown, true);
    return () => {
      triggerEl.removeEventListener(`pointerdown`, onTriggerPointerDown, true);
    };
  }, [onTriggerPointerDown, triggerEl]);

  const composedRef = mergeRefs(ref, (node: unknown) => {
    setTriggerEl(node);
    drilldown?.setTriggerNode(node);
  });

  return (
    <DropdownMenuPrimitive.Trigger
      ref={composedRef}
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
  const item = (
    <Text.ClassContext.Provider
      value={`
        font-sans text-sm font-semibold text-fg select-none

        group-active:text-fg
      `}
    >
      <DropdownMenuPrimitive.Item
        className={cn(
          `
            group relative flex flex-row items-center gap-2 rounded p-2

            active:bg-fg/10

            sm:py-1.5

            web:cursor-default web:outline-none

            web:focus:bg-fg/10 web:focus:text-fg

            web:data-[disabled]:pointer-events-none
          `,
          variant === `destructive` &&
            `
              dark:active:bg-fg/20

              web:dark:focus:bg-fg/20

              dark-popover:active:bg-fg/20

              web:dark-popover:focus:bg-fg/20
            `,
          props.disabled && `opacity-50`,
          inset && `pl-8`,
          className,
        )}
        {...props}
      />
    </Text.ClassContext.Provider>
  );

  if (variant === `destructive`) {
    return (
      <ScopedVariables variables={{ "--color-fg": `var(--color-danger)` }}>
        {item}
      </ScopedVariables>
    );
  }

  return item;
}

function DropdownMenuCheckboxItem({
  className,
  children,
  asChild = false,
  indeterminate = false,
  leadingIcon,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem> & {
  children?: React.ReactNode;
  indeterminate?: boolean;
  leadingIcon?: IconName;
}) {
  // The primitive's web adapter does not forward disabled to its Pressable.
  const Component = asChild ? Slot : Pressable;
  return (
    <Text.ClassContext.Provider value="font-sans text-sm font-semibold text-fg select-none group-active:text-fg">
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
              group relative flex flex-row items-center gap-2 rounded

              active:bg-fg/10

              sm:py-1.5

              web:cursor-default web:outline-none

              web:focus:bg-fg/10 web:focus:text-fg

              web:data-[disabled]:pointer-events-none
            `,
            leadingIcon == null ? `py-2 pr-2 pl-8` : `p-2`,
            props.disabled && `opacity-50`,
            className,
          )}
        >
          {leadingIcon == null ? (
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
          ) : (
            <Icon
              icon={leadingIcon}
              tintColorClassName="accent-fg"
              size={16}
              className={`
                shrink-0

                web:pointer-events-none
              `}
            />
          )}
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
    <Text.ClassContext.Provider value="font-sans text-sm font-semibold text-fg select-none group-active:text-fg">
      <DropdownMenuPrimitive.RadioItem
        className={cn(
          `
            group relative flex flex-row items-center gap-2 rounded py-2 pr-2 pl-8

            active:bg-fg/10

            sm:py-1.5

            web:cursor-default web:outline-none

            web:focus:bg-fg/10 web:focus:text-fg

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
      className={cn(`-mx-3 my-1 h-px bg-border`, className)}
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
  const drilldown = use(DropdownDrilldownContext);
  // if (!value.triggerPosition) {
  //   return null;
  // }
  return (
    <Portal>
      <DropdownMenuPrimitive.RootContext.Provider value={value}>
        <DropdownDrilldownContext.Provider value={drilldown}>
          {children}
        </DropdownDrilldownContext.Provider>
      </DropdownMenuPrimitive.RootContext.Provider>
    </Portal>
  );
}

const EMPTY_DRILLDOWN_STACK: readonly DrilldownEntry[] = [];

export function DropdownMenu(
  props: PropsOf<typeof DropdownMenuPrimitive.Root> & {
    hideIfEmpty?: boolean;
    submenuPresentation?: DropdownMenuSubmenuPresentation;
  },
) {
  const {
    hideIfEmpty = true,
    submenuPresentation = `responsive`,
    onOpenChange,
    ...rootProps
  } = props;

  const windowDimensions = useWindowDimensions();
  const visualViewport = useVisualViewportSize();
  const viewportWidth = visualViewport?.width ?? windowDimensions.width;
  const isCompactViewport = viewportWidth < breakpoints.sm;
  const isDrilldown =
    submenuPresentation === `drilldown` ||
    (submenuPresentation === `responsive` &&
      (Platform.OS !== `web` || isCompactViewport));

  const [drilldownState, setDrilldownState] = useState<{
    stack: readonly DrilldownEntry[];
    direction: DrilldownDirection;
  }>({
    stack: [],
    direction: null,
  });
  const effectiveStack = isDrilldown
    ? drilldownState.stack
    : EMPTY_DRILLDOWN_STACK;
  const effectiveDirection = isDrilldown ? drilldownState.direction : null;
  const submenuHostName = `dropdown-submenu-${useId()}`;
  const triggerRefsRef = useRef<Map<string, unknown>>(new Map());
  const triggerNodeRef = useRef<unknown>(null);
  const [triggerSize, setTriggerSize] = useState<TriggerSize | null>(null);
  const openingPointerDownPosRef = useRef<{ x: number; y: number } | null>(
    null,
  );
  const onPointerDownOutsideBackdropRef = useRef<
    ((event: RadixWebPointerDownOutsideEvent) => void) | null
  >(null);
  const prevStackRef = useRef<readonly DrilldownEntry[]>(effectiveStack);

  function setTriggerNode(node: unknown) {
    triggerNodeRef.current = node;
  }

  function setOpeningPointerDownPos(pos: { x: number; y: number } | null) {
    openingPointerDownPosRef.current = pos;
  }

  function getOpeningPointerDownPos() {
    return openingPointerDownPosRef.current;
  }

  function setBackdropPointerDownOutside(
    handler: ((event: RadixWebPointerDownOutsideEvent) => void) | null,
  ) {
    onPointerDownOutsideBackdropRef.current = handler;
  }

  function handleBackdropPointerDownOutside(
    event: RadixWebPointerDownOutsideEvent,
  ) {
    onPointerDownOutsideBackdropRef.current?.(event);
  }

  function syncTriggerSize() {
    if (Platform.OS !== `web` || typeof HTMLElement === `undefined`) {
      return;
    }
    const node = triggerNodeRef.current;
    if (!(node instanceof HTMLElement)) {
      return;
    }
    const rect = node.getBoundingClientRect();
    setTriggerSize((prev) =>
      prev != null && prev.width === rect.width && prev.height === rect.height
        ? prev
        : { width: rect.width, height: rect.height },
    );
  }

  function resetSubmenu() {
    setDrilldownState((prev) =>
      prev.stack.length === 0 && prev.direction == null
        ? prev
        : { stack: [], direction: null },
    );
  }

  function pushSubmenu(entry: DrilldownEntry) {
    if (!isDrilldown) {
      return;
    }
    setDrilldownState((prev) => {
      if (prev.stack.some((item) => item.id === entry.id)) {
        return prev;
      }
      return {
        stack: [...prev.stack, entry],
        direction: `forward`,
      };
    });
  }

  function popSubmenu(expectedTopId?: string) {
    setDrilldownState((prev) => {
      if (prev.stack.length === 0) {
        return prev;
      }
      const top = prev.stack.at(-1);
      if (expectedTopId != null && top?.id !== expectedTopId) {
        return prev;
      }
      return {
        stack: prev.stack.slice(0, -1),
        direction: `backward`,
      };
    });
  }

  useEffect(() => {
    const prevStack = prevStackRef.current;
    const nextStack = effectiveStack;
    prevStackRef.current = nextStack;

    if (
      Platform.OS !== `web` ||
      effectiveDirection !== `backward` ||
      nextStack.length >= prevStack.length
    ) {
      return;
    }

    const poppedEntry = prevStack[nextStack.length];
    if (poppedEntry == null) {
      return;
    }
    const frameId = requestAnimationFrame(() => {
      const node = triggerRefsRef.current.get(poppedEntry.id);
      if (typeof HTMLElement !== `undefined` && node instanceof HTMLElement) {
        node.focus();
      }
    });
    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [effectiveDirection, effectiveStack]);

  if (hideIfEmpty && !dropdownMenuHasItems(props.children)) {
    return null;
  }

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      syncTriggerSize();
    } else {
      openingPointerDownPosRef.current = null;
      resetSubmenu();
    }
    onOpenChange?.(nextOpen);
  }

  return (
    <DropdownDrilldownContext.Provider
      value={{
        isDrilldown,
        isCompactViewport,
        submenuHostName,
        stack: effectiveStack,
        direction: effectiveDirection,
        triggerRefsRef,
        triggerSize,
        setTriggerNode,
        setOpeningPointerDownPos,
        getOpeningPointerDownPos,
        syncTriggerSize,
        setBackdropPointerDownOutside,
        handleBackdropPointerDownOutside,
        pushSubmenu,
        popSubmenu,
        resetSubmenu,
      }}
    >
      <DropdownMenuPrimitive.Root
        {...rootProps}
        onOpenChange={handleOpenChange}
      />
    </DropdownDrilldownContext.Provider>
  );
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

// oxlint-disable-next-line react/only-export-components -- Paired with DropdownMenu to keep @rn-primitives/dropdown-menu encapsulated.
export function useDropdownMenu() {
  const { open, onOpenChange } = DropdownMenuPrimitive.useRootContext();
  const close = useEventCallback(() => {
    onOpenChange(false);
  });
  return {
    open,
    setOpen: onOpenChange,
    close,
  };
}

function useDropdownMenuClose() {
  const { onOpenChange } = DropdownMenuPrimitive.useRootContext();
  return () => {
    onOpenChange(false);
  };
}

function useDropdownMenuSubmenu() {
  const drilldown = use(DropdownDrilldownContext);
  const goBack = use(DropdownSubCloseContext);
  const { onOpenChange } = DropdownMenuPrimitive.useRootContext();
  return {
    isDrilldown: drilldown?.isDrilldown ?? false,
    goBack: () => {
      goBack?.();
    },
    close: () => {
      onOpenChange(false);
    },
  };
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
DropdownMenu.Sub = DropdownMenuSub;
DropdownMenu.SubBackItem = DropdownMenuSubBackItem;
DropdownMenu.SubContent = DropdownMenuSubContent;
DropdownMenu.SubTrigger = DropdownMenuSubTrigger;
DropdownMenu.useClose = useDropdownMenuClose;
DropdownMenu.useSubmenu = useDropdownMenuSubmenu;
