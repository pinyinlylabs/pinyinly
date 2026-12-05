import type { HanziCharacter } from "@/data/model";
import type { TitledBoxTab } from "@/client/ui/TitledBox";
import { LibraryHanziCharacterDecompositionComponentsContent } from "./LibraryHanziCharacterDecompositionComponents";
import { LibraryHanziCharacterStrokesContent } from "./LibraryHanziCharacterStrokes";
import { LibraryTitledBox } from "./LibraryTitledBox";
import { useLibraryHanziCharacterDecompositionComponents } from "./hooks/useLibraryHanziCharacterDecompositionComponents";
import { useLibraryHanziCharacterStrokes } from "./hooks/useLibraryHanziCharacterStrokes";

export type LibraryHanziCharacterStructureTabId = `components` | `strokes`;

export function LibraryHanziCharacterStructure({
  hanzi,
}: {
  hanzi: HanziCharacter;
}) {
  const componentsData = useLibraryHanziCharacterDecompositionComponents(hanzi);
  const strokesData = useLibraryHanziCharacterStrokes(hanzi);

  const tabs: TitledBoxTab<LibraryHanziCharacterStructureTabId>[] = [];

  if (componentsData != null) {
    tabs.push({
      id: `components`,
      label: `Components`,
      standaloneTitle: `Character components`,
      content: (
        <LibraryHanziCharacterDecompositionComponentsContent
          hanzi={hanzi}
          {...componentsData}
        />
      ),
    });
  }

  if (strokesData != null) {
    tabs.push({
      id: `strokes`,
      label: `Strokes`,
      standaloneTitle: `Strokes`,
      content: (
        <LibraryHanziCharacterStrokesContent hanzi={hanzi} {...strokesData} />
      ),
    });
  }

  return <LibraryTitledBox title="Character breakdown" tabs={tabs} />;
}
