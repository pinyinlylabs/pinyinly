import { hanziSvgPathsQuery, libraryPayloadQuery } from "@/client/query";
import type { HanziCharacter, HanziStrokeType } from "@/data/model";
import { parseHanziStrokeTypes } from "@/util/strokeType";
import { useQuery } from "@tanstack/react-query";

export interface LibraryHanziCharacterStrokesData {
  strokeTypes: readonly HanziStrokeType[];
  strokePaths: string[];
  medianPaths: string[] | undefined;
}

export function useLibraryHanziCharacterStrokes(
  hanzi: HanziCharacter,
): LibraryHanziCharacterStrokesData | null {
  const { data: libraryPayload } = useQuery(libraryPayloadQuery(hanzi));
  const { data: strokesData } = useQuery(hanziSvgPathsQuery(hanzi));

  const strokeTypesSpec = libraryPayload?.strokeTypes;
  const strokePaths = strokesData?.strokes;

  if (
    strokeTypesSpec == null ||
    strokePaths == null ||
    strokePaths.length === 0
  ) {
    return null;
  }

  const strokeTypes = parseHanziStrokeTypes(strokeTypesSpec);
  if (strokeTypes.length !== strokePaths.length) {
    return null;
  }

  return {
    strokeTypes,
    strokePaths,
    medianPaths: strokesData?.medians,
  };
}
