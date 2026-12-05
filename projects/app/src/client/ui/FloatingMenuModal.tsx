import { mergeProps } from "@/client/react";
import { KeyboardShortcutModalScope } from "@/client/ui/KeyboardShortcutProvider";
import { OverlayBackdrop } from "@/client/ui/OverlayBackdrop";
import { Theme } from "@/client/ui/Theme";
import { flip, offset, shift, useFloating } from "@floating-ui/react-native";
import { cloneElement, useState } from "react";
import type { ReactElement, RefAttributes } from "react";
import { Modal } from "react-native";
import { View } from "@/client/ui/View";
import type { PressableProps } from "react-native";

const gap = 8;

export interface FloatingMenuModalMenuProps {
  /** Allow the menu to close the floating menu. */
  onRequestClose?: () => void;
}

export function FloatingMenuModal(props: {
  menu: ReactElement<FloatingMenuModalMenuProps>;
  children: ReactElement<
    Pick<PressableProps, `onTouchEnd` | `onPress`> & RefAttributes<View>
  >;
}) {
  const {
    refs: { setReference, setFloating },
    floatingStyles,
  } = useFloating({
    placement: `top`,
    sameScrollView: false,
    middleware: [shift({ padding: gap }), flip({ padding: gap }), offset(gap)],
  });
  const [isOpen, setIsOpen] = useState(false);

  // To avoid flash of floating ui content at top. If the position is zero hide
  // the floating element. This happens because measure is async and it takes few
  // milliseconds to calculate the positions.
  const isInitializing = floatingStyles.left === 0 && floatingStyles.top === 0;

  const toggleOpen = () => {
    setIsOpen((isOpen) => !isOpen);
  };

  const handleDismiss = () => {
    setIsOpen(false);
  };

  return (
    <>
      {/* Cloning the trigger children to enhance it with ref and event handler */}
      {cloneElement(
        props.children,
        mergeProps(props.children.props, {
          ref: setReference,
          // for Desktop
          onPress: toggleOpen,
          // for Mobile
          onTouchEnd: toggleOpen,
        }),
      )}
      <Modal
        collapsable={false}
        transparent
        animationType="fade"
        visible={isOpen}
        onRequestClose={handleDismiss}
      >
        <Theme theme="default">
          <Theme theme="popover">
            <View className="flex-1">
              <OverlayBackdrop
                testID="tooltip-modal-backdrop"
                onPress={handleDismiss}
              />
              <View
                ref={setFloating}
                collapsable={false}
                style={floatingStyles}
                className={isInitializing ? `invisible` : undefined}
              >
                <KeyboardShortcutModalScope active={isOpen}>
                  {cloneElement(
                    props.menu,
                    mergeProps(props.menu.props, {
                      onRequestClose: handleDismiss,
                    }),
                  )}
                </KeyboardShortcutModalScope>
              </View>
            </View>
          </Theme>
        </Theme>
      </Modal>
    </>
  );
}
