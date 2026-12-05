import { LibraryHanziRouteScreen } from "@/client/ui/LibraryHanziRouteScreen";
import { normalizeRouteParam } from "@/client/ui/libraryRoutes";
import type { HanziText } from "@/data/model";
import { Redirect, useLocalSearchParams } from "expo-router";

export default function LibraryHanziPage() {
  const params = useLocalSearchParams<`/library/[hanzi]`>();
  const hanzi = normalizeRouteParam(params.hanzi) as HanziText | null;

  if (hanzi == null) {
    return <Redirect href="/library" />;
  }

  return <LibraryHanziRouteScreen hanzi={hanzi} meaningKey={null} />;
}
