import { projectRoot, testVendorDir } from "#bin/util/paths.ts";
import { memoize0 } from "@pinyinly/lib/collections";
import { readFileSync } from "@pinyinly/lib/fs";
import { invariant } from "@pinyinly/lib/invariant";
import { jsonCodec } from "@pinyinly/lib/zod";
import path from "node:path";
import { z } from "zod";

export const cncharStrokeOrderEditSchema = z.object({
  from: z.string().regex(/^[a-z]+$/u),
  to: z.string().regex(/^[a-z]+$/u),
  reason: z.string().min(1),
});

export const cncharStrokeOrderEditsSchema = z.record(
  z.string(),
  cncharStrokeOrderEditSchema,
);

export type CncharStrokeOrderEdit = z.infer<typeof cncharStrokeOrderEditSchema>;
export type CncharStrokeOrderEdits = z.infer<
  typeof cncharStrokeOrderEditsSchema
>;

/**
 * Apply local override patches to upstream `cnchar` stroke order data,
 * failing loudly if any edit's expected upstream string is stale or missing.
 */
export function applyCncharStrokeOrderEdits(
  rawOrders: Readonly<Record<string, string>>,
  edits: CncharStrokeOrderEdits,
): Record<string, string> {
  const patched: Record<string, string> = { ...rawOrders };
  for (const [character, edit] of Object.entries(edits)) {
    const actual = rawOrders[character];
    invariant(
      actual === edit.from,
      `cnchar edit for ${character} expected upstream "${edit.from}" but got "${actual ?? `<missing>`}"`,
    );
    invariant(
      edit.to !== edit.from,
      `cnchar edit for ${character} is a no-op ("${edit.from}")`,
    );
    patched[character] = edit.to;
  }
  return patched;
}

/**
 * Load simplified Chinese stroke orders from vendored `cnchar` data with local
 * override patches applied.
 */
export const loadCncharStrokeOrderJian = memoize0(
  (): Readonly<Record<string, string>> => {
    const rawOrders = jsonCodec(z.record(z.string(), z.string())).parse(
      readFileSync(
        path.join(testVendorDir, `cnchar-order`, `stroke-order-jian.json`),
        `utf8`,
      ),
    );
    const edits = jsonCodec(cncharStrokeOrderEditsSchema).parse(
      readFileSync(
        path.join(projectRoot, `test/data/cnchar-stroke-order-jian.edits.json`),
        `utf8`,
      ),
    );
    return applyCncharStrokeOrderEdits(rawOrders, edits);
  },
);
