import { createContext } from "react";

export interface LibraryHanziModalContextValue {
  isInLibraryHanziModal: true;
}

export const LibraryHanziModalContext =
  createContext<LibraryHanziModalContextValue | null>(null);
