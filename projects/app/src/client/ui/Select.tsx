// oxlint-disable import/namespace -- See https://github.com/oxc-project/oxc/issues/13258#issuecomment-4582968867
import * as SelectPrimitive from "@rn-primitives/select";
import { hapticImpactIfMobile } from "@/client/ui/hooks/hapticImpactIfMobile";
import { useRadixWebBackdropDismiss } from "@/client/ui/hooks/useRadixWebBackdropDismiss";
import { Icon } from "@/client/ui/Icon";
import { NativeOnlyAnimatedView } from "@/client/ui/NativeOnlyAnimatedView";
import {
  overlayBackdropClass,
  overlaySurfaceClass,
} from "@/client/ui/overlayStyles";
import { Portal } from "@/client/ui/Portal";
import { Text } from "@/client/ui/Text";
import { Theme } from "@/client/ui/Theme";
import { View } from "@/client/ui/View";
import { cn } from "tailwind-variants";
import { Fragment } from "react";
import { Platform, StyleSheet } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { FadeIn, ReduceMotion } from "react-native-reanimated";
import { FullWindowOverlay as RNFullWindowOverlay } from "react-native-screens";

export interface SelectOption<Value extends string = string> {
  value: Value;
  label: string;
}

export interface SelectProps<Value extends string> {
  options: readonly SelectOption<Value>[];
  value?: Value;
  onValueChange: (value: Value) => void;
  placeholder: string;
  accessibilityLabel: string;
  disabled?: boolean;
  className?: string;
}

export function Select<Value extends string>({
  options,
  value,
  onValueChange,
  placeholder,
  accessibilityLabel,
  disabled,
  className,
}: SelectProps<Value>) {
  const selectedOption = options.find((option) => option.value === value);

  return (
    <SelectPrimitive.Root
      value={selectedOption}
      disabled={disabled}
      onValueChange={(option) => {
        if (option == null) {
          return;
        }
        const selected = options.find(
          (candidate) => candidate.value === option.value,
        );
        if (selected == null) {
          throw new Error(`Unknown Select option "${option.value}"`);
        }
        onValueChange(selected.value);
      }}
    >
      <SelectPrimitive.Trigger
        accessibilityLabel={accessibilityLabel}
        className={cn(
          `
            h-10 min-w-40 flex-row items-center justify-between gap-2 rounded-xl bg-fg/6 px-3 py-2
            outline-transparent

            hover:bg-fg/10

            focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue/50

            dark:bg-fg/8

            dark:hover:bg-fg/14

            web:cursor-pointer web:transition-colors

            web:data-[state=open]:bg-fg/10

            dark:web:data-[state=open]:bg-fg/14
          `,
          disabled && `opacity-50`,
          className,
        )}
        disabled={disabled}
        onPressIn={hapticImpactIfMobile}
      >
        <SelectPrimitive.Value
          className="font-sans text-sm font-semibold text-fg"
          placeholder={placeholder}
        />
        <SelectTriggerChevron />
      </SelectPrimitive.Trigger>
      <SelectOverlayContent options={options} />
    </SelectPrimitive.Root>
  );
}

function SelectOverlayContent<Value extends string>({
  options,
}: {
  options: readonly SelectOption<Value>[];
}) {
  const { open, onOpenChange } = SelectPrimitive.useRootContext();
  const backdropDismiss = useRadixWebBackdropDismiss({
    open,
    onDismiss: () => {
      onOpenChange(false);
    },
  });

  if (Platform.OS !== `web` && !open) {
    return null;
  }

  return (
    <Theme theme="default">
      <Portal>
        <FullWindowOverlay>
          <SelectPrimitive.Overlay
            ref={
              Platform.OS === `web` ? backdropDismiss.setBackdropRef : undefined
            }
            style={Platform.select<StyleProp<ViewStyle>>({
              web: undefined,
              native: StyleSheet.absoluteFill,
            })}
            className={cn(
              `web:fixed web:inset-0 web:z-40`,
              open &&
                `web:pointer-events-auto web:cursor-default web:touch-none`,
              overlayBackdropClass({ visible: open }),
            )}
            asChild={Platform.OS !== `web`}
          >
            <NativeOnlyAnimatedView
              entering={FadeIn.reduceMotion(ReduceMotion.System)}
              as="Pressable"
              className="flex-1"
            >
              <Theme theme="popover">
                <Text.ClassContext.Provider value="text-fg">
                  <SelectPrimitive.Content
                    className={cn(
                      overlaySurfaceClass({ kind: `floating` }),
                      `
                        min-w-40 bg-bg-high p-2

                        web:z-50 web:max-h-60 web:cursor-default web:bg-bg-high/80
                        web:backdrop-blur-md web:animate-in web:fade-in-0 web:zoom-in-95
                      `,
                    )}
                    sideOffset={4}
                    onPointerDownOutside={backdropDismiss.onPointerDownOutside}
                  >
                    <SelectPrimitive.Viewport className="gap-1">
                      {options.map((option) => (
                        <SelectPrimitive.Item
                          key={option.value}
                          value={option.value}
                          label={option.label}
                          className={`
                            group relative min-h-10 flex-row items-center gap-2 rounded py-2 pr-2
                            pl-8

                            active:bg-fg/10

                            web:cursor-pointer web:outline-none

                            web:focus:bg-fg/10 web:focus:text-fg

                            web:data-[disabled]:pointer-events-none
                          `}
                        >
                          <View
                            className="
                              absolute top-0 bottom-0 left-2 flex w-4 items-center justify-center
                            "
                          >
                            <SelectPrimitive.ItemIndicator>
                              <Icon
                                icon="check"
                                tintColorClassName="accent-fg"
                                size={16}
                                className="web:pointer-events-none"
                              />
                            </SelectPrimitive.ItemIndicator>
                          </View>
                          <SelectPrimitive.ItemText className="font-sans text-sm font-semibold text-fg" />
                        </SelectPrimitive.Item>
                      ))}
                    </SelectPrimitive.Viewport>
                  </SelectPrimitive.Content>
                </Text.ClassContext.Provider>
              </Theme>
            </NativeOnlyAnimatedView>
          </SelectPrimitive.Overlay>
        </FullWindowOverlay>
      </Portal>
    </Theme>
  );
}

function SelectTriggerChevron() {
  const { open } = SelectPrimitive.useRootContext();

  return (
    <View
      className={cn(
        `relative size-4 shrink-0 transition-transform`,
        open && `rotate-180`,
      )}
    >
      <Icon
        icon="chevron-down"
        size={16}
        tintColorClassName="accent-muted-fg"
      />
    </View>
  );
}

const FullWindowOverlay =
  Platform.OS === `ios` ? RNFullWindowOverlay : Fragment;
