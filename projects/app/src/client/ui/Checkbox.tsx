import { View } from "@/client/ui/View";
import { tv } from "tailwind-variants";
import { Icon } from "./Icon";

export function CheckboxIndicator({
  checked,
  indeterminate = false,
  disabled = false,
  size = `sm`,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  size?: `sm` | `md`;
}) {
  const state = indeterminate
    ? (`indeterminate` as const)
    : checked
      ? (`checked` as const)
      : (`unchecked` as const);
  const iconSize = size === `md` ? 16 : 12;

  return (
    <View className={checkboxBoxClass({ state, disabled, size })}>
      {indeterminate ? (
        <Icon icon="minus" size={iconSize} tintColorClassName="accent-bg" />
      ) : checked ? (
        <Icon icon="check" size={iconSize} tintColorClassName="accent-bg" />
      ) : null}
    </View>
  );
}

const checkboxBoxClass = tv({
  base: `shrink-0 items-center justify-center rounded-[4px] border`,
  variants: {
    size: {
      sm: `size-4`,
      md: `size-5`,
    },
    state: {
      unchecked: `border-fg/35 bg-transparent`,
      checked: `border-blue bg-blue`,
      indeterminate: `border-blue bg-blue`,
    },
    disabled: {
      true: `opacity-50`,
    },
  },
  defaultVariants: {
    size: `sm`,
  },
});
