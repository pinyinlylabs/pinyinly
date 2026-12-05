import {
  canonicalLibraryHrefFromModalPathname,
  libraryEntryHref,
  libraryHanziWordHref,
  normalizeRouteParam,
  resolveSelectedHanziWord,
} from "#client/ui/libraryRoutes.ts";
import type { HanziText, HanziWord } from "#data/model.ts";
import { describe, expect, test } from "vitest";

describe(`libraryRoutes`, () => {
  test(`normalizeRouteParam normalizes string, array, and empty values`, () => {
    expect(normalizeRouteParam(`舍`)).toBe(`舍`);
    expect(normalizeRouteParam([`舍`, `giveUp`])).toBe(`舍`);
    expect(normalizeRouteParam(``)).toBeNull();
    expect(normalizeRouteParam([])).toBeNull();
    expect(normalizeRouteParam(undefined)).toBeNull();
  });

  test(`libraryEntryHref builds encoded page and modal URLs`, () => {
    expect(libraryEntryHref({ hanzi: `舍` as HanziText })).toBe(
      `/library/%E8%88%8D`,
    );
    expect(
      libraryEntryHref({ hanzi: `舍` as HanziText, meaningKey: `giveUp` }),
    ).toBe(`/library/%E8%88%8D/giveUp`);
    expect(
      libraryEntryHref({
        hanzi: `舍` as HanziText,
        meaningKey: `giveUp`,
        modal: true,
      }),
    ).toBe(`/modal/library/%E8%88%8D/giveUp`);
    expect(
      libraryEntryHref({
        hanzi: `舍` as HanziText,
        meaningKey: null,
        modal: true,
      }),
    ).toBe(`/modal/library/%E8%88%8D`);
  });

  test(`libraryHanziWordHref includes the meaningKey segment`, () => {
    expect(libraryHanziWordHref(`舍:giveUp`)).toBe(`/library/%E8%88%8D/giveUp`);
    expect(libraryHanziWordHref(`舍:house`, { modal: true })).toBe(
      `/modal/library/%E8%88%8D/house`,
    );
  });

  test(`resolveSelectedHanziWord returns matching HanziWord or null when absent/unknown`, () => {
    const entries = [
      { hanziWord: `舍:giveUp` as HanziWord, meaningKey: `giveUp` },
      { hanziWord: `舍:house` as HanziWord, meaningKey: `house` },
    ];

    expect(resolveSelectedHanziWord(`舍` as HanziText, `giveUp`, entries)).toBe(
      `舍:giveUp`,
    );
    expect(resolveSelectedHanziWord(`舍` as HanziText, `house`, entries)).toBe(
      `舍:house`,
    );
    expect(
      resolveSelectedHanziWord(`舍` as HanziText, null, entries),
    ).toBeNull();
    expect(
      resolveSelectedHanziWord(`舍` as HanziText, `nonexistent`, entries),
    ).toBeNull();
  });

  test(`canonicalLibraryHrefFromModalPathname maps modal URLs to canonical library URLs`, () => {
    expect(
      canonicalLibraryHrefFromModalPathname(`/modal/library/舍/giveUp`),
    ).toBe(`/library/%E8%88%8D/giveUp`);
    expect(
      canonicalLibraryHrefFromModalPathname(`/modal/library/%E8%88%8D/house`),
    ).toBe(`/library/%E8%88%8D/house`);
    expect(
      canonicalLibraryHrefFromModalPathname(`/modal/library/%E8%88%8D`),
    ).toBe(`/library/%E8%88%8D`);
    expect(canonicalLibraryHrefFromModalPathname(`/modal/library`)).toBe(
      `/library`,
    );
    expect(canonicalLibraryHrefFromModalPathname(`/other`)).toBe(`/library`);
  });
});
