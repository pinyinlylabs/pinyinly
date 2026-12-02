import { overlayBackdropClass } from "@/client/ui/overlayStyles";
import type { GestureResponderEvent } from "react-native";
import { Pressable } from "react-native";
import { cn } from "tailwind-variants";

export interface OverlayBackdropProps {
  onPress?: (event: GestureResponderEvent) => void;
  animated?: boolean;
  className?: string;
  testID?: string;
}

export function OverlayBackdrop({
  onPress,
  animated = true,
  className,
  testID,
}: OverlayBackdropProps) {
  return (
    <Pressable
      testID={testID}
      accessible={false}
      focusable={false}
      tabIndex={-1}
      className={cn(
        overlayBackdropClass({ animated }),
        `absolute inset-0 cursor-default`,
        className,
      )}
      onPress={(event) => {
        if (onPress == null) {
          return;
        }
        event.stopPropagation();
        onPress(event);
      }}
    />
  );
}
