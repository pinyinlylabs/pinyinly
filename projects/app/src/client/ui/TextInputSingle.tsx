import { mergeRefs } from "@/client/react";
import type { PropsOf } from "@pinyinly/lib/types";
import { TextInput } from "react-native";
import { cn, tv } from "tailwind-variants";
import { useAutoFocusRef } from "./hooks/useAutoFocusRef";
import { surfaceClass } from "./surfaceStyles";

export type TextInputVariant = `bare` | `flat`;

interface TextInputSingleProps extends Omit<
  PropsOf<typeof TextInput>,
  // make `placeholder` mandatory (encourage a11y)
  | `placeholder`
  // exclude multiline props since this is a single-line input
  | `multiline`
  | `numberOfLines`
  // excluded so the JSDoc can be redefined
  | `autoFocus`
> {
  /**
   * Controls whether the input can be edited.
   * If undefined, it is derived from `disabled`.
   */
  editable?: boolean;
  disabled?: boolean;
  placeholder: string | undefined;
  variant?: TextInputVariant;
  /**
   * @warning this does not work on mobile Safari, inputs must be focused
   * manually by the user.
   */
  autoFocus?: boolean | undefined;
}

export function TextInputSingle({
  variant = `flat`,
  disabled = false,
  editable,
  ...props
}: TextInputSingleProps) {
  const autoFocusRef = useAutoFocusRef(props.autoFocus);
  const ref = mergeRefs(props.ref, autoFocusRef);
  const isEditable = editable ?? !disabled;

  return (
    <TextInput
      {...props}
      ref={ref}
      editable={isEditable}
      // @ts-expect-error `disabled` and `dataSet` are react-native-web-specific props.
      disabled={!isEditable}
      dataSet={{
        // Disable the 1Password button in inputs.
        "1p-ignore": `true`,
      }}
      className={cn(
        variant === `flat` && surfaceClass({ edge: `ring` }),
        inputClass({
          textAlign: props.textAlign,
          disabled,
          editable: isEditable,
          className: props.className,
          variant,
        }),
      )}
      placeholderTextColorClassName={inputPlaceholderTextColorClass({
        variant,
      })}
    />
  );
}

const inputPlaceholderTextColorClass = tv({
  variants: {
    variant: {
      bare: `accent-muted-fg`,
      flat: `accent-fg-bg30`,
    },
  },
});

const inputClass = tv({
  base: ``,
  variants: {
    disabled: {
      true: `web:opacity-40 web:select-none`,
      false: `web:disabled:opacity-100 web:disabled:select-none`,
    },
    editable: {
      true: ``,
      false: ``,
    },
    textAlign: {
      left: `text-left`,
      center: `text-center`,
      right: `text-right`,
      start: `text-start`,
      end: `text-end`,
    },
    variant: {
      bare: `font-sans text-fg outline-none`,
      flat: `px-4 py-3 pyly-body-input outline-none`,
    },
  },
  compoundVariants: [
    {
      variant: `flat`,
      editable: true,
      class: `focus:bg-bg-focus focus:inset-ring-2 focus:inset-ring-blue`,
    },
  ],
});
