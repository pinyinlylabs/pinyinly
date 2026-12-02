import type { HanziText } from "@/data/model";
import { HskLozengeWithTooltip } from "./HskLozengeWithTooltip";
import { useLibraryHanziHskEntries } from "./hooks/useLibraryHanziHskEntries";

export function LibraryHanziHskLozenges({ hanzi }: { hanzi: HanziText }) {
  const entries = useLibraryHanziHskEntries(hanzi);

  return <HskLozengeWithTooltip entries={entries} />;
}
