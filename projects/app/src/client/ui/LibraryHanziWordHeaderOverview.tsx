import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { use } from "react";
import type { HanziText, HanziWord, Skill, SrsStateType } from "@/data/model";
import type { IsExhaustedRest } from "@pinyinly/lib/types";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { LibraryHanziMeaningsPanel } from "./LibraryHanziMeaningsPanel";
import { LibraryHanziBookmarkMenu } from "./LibraryHanziBookmarkMenu";
import { LibraryHanziHskLozenges } from "./LibraryHanziHskLozenges";
import { LibraryPageEditModeContext } from "./LibraryPageEditModeContext";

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
  const libraryPageEditMode = use(LibraryPageEditModeContext);

  return (
    <View className="gap-[10px]">
      <LibraryHanziHskLozenges hanzi={hanzi} />
      <View>
        <HeaderProvider.ScrollTrigger title={hanzi} />
        <View className="flex-row items-center gap-3">
          <Text className="min-w-0 flex-1 font-sans text-[48px] font-semibold text-fg-loud">
            {hanzi}
          </Text>
          <HeaderProvider.ActionsPortal>
            <LibraryHanziBookmarkMenu
              hanzi={hanzi}
              onModalDismiss={onModalDismiss}
              libraryPageEditMode={libraryPageEditMode}
            />
          </HeaderProvider.ActionsPortal>
        </View>
      </View>
      <LibraryHanziMeaningsPanel
        hanzi={hanzi}
        selectedHanziWord={studyHanziWord}
        onHanziWordSelected={onHanziWordSelected}
        skillSrsStates={skillSrsStates}
      />
    </View>
  );
}
