import { mergeProps, mergeRefs } from "@/client/react";
import { breakpoints } from "@/client/ui/breakpoints";
import { KeyboardShortcutModalContext } from "@/client/ui/contexts";
import { hapticImpactIfMobile } from "@/client/ui/hooks/hapticImpactIfMobile";
import { useEventCallback } from "@/client/ui/hooks/useEventCallback";
import { useVisualViewportSize } from "@/client/ui/hooks/useVisualViewportSize";
import { KeyboardShortcutModalScope } from "@/client/ui/KeyboardShortcutProvider";
import { NativeOnlyAnimatedView } from "@/client/ui/NativeOnlyAnimatedView";
import { Portal } from "@/client/ui/Portal";
import { Text } from "@/client/ui/Text";
import { Theme } from "@/client/ui/Theme";
import { View } from "@/client/ui/View";
import type { Placement } from "@floating-ui/react-native";
import { flip, offset, shift, useFloating } from "@floating-ui/react-native";
import type { PropsOf } from "@pinyinly/lib/types";
import type { PropsWithChildren, ReactElement, ReactNode } from "react";
import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  use,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { FadeIn, ReduceMotion } from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { cn } from "tailwind-variants";

export type PopoverPresentation = `responsive` | `popover` | `modal`;

interface PopoverContextValue {
  isOpen: boolean;
  isModalPresentation: boolean;
  viewportHeight: number;
  open: () => void;
  close: (options?: { restoreFocus?: boolean }) => void;
  toggle: () => void;
  contentId: string;
  setReference: ReturnType<typeof useFloating>[`refs`][`setReference`];
  setFloating: ReturnType<typeof useFloating>[`refs`][`setFloating`];
  floatingStyles: ReturnType<typeof useFloating>[`floatingStyles`];
  isInitializingPosition: boolean;
  setTriggerNode: (node: unknown) => void;
}

const PopoverContext = createContext<PopoverContextValue | null>(null);

function usePopoverContext() {
  const context = use(PopoverContext);
  if (context == null) {
    throw new Error(
      `Popover compound components must be used within a Popover`,
    );
  }
  return context;
}

export interface PopoverProps {
  children?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: Placement;
  sideOffset?: number;
  presentation?: PopoverPresentation;
}

function Popover({
  children,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  placement = `bottom-start`,
  sideOffset = 6,
  presentation = `responsive`,
}: PopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlledOpen ?? uncontrolledOpen;
  const contentId = useId();
  const triggerNodeRef = useRef<unknown>(null);

  const windowDimensions = useWindowDimensions();
  const visualViewport = useVisualViewportSize();
  const viewportWidth = visualViewport?.width ?? windowDimensions.width;
  const viewportHeight = visualViewport?.height ?? windowDimensions.height;
  const isModalPresentation =
    presentation === `modal` ||
    (presentation === `responsive` && viewportWidth < breakpoints.sm);

  const {
    refs: { setReference, setFloating },
    floatingStyles,
    update,
  } = useFloating({
    placement,
    sameScrollView: false,
    middleware: [
      offset(sideOffset),
      flip({ padding: 12 }),
      shift({ padding: 12 }),
    ],
  });

  function setOpen(next: boolean) {
    if (controlledOpen === undefined) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  }

  function open() {
    setOpen(true);
  }

  function close(options?: { restoreFocus?: boolean }) {
    setOpen(false);
    if (
      options?.restoreFocus === true &&
      Platform.OS === `web` &&
      typeof HTMLElement !== `undefined` &&
      triggerNodeRef.current instanceof HTMLElement
    ) {
      triggerNodeRef.current.focus();
    }
  }

  function toggle() {
    if (isOpen) {
      close();
    } else {
      open();
    }
  }

  function setTriggerNode(node: unknown) {
    triggerNodeRef.current = node;
  }

  useEffect(() => {
    if (!isOpen || isModalPresentation) {
      return;
    }

    update();

    if (Platform.OS !== `web` || typeof window === `undefined`) {
      return;
    }

    let rafId: number | null = null;
    const onReposition = () => {
      if (rafId != null) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(() => {
        rafId = null;
        update();
      });
    };

    window.addEventListener(`resize`, onReposition);
    window.addEventListener(`scroll`, onReposition, true);
    return () => {
      if (rafId != null) {
        cancelAnimationFrame(rafId);
      }
      window.removeEventListener(`resize`, onReposition);
      window.removeEventListener(`scroll`, onReposition, true);
    };
  }, [isOpen, isModalPresentation, update]);

  const handleEscapeClose = useEventCallback(() => {
    close({ restoreFocus: true });
  });

  useEffect(() => {
    if (!isOpen || Platform.OS !== `web` || typeof document === `undefined`) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== `Escape`) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      handleEscapeClose();
    };

    document.addEventListener(`keydown`, onKeyDown, true);
    return () => {
      document.removeEventListener(`keydown`, onKeyDown, true);
    };
  }, [isOpen, handleEscapeClose]);

  const isInitializingPosition =
    !isModalPresentation &&
    floatingStyles.left === 0 &&
    floatingStyles.top === 0;

  return (
    <PopoverContext.Provider
      value={{
        isOpen,
        isModalPresentation,
        viewportHeight,
        open,
        close,
        toggle,
        contentId,
        setReference,
        setFloating,
        floatingStyles,
        isInitializingPosition,
        setTriggerNode,
      }}
    >
      {children}
    </PopoverContext.Provider>
  );
}

