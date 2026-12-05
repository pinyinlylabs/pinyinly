import type { DictionaryCollectionEntry } from "@/client/db";
import type { HanziText, HanziWord } from "@/data/model";
import {
  buildHanziWord,
  hanziFromHanziWord,
  meaningKeyFromHanziWord,
} from "@/dictionary";
import type { Href } from "expo-router";

export function normalizeRouteParam(
  param: string | string[] | undefined,
): string | null {
  const value = Array.isArray(param) ? param[0] : param;
  if (value == null || value.length === 0) {
    return null;
  }
  return value;
}

export function libraryEntryHref({
  hanzi,
  meaningKey,
  modal = false,
}: {
  hanzi: HanziText;
  meaningKey?: string | null;
  modal?: boolean;
}): Href {
  const prefix = modal ? `/modal/library` : `/library`;
  const encodedHanzi = encodeURIComponent(hanzi);
  if (meaningKey != null && meaningKey.length > 0) {
    return `${prefix}/${encodedHanzi}/${encodeURIComponent(meaningKey)}` as Href;
  }
  return `${prefix}/${encodedHanzi}` as Href;
}

export function libraryHanziWordHref(
  hanziWord: HanziWord,
  options?: { modal?: boolean },
): Href {
  return libraryEntryHref({
    hanzi: hanziFromHanziWord(hanziWord),
    meaningKey: meaningKeyFromHanziWord(hanziWord),
    modal: options?.modal,
  });
}

export function resolveSelectedHanziWord(
  hanzi: HanziText,
  meaningKey: string | null | undefined,
  dictionaryEntries: readonly Pick<
    DictionaryCollectionEntry,
    `hanziWord` | `meaningKey`
  >[],
): HanziWord | null {
  if (meaningKey == null || meaningKey.length === 0) {
    return null;
  }

  const targetHanziWord = buildHanziWord(hanzi, meaningKey);
  const matchingEntry = dictionaryEntries.find(
    (entry) =>
      entry.meaningKey === meaningKey || entry.hanziWord === targetHanziWord,
  );
  return matchingEntry?.hanziWord ?? null;
}

export function canonicalLibraryHrefFromModalPathname(pathname: string): Href {
  if (pathname === `/modal/library` || pathname === `/modal/library/`) {
    return `/library`;
  }
  if (pathname.startsWith(`/modal/library/`)) {
    const rest = pathname.slice(`/modal/library/`.length);
    const segments = rest.split(`/`).filter((segment) => segment.length > 0);
    if (segments.length > 0) {
      const normalized = segments
        .slice(0, 2)
        .map((segment) => {
          try {
            return encodeURIComponent(decodeURIComponent(segment));
          } catch {
            return encodeURIComponent(segment);
          }
        })
        .join(`/`);
      return `/library/${normalized}` as Href;
    }
  }
  return `/library`;
}
