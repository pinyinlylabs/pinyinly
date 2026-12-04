import { v15 as schema } from "#data/rizzleSchema.ts";
import { pull, push, retryMutation } from "#server/lib/replicache/v15.ts";
import * as s from "#server/pgSchema.ts";
import { createUser, txTest } from "#test/server/lib/dbHelpers.ts";
import { invariant } from "@pinyinly/lib/invariant";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";

describe(`replicache v15 suite`, () => {
  txTest.override({ pgConfig: { isolationLevel: `repeatable read` } });

  txTest(
    `setSettings atomically upserts and deduplicates multiple settings and pulls them back`,
    async ({ tx }) => {
      const user = await createUser(tx);
      const clientGroupId = `cg-v15`;
      const clientId = `client-v15`;
      const now = new Date(`2026-01-01T00:00:00.000Z`);

      const pushResult = await push(tx, user.id, {
        profileId: ``,
        clientGroupId,
        pushVersion: 1,
        schemaVersion: schema.version,
        mutations: [
          {
            id: 1,
            name: schema.setSettings._def.alias!,
            args: schema.setSettings.marshalArgs({
              entries: [
                { key: `studyBookmarks`, value: { e: true } },
                { key: `studyList/list1`, value: { l: `list1`, e: false } },
                // Duplicate key in same batch: last write wins
                { key: `studyBookmarks`, value: { e: false } },
                { key: `studyIncludeOtherDueReviews`, value: { e: true } },
              ],
              now,
            }),
            timestamp: now.getTime(),
            clientId,
          },
        ],
      });

      expect(pushResult).toBeUndefined();

      const stored = await tx.query.userSetting.findMany({
        where: (t) => eq(t.userId, user.id),
      });
      const byKey = new Map(stored.map((row) => [row.key, row.value]));

      expect(byKey.get(`studyBookmarks`)).toEqual({ e: false });
      expect(byKey.get(`studyList/list1`)).toEqual({ l: `list1`, e: false });
      expect(byKey.get(`studyIncludeOtherDueReviews`)).toEqual({ e: true });

      const pullResponse = await pull(tx, user.id, {
        profileId: ``,
        clientGroupId,
        pullVersion: 1,
        schemaVersion: schema.version,
        cookie: null,
      });

      invariant(`patch` in pullResponse);
      expect(pullResponse.lastMutationIdChanges).toEqual({ [clientId]: 1 });
      const settingPuts = pullResponse.patch.filter(
        (op) => op.op === `put` && op.key.startsWith(`setting/`),
      );
      expect(settingPuts).toHaveLength(3);
    },
  );

  txTest(`retries v15 setSettings mutation`, async ({ tx }) => {
    const user = await createUser(tx);
    const clientGroupId = `cg-v15-retry`;
    const clientId = `client-v15-retry`;
    const now = new Date(`2026-01-01T00:00:00.000Z`);

    await tx.insert(s.replicacheClientGroup).values([
      {
        id: clientGroupId,
        userId: user.id,
        schemaVersion: schema.version,
      },
    ]);
    await tx
      .insert(s.replicacheClient)
      .values([{ id: clientId, clientGroupId, lastMutationId: 2 }]);

    const [mutationRecord] = await tx
      .insert(s.replicacheMutation)
      .values([
        {
          clientId,
          mutationId: 1,
          mutation: {
            id: 1,
            name: schema.setSettings._def.alias!,
            args: schema.setSettings.marshalArgs({
              entries: [{ key: `studyBookmarks`, value: { e: false } }],
              now,
            }),
            timestamp: now.getTime(),
            clientId,
          },
          success: false,
          processedAt: now,
        },
      ])
      .returning();
    invariant(mutationRecord != null);

    const retryResult = await retryMutation(tx, mutationRecord.id);
    expect(retryResult).toEqual({ success: true });

    const stored = await tx.query.userSetting.findFirst({
      where: (t, { and }) =>
        and(eq(t.userId, user.id), eq(t.key, `studyBookmarks`)),
    });
    expect(stored?.value).toEqual({ e: false });
  });
});