export interface PopoverTriggerProps {
  asChild?: boolean;
  children?: ReactNode;
  className?: string;
}

type PopoverTriggerPressableProps = Omit<PropsOf<typeof Pressable>, `children`>;

type PopoverTriggerHandlerPropNames = `onPress` | `ref`;

type HasPopoverTriggerHandlerProps<TProps> =
  PopoverTriggerHandlerPropNames extends keyof TProps ? true : false;

type PopoverTriggerDefaultProps = PopoverTriggerProps &
  PopoverTriggerPressableProps & {
    asChild?: false;
  };

type PopoverTriggerAsChildProps<TChildProps extends object> =
  PopoverTriggerProps &
    PopoverTriggerPressableProps & {
      asChild: true;
      children: ReactElement<TChildProps> &
        (HasPopoverTriggerHandlerProps<TChildProps> extends true
          ? unknown
          : never);
    };

type PopoverTriggerImplProps = PopoverTriggerProps &
  PopoverTriggerPressableProps;

function PopoverTrigger(props: PopoverTriggerDefaultProps): ReactElement;
function PopoverTrigger<TChildProps extends object>(
  props: PopoverTriggerAsChildProps<TChildProps>,
): ReactElement;

function PopoverTrigger({
  asChild = false,
  children,
  className,
  ...pressableProps
}: PopoverTriggerImplProps) {
  const { isOpen, toggle, setReference, setTriggerNode } = usePopoverContext();

  const mergedTriggerRef = mergeRefs(setReference, setTriggerNode);

  const triggerProps: Omit<PropsOf<typeof Pressable>, `children`> = {
    ...pressableProps,
    ...(mergedTriggerRef == null ? {} : { ref: mergedTriggerRef }),
    "aria-expanded": isOpen,
    accessibilityState: {
      ...pressableProps.accessibilityState,
      expanded: isOpen,
    },
    onPress: (event) => {
      hapticImpactIfMobile();
      toggle();
      pressableProps.onPress?.(event);
    },
  };

  if (asChild) {
    const child = Children.only(children);

    if (!isValidElement(child)) {
      throw new Error(
        `Popover.Trigger with asChild expects a valid React element`,
      );
    }

    const childElement = child as ReactElement<
      Omit<PropsOf<typeof Pressable>, `children`> & { className?: string }
    >;

    return cloneElement(
      childElement,
      mergeProps(childElement.props, {
        ...triggerProps,
        className: cn(
          childElement.props.className,
          className,
          `web:select-none`,
        ),
      }),
    );
  }

  return (
    <Pressable {...triggerProps} className={cn(`web:select-none`, className)}>
      {children}
    </Pressable>
  );
}

export interface PopoverContentProps {
  children?: ReactNode;
  header?: ReactNode;
  className?: string;
  popoverClassName?: string;
  modalClassName?: string;
  contentContainerClassName?: string;
  accessibilityLabel?: string;
  testID?: string;
}

function OptionalKeyboardShortcutModalScope({
  active,
  children,
}: PropsWithChildren<{ active: boolean }>) {
  const modalContext = use(KeyboardShortcutModalContext);
  if (modalContext == null) {
    return <>{children}</>;
  }
  return (
    <KeyboardShortcutModalScope active={active}>
      {children}
    </KeyboardShortcutModalScope>
  );
}

