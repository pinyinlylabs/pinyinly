import { createContext } from "react";

export type LibraryPageEditModeContextValue = {
  isEditPageEnabled: boolean;
  isEditMode: boolean;
  setIsEditMode: (isEditMode: boolean) => void;
};

export const LibraryPageEditModeContext =
  createContext<LibraryPageEditModeContextValue | null>(null);
