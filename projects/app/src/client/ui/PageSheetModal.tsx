import { PageSheetModalContext } from "@/client/ui/contexts";
import { useEventCallback } from "@/client/ui/hooks/useEventCallback";
import { KeyboardShortcutModalScope } from "@/client/ui/KeyboardShortcutProvider";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Modal, Platform, Pressable } from "react-native";
import { PortalProvider } from "react-native-teleport";
import {
  overlayBackdropClass,
  overlaySurfaceClass,
} from "@/client/ui/overlayStyles";
import { View } from "@/client/ui/View";
import Reanimated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { cn } from "tailwind-variants";
import { Suspense } from "./Suspense";
import { Theme } from "./Theme";

export type PageSheetChild = (options: { dismiss: () => void }) => ReactNode;

interface PageSheetModalProps {
  children: PageSheetChild;
  disableBackgroundDismiss?: boolean;
  webTopAligned?: boolean;
  onDismissRequest?: (dismiss: () => void) => void;
  /**
   * If `true`, the modal will be presented with a slower animation so it is not
   * as jarring.
   */
  passivePresentation?: boolean;
  onDismiss: () => void;
  /**
   * For development purposes only, this will disable the animations and
   * allow the modal to be rendered immediately.
   * This is useful for snapshot testing.
   */
  devUiSnapshotMode?: boolean;
  /**
   * What the Suspense boundary wrapping the child content should fallback to
   * rendering when there is suspense content.
   */
  suspenseFallback: ReactNode;
}

export const PageSheetModal = ({
  children,
  disableBackgroundDismiss = false,
  webTopAligned = false,
  onDismissRequest,
  onDismiss,
  passivePresentation = false,
  devUiSnapshotMode = false,
  suspenseFallback,
}: PageSheetModalProps) => {
  return (
    <KeyboardShortcutModalScope active={!devUiSnapshotMode}>
      <PageSheetModalImpl
        onDismiss={onDismiss}
        onDismissRequest={onDismissRequest}
        passivePresentation={passivePresentation}
        disableBackgroundDismiss={disableBackgroundDismiss}
        webTopAligned={webTopAligned}
        devUiSnapshotMode={devUiSnapshotMode}
      >
        {(api) => (
          <PageSheetModalContext.Provider value={api}>
            <Suspense fallback={suspenseFallback}>{children(api)}</Suspense>
          </PageSheetModalContext.Provider>
        )}
      </PageSheetModalImpl>
    </KeyboardShortcutModalScope>
  );
};

type ImplProps = Required<
  Omit<PageSheetModalProps, `suspenseFallback` | `onDismissRequest`>
> & {
  onDismissRequest?: (dismiss: () => void) => void;
};

