import { Suspense } from "@/client/ui/Suspense";
import type { HanziText } from "@/data/model";
import { devToolsSlowQuerySleepIfEnabled } from "@/util/devtools";
import { useLocalSearchParams } from "expo-router";
import { lazy } from "react";

export default function LibraryHanziPage() {
  const hanzi = useLocalSearchParams<`/library/[hanzi]`>().hanzi as HanziText;

  return (
    <Suspense fallback={null}>
      <LibraryHanziPageImpl hanzi={hanzi} />
    </Suspense>
  );
}

const LibraryHanziPageImpl = lazy(async () => {
  await devToolsSlowQuerySleepIfEnabled();

  const { LibraryHanziPageImpl } = await import(
    `../../../client/ui/LibraryHanziPageImpl`
  );
  return { default: LibraryHanziPageImpl };
});
