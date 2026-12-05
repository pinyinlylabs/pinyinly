import type { HanziText } from "@/data/model";
import { View } from "@/client/ui/View";
import { LibraryHanziBody } from "./LibraryHanziBody";

export function LibraryHanziPageImpl({
  hanzi,
  meaningKey = null,
}: {
  hanzi: HanziText;
  meaningKey?: string | null;
}) {
  return (
    <View
      className={`
        pt-3 pb-10

        sm:pt-0
      `}
    >
      <LibraryHanziBody hanzi={hanzi} meaningKey={meaningKey} />
    </View>
  );
}
