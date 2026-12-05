import { CloseButton } from "@/client/ui/CloseButton";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { KeyboardShortcutModalScope } from "@/client/ui/KeyboardShortcutProvider";
import { RectButton } from "@/client/ui/RectButton";
import { Theme } from "@/client/ui/Theme";
import { View } from "@/client/ui/View";
import {
  KeyboardShortcutModalContext,
  KeyboardShortcutModalIdContext,
} from "@/client/ui/contexts";
import { useEventCallback } from "@/client/ui/hooks/useEventCallback";
import {
  overlayBackdropClass,
  overlaySurfaceClass,
} from "@/client/ui/overlayStyles";
import type { IsExhaustedRest } from "@pinyinly/lib/types";
import type { PropsWithChildren } from "react";
import { use, useEffect, useState } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { Platform, Pressable, ScrollView } from "react-native";
import { PortalProvider } from "react-native-teleport";
import { cn } from "tailwind-variants";

export function LibraryModalSheetFrame({
  onDismiss,
  devUiSnapshotMode = false,
  children,
}: PropsWithChildren<{
  onDismiss: () => void;
  devUiSnapshotMode?: boolean;
}>) {
  return (
    <KeyboardShortcutModalScope active={!devUiSnapshotMode}>
      <EscapeDismissEffect
        enabled={Platform.OS === `web` && !devUiSnapshotMode}
        onDismiss={onDismiss}
      />
      {Platform.OS === `web` ? (
        <WebSheetContainer
          onDismiss={onDismiss}
          devUiSnapshotMode={devUiSnapshotMode}
        >
          {children}
        </WebSheetContainer>
      ) : (
        <PortalProvider>
          <View className="flex-1 bg-bg">{children}</View>
        </PortalProvider>
      )}
    </KeyboardShortcutModalScope>
  );
}

function EscapeDismissEffect({
  enabled,
  onDismiss,
}: {
  enabled: boolean;
  onDismiss: () => void;
}) {
  const modalContext = use(KeyboardShortcutModalContext);
  const modalId = use(KeyboardShortcutModalIdContext);
  const isTopmostModal =
    modalContext == null ||
    modalId == null ||
    modalContext.modalStack.at(-1) === modalId;
  const handleDismiss = useEventCallback(onDismiss);

  useEffect(() => {
    if (!enabled || !isTopmostModal || typeof window === `undefined`) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== `Escape` || event.defaultPrevented) {
        return;
      }
      event.preventDefault();
      handleDismiss();
    };

    window.addEventListener(`keydown`, onKeyDown);
    return () => {
      window.removeEventListener(`keydown`, onKeyDown);
    };
  }, [enabled, handleDismiss, isTopmostModal]);

  return null;
}

function WebSheetContainer({
  onDismiss,
  devUiSnapshotMode,
  children,
}: PropsWithChildren<{
  onDismiss: () => void;
  devUiSnapshotMode: boolean;
}>) {
  const sheet = (
    <View
      className={cn(
        overlaySurfaceClass({ kind: `sheet` }),
        `
          w-full flex-1 overflow-hidden bg-bg

          sm:max-h-[80vh] sm:w-125 sm:flex-none
        `,
      )}
    >
      {children}
    </View>
  );

  if (devUiSnapshotMode) {
    return (
      <PortalProvider>
        <Theme theme="default">
          <View
            className={cn(
              overlayBackdropClass({ animated: false }),
              `size-full cursor-auto items-center justify-center p-4`,
            )}
          >
            {sheet}
          </View>
        </Theme>
      </PortalProvider>
    );
  }

  return (
    <PortalProvider>
      <Theme theme="default">
        <View
          className={`
            absolute size-full items-center justify-start pt-5

            sm:justify-center sm:p-4
          `}
        >
          <View
            pointerEvents="none"
            className={cn(
              `pointer-events-none absolute inset-0`,
              overlayBackdropClass({ animated: false }),
            )}
          />
          <Pressable
            testID="library-modal-backdrop"
            tabIndex={-1}
            className="absolute inset-0 cursor-auto"
            onPress={onDismiss}
          />
          {sheet}
        </View>
      </Theme>
    </PortalProvider>
  );
}

export function LibraryHanziModalScreenLayout({
  canGoBack,
  onGoBack,
  onDismiss,
  children,
}: PropsWithChildren<{
  canGoBack: boolean;
  onGoBack: () => void;
  onDismiss: () => void;
}>) {
  const [isHeaderBackgroundVisible, setIsHeaderBackgroundVisible] =
    useState(false);

  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const shouldShowBackground = event.nativeEvent.contentOffset.y > 8;
    setIsHeaderBackgroundVisible((prev) => {
      if (prev === shouldShowBackground) {
        return prev;
      }
      return shouldShowBackground;
    });
  }

  return (
    <HeaderProvider actionsSlotEnabled>
      <ScrollView
        onScroll={handleScroll}
        scrollEventThrottle={16}
        className="flex-1"
        contentContainerClassName="min-h-full pb-10"
      >
        <LibraryHanziModalHeader
          canGoBack={canGoBack}
          onGoBack={onGoBack}
          onDismiss={onDismiss}
          isBackgroundVisible={isHeaderBackgroundVisible}
        />

        <View className="pt-7 px-safe-or-4">{children}</View>
      </ScrollView>
    </HeaderProvider>
  );
}

export function LibraryHanziModalHeader({
  canGoBack,
  onGoBack,
  onDismiss,
  isBackgroundVisible,
  ...rest
}: {
  canGoBack: boolean;
  onGoBack: () => void;
  onDismiss: () => void;
  isBackgroundVisible: boolean;
}) {
  true satisfies IsExhaustedRest<typeof rest>;

  return (
    <View className="sticky top-0 z-10">
      <View className="sticky top-0 z-10 h-14 flex-row items-center px-4">
        {isBackgroundVisible ? (
          <View
            className={`
              pointer-events-none absolute -inset-x-2 top-0 -bottom-10 bg-bg/90
              [mask-image:linear-gradient(to_top,transparent,black_50%,black)] backdrop-blur-sm
            `}
          />
        ) : null}

        <View className="w-20 flex-row items-center justify-start gap-1">
          {canGoBack ? (
            <RectButton
              variant="bare"
              iconStart="chevron-left"
              iconSize={24}
              accessibilityLabel="Back"
              onPress={onGoBack}
              className="size-8 rounded-md p-0 text-fg-loud"
            />
          ) : null}
          <CloseButton onPress={onDismiss} />
        </View>

        <View className="flex-1 content-center items-center">
          <HeaderProvider.TitleText className="font-sans text-3xl text-fg-loud" />
        </View>

        <View className="w-20 flex-row items-center justify-end gap-1">
          <HeaderProvider.ActionsSlot />
        </View>
      </View>
    </View>
  );
}
