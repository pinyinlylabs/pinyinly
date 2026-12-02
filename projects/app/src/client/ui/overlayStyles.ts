import { tv } from "tailwind-variants";

export const overlayBackdropClass = tv({
  variants: {
    visible: {
      true: `bg-backdrop`,
      false: `pointer-events-none bg-transparent`,
    },
    animated: {
      true: ``,
      false: ``,
    },
  },
  compoundVariants: [
    {
      visible: true,
      animated: true,
      class: `web:duration-150 web:animate-in web:fade-in-0`,
    },
  ],
  defaultVariants: {
    visible: true,
    animated: true,
  },
});

export const overlaySurfaceClass = tv({
  base: `shadow-overlay`,
  variants: {
    kind: {
      floating: `rounded-overlay`,
      modal: `
        rounded-overlay-mobile

        sm:rounded-overlay
      `,
      sheet: `
        rounded-t-overlay-mobile

        sm:rounded-overlay
      `,
    },
  },
  defaultVariants: {
    kind: `floating`,
  },
});
