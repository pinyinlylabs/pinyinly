import type { PropsOf } from "@pinyinly/lib/types";
import { Text } from "@/client/ui/Text";
import {
  pinyinUnitNumericToDiacritic,
  splitPinyinUnitTone,
} from "@/data/pinyin";
import { tv } from "tailwind-variants";
import { RectButton } from "./RectButton";

interface PinyinOptionButtonProps extends Omit<
  PropsOf<typeof RectButton>,
  `variant` | `children` | `onPress` | `color`
> {
  active?: boolean;
  pinyin: string;
  shortcutKey: string;
  onPress?: (pinyin: string) => void;
}

export function PinyinOptionButton({
  active = false,
  pinyin,
  shortcutKey,
  onPress,
  ...props
}: PinyinOptionButtonProps) {
  const showActive =
    active &&
    splitPinyinUnitTone(pinyinUnitNumericToDiacritic(pinyin)).tone !== 5;

  return (
    <RectButton
      {...props}
      color={showActive ? `cyan` : undefined}
      onPress={() => {
        onPress?.(pinyin);
      }}
      active={showActive}
      variant="option"
      preventPressFocus
    >
      <Text className={pinyinTextClass({ active: showActive })}>{pinyin}</Text>
      {` `}
      <Text className={shortcutKeyTextClass({ active: showActive })}>
        {shortcutKey}
      </Text>
    </RectButton>
  );
}

const pinyinTextClass = tv({
  base: `font-sans text-base/snug font-medium`,
  variants: {
    active: {
      true: `
        text-cyan-800

        dark:text-fg
      `,
      false: ``,
    },
  },
});

const shortcutKeyTextClass = tv({
  base: `font-sans text-sm/snug`,
  variants: {
    active: {
      true: `
        text-cyan-800/65

        dark:text-fg/50
      `,
      false: `text-fg/50`,
    },
  },
});
