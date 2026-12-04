import { View } from "@/client/ui/View";
import { tv } from "tailwind-variants";
import { Icon } from "./Icon";

export function CheckboxIndicator({
  checked,
  indeterminate = false,
  disabled = false,
}: {
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
}) {
  const state = indeterminate
    ? (`indeterminate` as const)
    : checked
      ? (`checked` as const)
      : (`unchecked` as const);

  return (
    <View className={checkboxBoxClass({ state, disabled })}>
      {indeterminate ? (
        <Icon icon="minus" size={12} tintColorClassName="accent-bg" />
      ) : checked ? (
        <Icon icon="check" size={12} tintColorClassName="accent-bg" />
      ) : null}
    </View>
  );
}

const checkboxBoxClass = tv({
  base: `size-4 shrink-0 items-center justify-center rounded-[4px] border`,
  variants: {
    state: {
      unchecked: `border-fg/35 bg-transparent`,
      checked: `border-blue bg-blue`,
      indeterminate: `border-blue bg-blue`,
    },
    disabled: {
      true: `opacity-50`,
    },
  },
});
