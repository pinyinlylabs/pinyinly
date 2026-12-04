import { v15 as schema } from "@/data/rizzleSchema";
import type { Drizzle } from "@/server/lib/db";
import { setUserSettingsBatch } from "@/server/lib/query";
import type { RizzleDrizzleMutators } from "@/util/rizzle";
import { makeDrizzleMutationHandler } from "@/util/rizzle";
import { createPushAndRetry, mutators as mutatorsV14, pull } from "./v14";

export const mutators: RizzleDrizzleMutators<typeof schema, Drizzle> = {
  ...mutatorsV14,
  async setSettings(db, userId, { entries, now }) {
    await setUserSettingsBatch(db, userId, {
      entries,
      now,
    });
  },
};

const mutate = makeDrizzleMutationHandler(schema, mutators);

const handlers = createPushAndRetry(mutate);

export const push = handlers.push;
export const retryMutation = handlers.retryMutation;
export { pull };
