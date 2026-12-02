import { useState } from "react";
import type { PropsWithChildren } from "react";
import { libraryPageEditingUserToggleSetting } from "@/data/userSettings";
import { useUserSettingToggle } from "./hooks/useUserSettingToggle";
import { LibraryPageEditModeContext } from "./LibraryPageEditModeContext";

export function LibraryPageEditModeProvider({ children }: PropsWithChildren) {
  const [isEditMode, setIsEditMode] = useState(false);
  const { isEnabled: isEditPageEnabled } = useUserSettingToggle(
    libraryPageEditingUserToggleSetting,
  );

  return (
    <LibraryPageEditModeContext.Provider
      value={{ isEditPageEnabled, isEditMode, setIsEditMode }}
    >
      {children}
    </LibraryPageEditModeContext.Provider>
  );
}
