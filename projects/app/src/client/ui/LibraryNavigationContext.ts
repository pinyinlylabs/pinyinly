import type { HanziText, HanziWord } from "@/data/model";
import { createContext, use } from "react";
import { libraryEntryHref, libraryHanziWordHref } from "./libraryRoutes";

export type LibraryLinkPresentation = `page` | `modal`;

export interface LibraryNavigationContextValue {
  presentation: LibraryLinkPresentation;
  /** Present only when rendered inside the Expo Router modal stack. */
  dismissModal?: () => void;
}

export const LibraryNavigationContext =
  createContext<LibraryNavigationContextValue>({
    presentation: `modal`,
  });

export function useLibraryNavigation(): LibraryNavigationContextValue {
  return use(LibraryNavigationContext);
}

export function useLibraryEntryHref() {
  const { presentation } = useLibraryNavigation();
  const modal = presentation === `modal`;
  return (hanzi: HanziText, meaningKey?: string | null) =>
    libraryEntryHref({ hanzi, meaningKey, modal });
}

export function useLibraryHanziWordHref() {
  const { presentation } = useLibraryNavigation();
  const modal = presentation === `modal`;
  return (hanziWord: HanziWord) => libraryHanziWordHref(hanziWord, { modal });
}
