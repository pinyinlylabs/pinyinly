import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import type { HanziText } from "@/data/model";
import type { IsExhaustedRest } from "@pinyinly/lib/types";
import type { ReactNode } from "react";
import { use } from "react";
import { LibraryHanziBookmarkMenu } from "./LibraryHanziBookmarkMenu";
import { LibraryPageEditModeContext } from "./LibraryPageEditModeContext";

export function LibraryHanziHeaderOverview({
  hanzi,
  meaningKey,
  topLozenges,
  headingAccessory,
  leadingActions,
  children,
  ...rest
}: {
  hanzi: HanziText;
  meaningKey?: string | null;
  topLozenges?: ReactNode;
  headingAccessory?: ReactNode;
  leadingActions?: ReactNode;
  children?: ReactNode;
}) {
  true satisfies IsExhaustedRest<typeof rest>;

  const libraryPageEditMode = use(LibraryPageEditModeContext);

  return (
    <View className="gap-[10px]">
      {topLozenges}
      <View>
        <HeaderProvider.ScrollTrigger title={hanzi} />
        <View className="flex-row items-center gap-3">
          {headingAccessory == null ? (
            <Text className="min-w-0 flex-1 font-sans text-[72px] font-semibold text-fg-loud">
              {hanzi}
            </Text>
          ) : (
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <Text className="font-sans text-[72px] font-semibold text-fg-loud">
                {hanzi}
              </Text>
              {headingAccessory}
            </View>
          )}
          <HeaderProvider.ActionsPortal>
            {leadingActions == null ? (
              <LibraryHanziBookmarkMenu
                hanzi={hanzi}
                meaningKey={meaningKey}
                libraryPageEditMode={libraryPageEditMode}
              />
            ) : (
              <View className="flex-row items-center">
                {leadingActions}
                <LibraryHanziBookmarkMenu
                  hanzi={hanzi}
                  meaningKey={meaningKey}
                  libraryPageEditMode={libraryPageEditMode}
                />
              </View>
            )}
          </HeaderProvider.ActionsPortal>
        </View>
      </View>
      {children}
    </View>
  );
}
