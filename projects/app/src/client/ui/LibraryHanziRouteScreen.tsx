import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { Suspense } from "@/client/ui/Suspense";
import type { HanziText } from "@/data/model";
import { devToolsSlowQuerySleepIfEnabled } from "@/util/devtools";
import { lazy } from "react";

export function LibraryHanziRouteScreen({
  hanzi,
  meaningKey = null,
}: {
  hanzi: HanziText;
  meaningKey?: string | null;
}) {
  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/library">
          Library
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>

      <Suspense fallback={null}>
        <LibraryHanziPageImpl hanzi={hanzi} meaningKey={meaningKey} />
      </Suspense>
    </>
  );
}

const LibraryHanziPageImpl = lazy(async () => {
  await devToolsSlowQuerySleepIfEnabled();

  const { LibraryHanziPageImpl } = await import(`./LibraryHanziPageImpl`);
  return { default: LibraryHanziPageImpl };
});
