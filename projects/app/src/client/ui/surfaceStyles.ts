import { tv } from "tailwind-variants";

export const surfaceClass = tv({
  base: `rounded-xl bg-bg-high`,
  variants: {
    edge: {
      border: `border border-surface-border`,
      outline: `outline -outline-offset-1 outline-surface-border`,
      ring: `inset-ring inset-ring-surface-border`,
      none: ``,
    },
    interactive: {
      true: `
        hover:bg-fg/10

        dark:hover:bg-fg/5
      `,
      false: ``,
    },
  },
  defaultVariants: {
    edge: `border`,
    interactive: false,
  },
});
