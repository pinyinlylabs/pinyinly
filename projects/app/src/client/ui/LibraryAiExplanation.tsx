import { libraryPayloadQuery } from "@/client/query";
import { libraryAiExplanationUserToggleSetting } from "@/data/userSettings";
import type { HanziText } from "@/data/model";
import { useQuery } from "@tanstack/react-query";
import { View } from "@/client/ui/View";
import { useUserSettingToggle } from "./hooks/useUserSettingToggle";
import { MdastContent } from "./MdastContent";
import { LibraryTitledBox } from "./LibraryTitledBox";

const collapsedMaxHeight = 320;

export function LibraryAiExplanation({ hanzi }: { hanzi: HanziText }) {
  const { isLoading, isEnabled } = useUserSettingToggle(
    libraryAiExplanationUserToggleSetting,
  );

  if (isLoading || !isEnabled) {
    return null;
  }

  return <LibraryAiExplanationContent hanzi={hanzi} />;
}

function LibraryAiExplanationContent({ hanzi }: { hanzi: HanziText }) {
  const { data: libraryPayload } = useQuery(libraryPayloadQuery(hanzi));

  if (libraryPayload?.mdast == null) {
    return null;
  }

  return (
    <LibraryTitledBox
      title="AI explanation"
      contentTestID="library-ai-explanation-content"
      collapsedMaxHeight={collapsedMaxHeight}
    >
      <View className="p-4">
        <MdastContent root={libraryPayload.mdast} />
      </View>
    </LibraryTitledBox>
  );
}
