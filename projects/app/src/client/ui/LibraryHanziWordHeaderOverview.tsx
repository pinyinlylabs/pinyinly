import type { HanziText, HanziWord, Skill, SrsStateType } from "@/data/model";
import type { IsExhaustedRest } from "@pinyinly/lib/types";
import { LibraryHanziMeaningsPanel } from "./LibraryHanziMeaningsPanel";
import { LibraryHanziHskLozenges } from "./LibraryHanziHskLozenges";
import { LibraryHanziHeaderOverview } from "./LibraryHanziHeaderOverview";

export function LibraryHanziWordHeaderOverview({
  hanzi,
  studyHanziWord,
  onHanziWordSelected,
  skillSrsStates,
  onModalDismiss,
  ...rest
}: {
  hanzi: HanziText;
  studyHanziWord: HanziWord | null;
  onHanziWordSelected: (hanziWord: HanziWord | null) => void;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
  onModalDismiss?: () => void;
}) {
  true satisfies IsExhaustedRest<typeof rest>;

  return (
    <LibraryHanziHeaderOverview
      hanzi={hanzi}
      onModalDismiss={onModalDismiss}
      topLozenges={<LibraryHanziHskLozenges hanzi={hanzi} />}
    >
      <LibraryHanziMeaningsPanel
        hanzi={hanzi}
        selectedHanziWord={studyHanziWord}
        onHanziWordSelected={onHanziWordSelected}
        skillSrsStates={skillSrsStates}
      />
    </LibraryHanziHeaderOverview>
  );
}
