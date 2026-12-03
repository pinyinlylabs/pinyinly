import type { ComponentProps } from "react";
import { Text } from "@/client/ui/Text";
import { cn } from "tailwind-variants";

export function SectionTitle({
  children,
  className,
}: {
  children: ComponentProps<typeof Text>[`children`];
  className?: ComponentProps<typeof Text>[`className`];
}) {
  return (
    <Text className={cn(`pyly-body-subheading text-muted-fg`, className)}>
      {children}
    </Text>
  );
}
