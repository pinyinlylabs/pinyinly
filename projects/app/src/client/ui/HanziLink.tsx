import type { HanziText } from "@/data/model";
import type { PropsWithChildren } from "react";
import { useState } from "react";
import { Text } from "@/client/ui/Text";
import { LibraryHanziModal } from "./LibraryHanziModal";

export const HanziLink = ({
  hanzi,
  children,
}: PropsWithChildren<{
  hanzi: HanziText;
}>) => {
  const [showLibrary, setShowLibrary] = useState(false);

  return (
    <>
      <Text
        className="pyly-ref"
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
