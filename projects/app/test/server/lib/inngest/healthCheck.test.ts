import { SrsKind } from "#data/model.ts";
import type { Skill } from "#data/model.ts";
import {
  dataIntegrityDictionary,
  passkeyChallengeGarbageCollection,
  replicacheGarbageCollection,
} from "#server/lib/inngest/healthCheck.ts";
import * as s from "#server/pgSchema.ts";
import { dbTest } from "#test/server/lib/dbHelpers.ts";
import type { TestDb } from "#test/server/lib/dbHelpers.ts";
import { Rating } from "#util/fsrs.ts";
import { InngestTestEngine } from "@inngest/test";
import { eq } from "drizzle-orm";
import { afterEach, expect, vi } from "vitest";

const { mockWithDrizzle } = vi.hoisted(() => ({ mockWithDrizzle: vi.fn() }));
vi.mock(`#server/lib/db.ts`, async (importOriginal) => ({
  ...(await importOriginal<typeof import("#server/lib/db.ts")>()),
  withDrizzle: mockWithDrizzle,
}));

afterEach(() => {
  vi.useRealTimers();
  mockWithDrizzle.mockReset();
});

dbTest(
  `deletes challenges expired for over an hour in checkpointed batches`,
  async ({ db }) => {
    mockWithDrizzle.mockImplementation(
      async (callback: (database: TestDb) => Promise<unknown>) => callback(db),
    );
    vi.useFakeTimers();
    const now = new Date(`2026-01-02T03:00:00.000Z`);
    vi.setSystemTime(now);
    const cutoff = new Date(now.getTime() - 60 * 60 * 1000);
    await db.insert(s.authPasskeyChallenge).values([
      ...Array.from({ length: 1001 }, (_, index) => ({
        id: `expired-${index}`,
        kind: `add` as const,
        rpId: `localhost`,
        expiresAt: new Date(cutoff.getTime() - 1),
      })),
      {
        id: `cutoff`,
        kind: `add` as const,
        rpId: `localhost`,
        expiresAt: cutoff,
      },
      {
        id: `recent`,
        kind: `login` as const,
        rpId: `localhost`,
        expiresAt: new Date(cutoff.getTime() + 1),
      },
    ]);

    const engine = new InngestTestEngine({
      function: passkeyChallengeGarbageCollection,
    });
    const { result, error } = await engine.execute({
      events: [{ name: `inngest/function.invoked`, data: {} }],
    });

    if (error != null) {
      throw error instanceof Error
        ? error
        : new Error(`Passkey challenge garbage collection failed`);
    }
    expect(result).toEqual({ deletedRowCount: 1001 });
    const remaining = await db
      .select({ id: s.authPasskeyChallenge.id })
      .from(s.authPasskeyChallenge)
      .where(eq(s.authPasskeyChallenge.rpId, `localhost`));
    expect(remaining.map(({ id }) => id).sort()).toEqual([`cutoff`, `recent`]);
  },
);

dbTest(
  `stops CVR cleanup after full batches without an empty final query`,
  async ({ db }) => {
    mockWithDrizzle.mockImplementation(
      async (callback: (database: TestDb) => Promise<unknown>) => callback(db),
    );
    vi.useFakeTimers();
    const now = new Date(`2026-01-02T03:00:00.000Z`);
    vi.setSystemTime(now);
    await db.insert(s.replicacheCvr).values(
      Array.from({ length: 2000 }, (_, index) => ({
        id: `cvr-${index}`,
        lastMutationIds: {},
        entities: {},
        createdAt: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000),
      })),
    );

    const engine = new InngestTestEngine({
      function: replicacheGarbageCollection,
    });
    const { error } = await engine.execute({
      events: [{ name: `inngest/function.invoked`, data: {} }],
    });

    if (error != null) {
      throw error instanceof Error
        ? error
        : new Error(`Replicache CVR garbage collection failed`);
    }

    expect(mockWithDrizzle).toHaveBeenCalledTimes(2);
    expect(
      await db.select({ id: s.replicacheCvr.id }).from(s.replicacheCvr),
    ).toEqual([]);
  },
);

dbTest(
  `dataIntegrityDictionary reports unknown hanzi word skills and ignores known or non-word skills`,
  async ({ db }) => {
    mockWithDrizzle.mockImplementation(
      async (callback: (database: TestDb) => Promise<unknown>) => callback(db),
    );
    const userId = `user-1`;
    await db.insert(s.user).values([{ id: userId }]);
    const now = new Date(`2026-01-02T03:00:00.000Z`);

    await db.insert(s.skillRating).values([
      {
        id: `rating-known`,
        userId,
        skill: `het:一:one` as Skill,
        rating: Rating.Good,
        createdAt: now,
      },
      {
        id: `rating-writing`,
        userId,
        skill: `hwr:一` as Skill,
        rating: Rating.Good,
        createdAt: now,
      },
      {
        id: `rating-unknown`,
        userId,
        skill: `het:未知词:missing` as Skill,
        rating: Rating.Good,
        createdAt: now,
      },
    ]);

    await db.insert(s.skillState).values([
      {
        id: `state-known`,
        userId,
        skill: `hp:一:one` as Skill,
        srs: {
          kind: SrsKind.FsrsFourPointFive,
          prevReviewAt: now,
          nextReviewAt: now,
          stability: 5,
          difficulty: 5,
        },
      },
      {
        id: `state-unknown`,
        userId,
        skill: `hp:不存在:unknown` as Skill,
        srs: {
          kind: SrsKind.FsrsFourPointFive,
          prevReviewAt: now,
          nextReviewAt: now,
          stability: 5,
          difficulty: 5,
        },
      },
    ]);

    const engine = new InngestTestEngine({
      function: dataIntegrityDictionary,
    });
    const { result, error } = await engine.execute({
      events: [{ name: `inngest/function.invoked`, data: {} }],
    });

    if (error != null) {
      throw error instanceof Error
        ? error
        : new Error(`dataIntegrityDictionary failed`);
    }

    expect(result).toEqual({
      unknownRatingSkills: [`het:未知词:missing`],
      unknownStateSkills: [`hp:不存在:unknown`],
    });
  },
);