const WebImpl = ({
  children,
  disableBackgroundDismiss,
  onDismissRequest,
  passivePresentation,
  onDismiss,
  devUiSnapshotMode,
  webTopAligned,
}: ImplProps) => {
  "use memo";

  // snapshot the value so that changes to it don't cause show/dismiss
  // animations to repeat.
  const [passivePresentationSnapshot] = useState(passivePresentation);
  const backgroundAnimation = useSharedValue(0);
  const contentAnimation = useSharedValue(0);
  const [dismissing, setDismissing] = useState(false);

  const api = {
    dismiss: () => {
      setDismissing(true);
    },
  };

  const requestDismiss = useEventCallback(() => {
    if (onDismissRequest != null) {
      onDismissRequest(api.dismiss);
      return;
    }
    api.dismiss();
  });

  useEffect(() => {
    if (dismissing) {
      backgroundAnimation.set(
        withTiming(
          0,
          {
            duration: 500,
            easing: Easing.inOut(Easing.quad),
          },
          () => {
            onDismiss();
          },
        ),
      );

      contentAnimation.set(
        withTiming(0, {
          duration: 150,
          easing: Easing.inOut(Easing.quad),
        }),
      );
    } else {
      backgroundAnimation.set(
        withTiming(1, {
          duration: passivePresentationSnapshot ? 500 : 250,
          easing: Easing.inOut(Easing.quad),
        }),
      );

      contentAnimation.set(
        withDelay(
          passivePresentationSnapshot ? 500 : 0,
          withSpring(1, {
            duration: passivePresentationSnapshot ? 500 : 250,
          }),
        ),
      );
    }
  }, [
    backgroundAnimation,
    contentAnimation,
    dismissing,
    onDismiss,
    passivePresentationSnapshot,
  ]);

  const animatedBackgroundStyle = useAnimatedStyle(() => {
    return {
      opacity: backgroundAnimation.get(),
    };
  });

  const animatedContentStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          translateY: interpolate(
            contentAnimation.get(),
            [0, 1],
            [20, 0],
            // Extrapolation.CLAMP,
          ),
        },
      ],
      opacity: interpolate(
        contentAnimation.get(),
        [0, 1],
        [0, 1],
        Extrapolation.CLAMP,
      ),
    };
  });

  const content = (
    <Reanimated.View
      className={cn(
        overlaySurfaceClass({ kind: `sheet` }),
        `
          w-full flex-1 overflow-hidden bg-bg

          sm:max-h-[80vh] sm:w-125 sm:flex-none
        `,
      )}
      style={[animatedContentStyle]}
    >
      {children(api)}
    </Reanimated.View>
  );

  return devUiSnapshotMode ? (
    <PortalProvider>
      <Theme theme="default">
        <View
          className={cn(
            overlayBackdropClass({ animated: false }),
            `
              size-full cursor-auto items-center px-4

              ${webTopAligned ? `justify-start pt-5 pb-4` : `justify-center py-4`}
            `,
          )}
        >
          {content}
        </View>
      </Theme>
    </PortalProvider>
  ) : (
    <Modal
      presentationStyle="fullScreen"
      transparent={true}
      pointerEvents={dismissing ? `none` : undefined}
      onRequestClose={requestDismiss}
    >
      <PortalProvider>
        <Theme theme="default">
          <View
            className={`
              absolute size-full items-center justify-start pt-5

              ${webTopAligned ? `sm:px-4 sm:pb-4` : `sm:justify-center sm:p-4`}
            `}
          >
            <Reanimated.View
              pointerEvents="none"
              className={cn(
                `pointer-events-none absolute inset-0`,
                overlayBackdropClass({ animated: false }),
              )}
              style={[animatedBackgroundStyle]}
            />
            {dismissing || disableBackgroundDismiss ? null : (
              <Pressable
                testID="page-sheet-modal-backdrop"
                tabIndex={-1}
                className="absolute inset-0 cursor-auto"
                onPress={requestDismiss}
              />
            )}
            {content}
          </View>
        </Theme>
      </PortalProvider>
    </Modal>
  );
};

const IosImpl = ({ onDismiss, onDismissRequest, children }: ImplProps) => {
  const api = useMemo(
    () => ({
      dismiss: onDismiss,
    }),
    [onDismiss],
  );

  const requestDismiss = useEventCallback(() => {
    if (onDismissRequest != null) {
      onDismissRequest(api.dismiss);
      return;
    }
    api.dismiss();
  });

  return (
    <Modal
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={requestDismiss}
    >
      <PortalProvider>
        <View
          className={
            // On iOS there is 72px of the page sheet content that is off the
            // bottom of the screen. Normally this meant that if there's a
            // `flex-1` view the bottom 72px of its content is cropped off.
            //
            // For debugging the background is set to purple, but this should
            // never be seen. If you see a purple line on iOS then this is the
            // cause and needs to be set more carefully.
            `
              flex-1 pb-18

              ${__DEV__ ? `bg-[purple]` : ``}
            `
          }
        >
          <View className={`flex-1 bg-bg`}>{children(api)}</View>
        </View>
      </PortalProvider>
    </Modal>
  );
};

const DefaultImpl = ({ children, onDismiss, onDismissRequest }: ImplProps) => {
  const api = useMemo(
    () => ({
      dismiss: onDismiss,
    }),
    [onDismiss],
  );

  const requestDismiss = useEventCallback(() => {
    if (onDismissRequest != null) {
      onDismissRequest(api.dismiss);
      return;
    }
    api.dismiss();
  });

  return (
    <Modal
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={requestDismiss}
    >
      <PortalProvider>
        <View className={`flex-1 bg-bg`}>{children(api)}</View>
      </PortalProvider>
    </Modal>
  );
};

const PageSheetModalImpl = Platform.select({
  web: WebImpl,
  ios: IosImpl,
  default: DefaultImpl,
});
