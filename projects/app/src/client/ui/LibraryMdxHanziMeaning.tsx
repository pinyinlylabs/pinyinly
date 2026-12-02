import { libraryPayloadQuery } from "@/client/query";
import type { HanziText } from "@/data/model";
import { useQuery } from "@tanstack/react-query";
import { MdastContent } from "./MdastContent";

export function LibraryMdxHanziMeaning({ hanzi }: { hanzi: HanziText }) {
  const { data: libraryPayload } = useQuery(libraryPayloadQuery(hanzi));

  return libraryPayload?.mdast == null ? null : (
    <MdastContent root={libraryPayload.mdast} />
  );
}
