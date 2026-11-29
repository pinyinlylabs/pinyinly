// pyly-not-src-test

import {
  applyCncharStrokeOrderEdits,
  loadCncharStrokeOrderJian,
} from "#test/data/cncharOrder.ts";
import { describe, expect, test } from "vitest";

describe(`loadCncharStrokeOrderJian`, () => {
  test(`applies local override patches while preserving unpatched entries`, () => {
    const orders = loadCncharStrokeOrderJian();
    expect(orders[`皙`]).toBe(`jfskssjfsfcjj`);
    expect(orders[`锺`]).toBe(`sjjjhsjfcjjfjj`);
    expect(orders[`撅`]).toBe(`jgijsksjbfssesl`);
    expect(orders[`马`]).toBe(`czj`);
  });
});

describe(`applyCncharStrokeOrderEdits`, () => {
  test(`returns a patched copy without mutating input`, () => {
    const raw = { 皙: `jfskssjffcjj`, 马: `czj` };
    const patched = applyCncharStrokeOrderEdits(raw, {
      皙: {
        from: `jfskssjffcjj`,
        to: `jfskssjfsfcjj`,
        reason: `Add missing top pie stroke.`,
      },
    });
    expect(patched).toEqual({ 皙: `jfskssjfsfcjj`, 马: `czj` });
    expect(raw[`皙`]).toBe(`jfskssjffcjj`);
  });

  test(`throws when upstream string does not match expected 'from'`, () => {
    expect(() =>
      applyCncharStrokeOrderEdits(
        { 皙: `different` },
        {
          皙: {
            from: `jfskssjffcjj`,
            to: `jfskssjfsfcjj`,
            reason: `Add missing top pie stroke.`,
          },
        },
      ),
    ).toThrow(/expected upstream "jfskssjffcjj" but got "different"/u);
  });

  test(`throws when character is missing from upstream`, () => {
    expect(() =>
      applyCncharStrokeOrderEdits(
        {},
        {
          皙: {
            from: `jfskssjffcjj`,
            to: `jfskssjfsfcjj`,
            reason: `Add missing top pie stroke.`,
          },
        },
      ),
    ).toThrow(/expected upstream "jfskssjffcjj" but got "<missing>"/u);
  });

  test(`throws on no-op edit`, () => {
    expect(() =>
      applyCncharStrokeOrderEdits(
        { 马: `czj` },
        {
          马: {
            from: `czj`,
            to: `czj`,
            reason: `No-op`,
          },
        },
      ),
    ).toThrow(/is a no-op/u);
  });
});
