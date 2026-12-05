import { Suspense } from "@/client/ui/Suspense";
import { normalizeRouteParam } from "@/client/ui/libraryRoutes";
import type { HanziText } from "@/data/model";
import { devToolsSlowQuerySleepIfEnabled } from "@/util/devtools";
import { Redirect, useLocalSearchParams } from "expo-router";
import { lazy } from "react";

export default function ModalLibraryHanziMeaningPage() {
  const params = useLocalSearchParams<`/modal/library/[hanzi]/[meaningKey]`>();
  const hanzi = normalizeRouteParam(params.hanzi) as HanziText | null;
  const meaningKey = normalizeRouteParam(params.meaningKey);

  if (hanzi == null) {
    return <Redirect href="/library" />;
  }

  return (
    <Suspense fallback={null}>
      <LibraryHanziBody hanzi={hanzi} meaningKey={meaningKey} />
    </Suspense>
  );
}

const LibraryHanziBody = lazy(async () => {
  await devToolsSlowQuerySleepIfEnabled();

  const { LibraryHanziBody } = await import(
    `../../../../client/ui/LibraryHanziBody`
  );
  return { default: LibraryHanziBody };
});
