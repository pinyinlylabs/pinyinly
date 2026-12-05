import { formatBuildTimestampVersion, formatRelativeTime } from "@/util/date";
import { useEffect, useState } from "react";
import { Pressable } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { tv } from "tailwind-variants";
import { z } from "zod";

// oxlint-disable-next-line unicorn/prefer-top-level-await -- Zod's schema fallback, not a Promise.
const buildTimestampSchema = z.iso
  .datetime()
  .transform((timestamp): Date | null => new Date(timestamp))
  .catch(() => null);

export type BuildTimestampStampAlign = `start` | `end`;

export function BuildTimestampStamp({
  align = `end`,
}: {
  align?: BuildTimestampStampAlign;
}) {
  const [isShowingRelative, setIsShowingRelative] = useState(false);
  const timestamp = buildTimestampSchema.parse(
    process.env.EXPO_PUBLIC_BUILD_TIMESTAMP,
  );
  const hasTimestamp = timestamp !== null;

  useEffect(() => {
    if (!isShowingRelative || !hasTimestamp) {
      return;
    }

    const timeout = setTimeout(() => {
      setIsShowingRelative(false);
    }, 2000);
    return () => {
      clearTimeout(timeout);
    };
  }, [hasTimestamp, isShowingRelative]);

  if (timestamp === null) {
    return null;
  }

  const version = formatBuildTimestampVersion(timestamp);
  const relativeTime = formatRelativeTime(timestamp);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isShowingRelative ? relativeTime : version}
      accessibilityHint="Tap to show relative update time briefly."
      className={pressableClass({ align })}
      onPress={() => {
        setIsShowingRelative(true);
      }}
    >
      <View className={innerViewClass({ align })}>
        <Text
          accessible={false}
          className={`
            font-mono text-[10px] leading-4 text-fg/50 opacity-50 transition-opacity duration-300
            ease-in-out

            ${isShowingRelative ? `opacity-0` : `opacity-100`}
          `}
        >
          {version}
        </Text>
        <Text
          accessible={false}
          className={relativeTimeTextClass({
            align,
            isShowingRelative,
          })}
        >
          {relativeTime}
        </Text>
      </View>
    </Pressable>
  );
}

const pressableClass = tv({
  base: `
    mt-2 py-1

    web:cursor-default! web:outline-none

    web:focus:outline-none

    web:focus-visible:outline-none
  `,
  variants: {
    align: {
      start: `items-start px-4`,
      end: `items-end px-5`,
    },
  },
});

const innerViewClass = tv({
  base: `relative min-w-24`,
  variants: {
    align: {
      start: `items-start`,
      end: `items-end`,
    },
  },
});

const relativeTimeTextClass = tv({
  base: `
    absolute top-0 font-mono text-[10px] leading-4 text-fg/50 opacity-50 transition-opacity
    duration-300 ease-in-out
  `,
  variants: {
    align: {
      start: `left-0`,
      end: `right-0`,
    },
    isShowingRelative: {
      true: `opacity-100`,
      false: `opacity-0`,
    },
  },
});
