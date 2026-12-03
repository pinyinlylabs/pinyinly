import type { HanziText } from "@/data/model";
import type { PropsWithChildren } from "react";
import { useState } from "react";
import { Text } from "@/client/ui/Text";
import { cn } from "tailwind-variants";
import { LibraryHanziModal } from "./LibraryHanziModal";

export const HanziLink = ({
  hanzi,
  className,
  children,
}: PropsWithChildren<{
  hanzi: HanziText;
  className?: string;
}>) => {
  const [showLibrary, setShowLibrary] = useState(false);

  return (
    <>
      <Text
        className={cn(`pyly-ref`, className)}
        onPress={() => {
          setShowLibrary(true);
        }}
      >
        {children}
      </Text>
      {showLibrary ? (
        <LibraryHanziModal
          hanzi={hanzi}
          onDismiss={() => {
            setShowLibrary(false);
          }}
        />
      ) : null}
    </>
  );
};
