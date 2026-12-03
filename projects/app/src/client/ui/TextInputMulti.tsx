import { mergeRefs } from "@/client/react";
import type { PropsOf } from "@pinyinly/lib/types";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { TextInputInstance } from "react-native";
import { TextInput } from "react-native";
import { cn, tv } from "tailwind-variants";
import { surfaceClass } from "./surfaceStyles";
import type { TextInputVariant } from "./TextInputSingle";

interface TextInputMultiProps extends Omit<
  PropsOf<typeof TextInput>,
  // make `placeholder` mandatory (encourage a11y)
  `placeholder` | `multiline` | `textAlignVertical`
> {
  disabled?: boolean;
  placeholder: string | undefined;
  autoResizeMinHeight?: number;
  variant?: TextInputVariant;
}

export function TextInputMulti({
  variant = `flat`,
  ref,
  ...props
}: TextInputMultiProps) {
  const inputRef = useRef<TextInputInstance>(null);
  const autoResizeMinHeight = props.autoResizeMinHeight ?? 60;
  const isEditable = props.editable !== false && props.disabled !== true;

  const adjustHeight = useCallback(() => {
    if (typeof window === `undefined`) {
      return;
    }

    const element = inputRef.current as HTMLTextAreaElement | null;
    if (!element || element.tagName !== `TEXTAREA`) {
      return;
    }

    element.style.height = `auto`;
    element.style.height = `${Math.max(element.scrollHeight, autoResizeMinHeight)}px`;
  }, [autoResizeMinHeight]);

  // On web, auto-resize the textarea to fit content
  useEffect(() => {
    if (typeof window === `undefined`) {
      return;
    } // Skip on native

    const element = inputRef.current as HTMLTextAreaElement | null;
    if (!element) {
      return;
    } // Not a textarea

    const textarea = element;
    if (textarea.tagName !== `TEXTAREA`) {
      return;
    }

    adjustHeight();
    textarea.addEventListener(`input`, adjustHeight);
    return () => {
      textarea.removeEventListener(`input`, adjustHeight);
    };
  }, [adjustHeight]);

  useLayoutEffect(() => {
    adjustHeight();
  }, [adjustHeight, props.value]);

  return (
    <TextInput
      {...props}
      ref={mergeRefs(ref, inputRef)}
      multiline
      // @ts-expect-error `dataSet` is a react-native-web-specific prop.
      dataSet={{
        // Disable the 1Password button in inputs.
        "1p-ignore": `true`,
      }}
      style={[props.style, { overflow: `visible` }]}
      className={cn(
        variant === `flat` && surfaceClass({ edge: `ring` }),
        inputClass({
          textAlign: props.textAlign,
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
  base: `accent-muted-fg`,
  variants: {
    variant: {
      bare: `accent-muted-fg`,
      flat: `accent-fg-bg30`,
    },
  },
});

const inputClass = tv({
  base: `
    resize-none

    web:block
  `,
  variants: {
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
      class: `
        focus:inset-ring-2 focus:inset-ring-blue

        dark:focus:bg-bg
      `,
    },
  ],
});
