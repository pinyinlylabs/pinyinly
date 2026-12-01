import { cn } from "tailwind-variants";
import { RectButton } from "./RectButton";

export const CloseButton = ({
  onPress,
  className,
  accessibilityLabel = `Close`,
  disabled,
}: {
  onPress: () => void;
  className?: string;
  accessibilityLabel?: string;
  disabled?: boolean;
}) => {
  return (
    <RectButton
      variant="bare"
      iconStart="close"
      iconSize={32}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      className={cn(`size-8 rounded-md p-0 text-fg-loud`, className)}
    />
  );
};
