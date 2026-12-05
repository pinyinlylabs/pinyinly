import { LibraryHanziBody } from "@/client/ui/LibraryHanziBody";
import {
  LibraryHanziModalScreenLayout,
  LibraryModalSheetFrame,
} from "@/client/ui/LibraryModalSheetFrame";
import { LibraryNavigationContext } from "@/client/ui/LibraryNavigationContext";
import type { HanziText } from "@/data/model";
import { View } from "@/client/ui/View";
import { DemoHanziKnob } from "./demo/components";
import { useDemoHanziKnob } from "./demo/utils";

export default () => {
  const { hanzi } = useDemoHanziKnob(`上` as HanziText);

  return (
    <View className="gap-4">
      <DemoHanziKnob />
      <LibraryNavigationContext.Provider
        value={{
          presentation: `modal`,
          dismissModal: () => null,
        }}
      >
        <LibraryModalSheetFrame devUiSnapshotMode onDismiss={() => null}>
          <LibraryHanziModalScreenLayout
            canGoBack={false}
            onGoBack={() => null}
            onDismiss={() => null}
          >
            <LibraryHanziBody hanzi={hanzi} />
          </LibraryHanziModalScreenLayout>
        </LibraryModalSheetFrame>
      </LibraryNavigationContext.Provider>
    </View>
  );
};
