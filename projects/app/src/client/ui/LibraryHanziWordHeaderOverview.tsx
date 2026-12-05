import type { HanziText, HanziWord, Skill, SrsStateType } from "@/data/model";
import { meaningKeyFromHanziWord } from "@/dictionary";
import type { IsExhaustedRest } from "@pinyinly/lib/types";
import { LibraryHanziMeaningsPanel } from "./LibraryHanziMeaningsPanel";
import { LibraryHanziHskLozenges } from "./LibraryHanziHskLozenges";
import { LibraryHanziHeaderOverview } from "./LibraryHanziHeaderOverview";

export function LibraryHanziWordHeaderOverview({
  hanzi,
  studyHanziWord,
  onHanziWordSelected,
  skillSrsStates,
  ...rest
}: {
  hanzi: HanziText;
  studyHanziWord: HanziWord | null;
  onHanziWordSelected?: (hanziWord: HanziWord) => void;
  skillSrsStates: ReadonlyMap<Skill, SrsStateType>;
}) {
  true satisfies IsExhaustedRest<typeof rest>;

  return (
    <LibraryHanziHeaderOverview
      hanzi={hanzi}
      meaningKey={
        studyHanziWord == null ? null : meaningKeyFromHanziWord(studyHanziWord)
      }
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