function PopoverContent({
  children,
  header,
  className,
  popoverClassName,
  modalClassName,
  contentContainerClassName,
  accessibilityLabel,
  testID,
}: PopoverContentProps) {
  const {
    isOpen,
    isModalPresentation,
    viewportHeight,
    close,
    contentId,
    setFloating,
    floatingStyles,
    isInitializingPosition,
  } = usePopoverContext();
  const safeAreaInsets = use(SafeAreaInsetsContext) ?? {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  };

  if (!isOpen) {
    return null;
  }

  const availableModalHeight = Math.max(
    160,
    viewportHeight - safeAreaInsets.top - safeAreaInsets.bottom - 64,
  );
  const maxModalHeight = Math.min(
    Math.round(viewportHeight * 0.72),
    availableModalHeight,
  );
  const maxDesktopHeight = Math.max(
    200,
    Math.min(viewportHeight - 32, Math.round(viewportHeight * 0.65)),
  );

  const modalCard = (
    <NativeOnlyAnimatedView
      entering={FadeIn.duration(150).reduceMotion(ReduceMotion.System)}
      className="w-full max-w-[380px]"
    >
      <View
        nativeID={contentId}
        testID={testID}
        role="dialog"
        aria-modal={true}
        aria-label={accessibilityLabel}
        accessibilityLabel={accessibilityLabel}
        style={{ maxHeight: maxModalHeight }}
        className={cn(
          `
            relative z-10 w-full max-w-[380px] overflow-hidden rounded-3xl border border-fg/10
            bg-bg-high shadow-[0_24px_64px_rgba(0,0,0,0.45)]

            web:duration-150 web:animate-in web:fade-in-0 web:zoom-in-95
          `,
          className,
          modalClassName,
        )}
      >
        {header == null ? null : (
          <View className="shrink-0 px-5 pt-5 pb-3">{header}</View>
        )}
        <ScrollView
          className="
            min-h-0 shrink grow-0

            web:overscroll-contain
          "
          style={header == null ? { maxHeight: maxModalHeight } : undefined}
          contentContainerClassName={cn(
            header == null ? `gap-3 p-5` : `gap-3 px-5 pb-5`,
            contentContainerClassName,
          )}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </View>
    </NativeOnlyAnimatedView>
  );

  const modalOverlay = (
    <View
      pointerEvents="auto"
      className={
        Platform.OS === `web`
          ? `fixed inset-0 z-50 items-center justify-center`
          : `flex-1 items-center justify-center`
      }
      style={{
        paddingTop: safeAreaInsets.top + 32,
        paddingBottom: safeAreaInsets.bottom + 32,
        paddingLeft: safeAreaInsets.left + 24,
        paddingRight: safeAreaInsets.right + 24,
      }}
    >
      <Pressable
        testID="popover-backdrop"
        accessible={false}
        focusable={false}
        tabIndex={-1}
        className="
          absolute inset-0 bg-black/60

          web:duration-150 web:animate-in web:fade-in-0
        "
        onPress={(event) => {
          event.stopPropagation();
          close();
        }}
      />
      {modalCard}
    </View>
  );

  const desktopCard = (
    <View
      ref={setFloating}
      collapsable={false}
      nativeID={contentId}
      testID={testID}
      role="dialog"
      aria-modal={false}
      aria-label={accessibilityLabel}
      accessibilityLabel={accessibilityLabel}
      style={[floatingStyles, { maxHeight: maxDesktopHeight }]}
      className={cn(
        `
          z-50 w-80 max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-border
          bg-bg-high shadow-[0_12px_36px_rgba(0,0,0,0.2)]

          web:bg-bg-high/95 web:backdrop-blur-md web:duration-150 web:animate-in web:fade-in-0
          web:zoom-in-95
        `,
        isInitializingPosition ? `invisible` : `visible`,
        className,
        popoverClassName,
      )}
    >
      {header == null ? null : (
        <View className="shrink-0 px-4 pt-3.5 pb-2">{header}</View>
      )}
      <ScrollView
        className="
          min-h-0 shrink grow-0

          web:overscroll-contain
        "
        style={header == null ? { maxHeight: maxDesktopHeight } : undefined}
        contentContainerClassName={cn(
          header == null ? `gap-2 p-4` : `gap-2 px-4 pb-4`,
          contentContainerClassName,
        )}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </View>
  );

  const desktopOverlay = (
    <View
      className={Platform.OS === `web` ? `fixed inset-0 z-40` : `flex-1`}
      pointerEvents="box-none"
    >
      <Pressable
        testID="popover-backdrop"
        accessible={false}
        focusable={false}
        tabIndex={-1}
        className="absolute inset-0 cursor-default bg-transparent"
        onPress={(event) => {
          event.stopPropagation();
          close();
        }}
      />
      {desktopCard}
    </View>
  );

  const themedOverlay = (
    <OptionalKeyboardShortcutModalScope active={isOpen}>
      <Theme theme="default">
        <Theme theme="popover">
          <Text.ClassContext.Provider value="text-fg">
            {isModalPresentation ? modalOverlay : desktopOverlay}
          </Text.ClassContext.Provider>
        </Theme>
      </Theme>
    </OptionalKeyboardShortcutModalScope>
  );

  if (Platform.OS === `web`) {
    return <Portal>{themedOverlay}</Portal>;
  }

  return (
    <Modal
      transparent
      animationType={isModalPresentation ? `fade` : `none`}
      statusBarTranslucent
      visible={isOpen}
      onRequestClose={() => {
        close();
      }}
    >
      {themedOverlay}
    </Modal>
  );
}

Popover.Trigger = PopoverTrigger;
Popover.Content = PopoverContent;

export { Popover };
