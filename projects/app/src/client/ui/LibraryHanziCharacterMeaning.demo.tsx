import type { HanziCharacter } from "@/data/model";
import { View } from "@/client/ui/View";
import { LibraryHanziCharacterMeaning } from "./LibraryHanziCharacterMeaning";
import { DemoBetaFeaturesKnob, LittlePrimaryHeader } from "./demo/components";

export default () => {
  return (
    <View className="max-w-125 flex-1 gap-2">
      <DemoBetaFeaturesKnob />
      <LibraryHanziCharacterMeaning
        hanzi={`看` as HanziCharacter}
        hanziWord={null}
      />

      <LittlePrimaryHeader title="No mnemonic" />

      <LibraryHanziCharacterMeaning
        hanzi={`看` as HanziCharacter}
        hanziWord={null}
      />
    </View>
  );
};
