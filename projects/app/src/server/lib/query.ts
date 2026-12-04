import type {
  ActorId,
  ActorSpec,
  AssetId,
  HanziText,
  LocationId,
  LocationSetKey,
  LocationSpec,
  PronunciationMnemonicSpec,
  Skill,
  SrsStateType,
  PinyinUnit,
} from "@/data/model";
import {
  actorIdSchema,
  actorSpecSchema,
  locationIdSchema,
  locationSetKeySchema,
  locationSpecSchema,
  pronunciationMnemonicSpecSchema,
  SrsKind,
} from "@/data/model";
import {
  actorModelSheetImageSetting,
  actorSpecJsonSetting,
  locationSetIdentityImageSetting,
  locationSpecJsonSetting,
  pinyinSoundActorSetting,
  pinyinSoundLocationSetKeySetting,
  pinyinSoundLocationSetting,
  pronunciationMnemonicSpecSetting,
  userDisplayNameTextSetting,
  getUserSettingDefaultValue,
  getUserSettingHistoryLimitFromKey,
} from "@/data/userSettings";
import * as schema from "@/server/pgSchema";
import type { FsrsState } from "@/util/fsrs";
import { nextReview } from "@/util/fsrs";
import { and, asc, eq, isNull, inArray, sql } from "drizzle-orm";
import chunk from "lodash/chunk";
import type { Drizzle } from "./db";
import { pinyinUnitId, splitPinyinUnitOrThrow } from "@/data/pinyin";
import type { UserSetting, UserSettingKeyInput } from "@/data/userSettings";
import { sortComparatorDate } from "@pinyinly/lib/collections";
import { nanoid } from "@/util/nanoid";
import type { RizzleAnyEntity, RizzleEntityOutput } from "@/util/rizzle";

type UserSettingValue = (typeof schema.userSetting.$inferInsert)[`value`];

type UserSettingReadDb = Pick<Drizzle, `query`>;

export async function getUserSetting<T extends RizzleAnyEntity>(
  db: UserSettingReadDb,
  userId: string,
  userSetting: UserSetting<T>,
  keyParams: UserSettingKeyInput<T>,
): Promise<RizzleEntityOutput<T> | null> {
  const settingKey = userSetting.entity.marshalKey(keyParams);
  const setting = await db.query.userSetting.findFirst({
    where: and(
      eq(schema.userSetting.userId, userId),
      eq(schema.userSetting.key, settingKey),
    ),
  });

  const storedValue =
    setting?.value ?? getUserSettingDefaultValue(userSetting, keyParams);

  if (storedValue == null) {
    return null;
  }

  if (setting == null) {
    return userSetting.decode(
      keyParams,
      userSetting.entity.marshalValue({
        ...(keyParams as Record<string, unknown>),
        ...storedValue,
      }),
    );
  }

  return userSetting.decode(keyParams, storedValue);
}

export async function setUserSetting(
  db: Drizzle,
  userId: string,
  {
    key,
    value,
    now,
    skipHistory,
    historyId,
  }: {
    key: string;
    value: UserSettingValue;
    now?: Date;
    skipHistory?: boolean;
    historyId?: string;
  },
): Promise<void> {
  now ??= new Date();

  const updatedAt = now;
  const createdAt = now;

  await db
    .insert(schema.userSetting)
    .values([{ userId, key, value, updatedAt, createdAt }])
    .onConflictDoUpdate({
      target: [schema.userSetting.userId, schema.userSetting.key],
      set: { value, updatedAt },
    });

  if (skipHistory === true) {
    return;
  }

  historyId ??= nanoid();

  await db.insert(schema.userSettingHistory).values([
    {
      id: historyId,
      userId,
      key,
      value,
      createdAt: now,
    },
  ]);

  const historyLimit = getUserSettingHistoryLimitFromKey(key);

  const entries = await db.query.userSettingHistory.findMany({
    where: and(
      eq(schema.userSettingHistory.userId, userId),
      eq(schema.userSettingHistory.key, key),
    ),
    columns: {
      id: true,
      createdAt: true,
    },
  });

  const staleEntryIds = entries
    .sort(sortComparatorDate((entry: { createdAt: Date }) => entry.createdAt))
    .slice(0, Math.max(0, entries.length - historyLimit))
    .map((entry: { id: string }) => entry.id);

  if (staleEntryIds.length > 0) {
    await db
      .delete(schema.userSettingHistory)
      .where(
        and(
          eq(schema.userSettingHistory.userId, userId),
          inArray(schema.userSettingHistory.id, staleEntryIds),
        ),
      );
  }
}

export async function setUserSettingsBatch(
  db: Drizzle,
  userId: string,
  {
    entries,
    now,
  }: {
    entries: readonly { key: string; value: UserSettingValue }[];
    now?: Date;
  },
): Promise<void> {
  if (entries.length === 0) {
    return;
  }

  now ??= new Date();
  const updatedAt = now;
  const createdAt = now;

  // Deduplicate by key (last write wins) so ON CONFLICT DO UPDATE never sees
  // duplicate (userId, key) pairs in a single INSERT statement.
  const deduplicated = new Map<string, UserSettingValue>();
  for (const { key, value } of entries) {
    deduplicated.set(key, value);
  }

  for (const batch of chunk([...deduplicated.entries()], 500)) {
    await db
      .insert(schema.userSetting)
      .values(
        batch.map(([key, value]) => ({
          userId,
          key,
          value,
          updatedAt,
          createdAt,
        })),
      )
      .onConflictDoUpdate({
        target: [schema.userSetting.userId, schema.userSetting.key],
        set: {
          value: sql`excluded.value`,
          updatedAt,
        },
      });
  }
}

export async function updateSkillState(
  tx: Drizzle,
  skill: Skill,
  userId: string,
) {
  // WARNING: very inefficient, but stable. Reading all historical ratings just
  // to compute the new one should be skipped and instead just the latest
  // `skillState` should be used as the starting point.

  // Read all historical skill ratings (excluding trashed ones).
  const skillRatings = await tx.query.skillRating.findMany({
    where: and(
      eq(schema.skillRating.skill, skill),
      eq(schema.skillRating.userId, userId),
      isNull(schema.skillRating.trashedAt),
    ),
    orderBy: [asc(schema.skillRating.createdAt)],
  });

  // Starting from the null state, apply each skill rating.
  let fsrsState: FsrsState | null = null;
  for (const { rating, createdAt } of skillRatings) {
    fsrsState = nextReview(fsrsState, rating, createdAt);
  }

  if (fsrsState === null) {
    // No ratings remain (all were undone), delete the skill state
    await tx
      .delete(schema.skillState)
      .where(
        and(
          eq(schema.skillState.userId, userId),
          eq(schema.skillState.skill, skill),
        ),
      );
    return;
  }

  // Save the new state.
  {
    const srs = {
      kind: SrsKind.FsrsFourPointFive,
      ...fsrsState,
    } satisfies SrsStateType;

    await tx
      .insert(schema.skillState)
      .values([{ userId, skill, srs }])
      .onConflictDoUpdate({
        target: [schema.skillState.userId, schema.skillState.skill],
        set: { srs },
      });
  }
}

/**
 * Fetch the display name for a user.
 * Returns null if no setting exists.
 */
export async function getUserDisplayName(
  db: UserSettingReadDb,
  userId: string,
): Promise<string | null> {
  const decoded = await getUserSetting(
    db,
    userId,
    userDisplayNameTextSetting,
    {},
  );
  return decoded?.text ?? null;
}

/**
 * Set the display name for a user.
 * Creates or updates the setting.
 */
export async function setUserDisplayName(
  db: Drizzle,
  userId: string,
  displayName: string,
): Promise<void> {
  await setUserSetting(db, userId, {
    key: userDisplayNameTextSetting.entity.marshalKey({}),
    value: userDisplayNameTextSetting.entity.marshalValue({
      text: displayName,
    }),
    now: new Date(),
    skipHistory: false,
  });

  const marshaledValue = userDisplayNameTextSetting.entity.marshalValue({
    text: displayName,
  });
  await db
    .insert(schema.userSetting)
    .values({
      userId,
      key: userDisplayNameTextSetting.entity.marshalKey({}),
      value: marshaledValue,
    })
    .onConflictDoUpdate({
      target: [schema.userSetting.userId, schema.userSetting.key],
      set: { value: marshaledValue },
    });
}

export async function getPronunciationMnemonicSpec(
  db: Drizzle,
  userId: string,
  hanzi: HanziText,
  pinyin: PinyinUnit,
  mnemonicId: string,
): Promise<PronunciationMnemonicSpec | null> {
  const decoded = await getUserSetting(
    db,
    userId,
    pronunciationMnemonicSpecSetting,
    { hanzi, pinyin: pinyinUnitId(pinyin), mnemonicId },
  );

  if (decoded == null) {
    return null;
  }

  return pronunciationMnemonicSpecSchema.parse(decoded.value, {
    reportInput: true,
  });
}

export async function getLocationSpec(
  db: Drizzle,
  userId: string,
  locationId: LocationId,
): Promise<LocationSpec | null> {
  const decoded = await getUserSetting(db, userId, locationSpecJsonSetting, {
    locationId: locationId,
  });

  if (decoded == null) {
    return null;
  }

  return locationSpecSchema.parse(decoded.value, {
    reportInput: true,
  });
}

export async function getActorSpec(
  db: Drizzle,
  userId: string,
  actorId: ActorId,
): Promise<ActorSpec | null> {
  const decoded = await getUserSetting(db, userId, actorSpecJsonSetting, {
    actorId,
  });

  return actorSpecSchema.parse(decoded?.value, {
    reportInput: true,
  });
}

export async function getActorModelSheetImage(
  db: Drizzle,
  userId: string,
  actorId: ActorId,
): Promise<AssetId | null> {
  const decoded = await getUserSetting(
    db,
    userId,
    actorModelSheetImageSetting,
    { actorId },
  );

  return decoded?.imageId ?? null;
}

export async function setLocationSetIdentityImage(
  db: Drizzle,
  userId: string,
  locationId: LocationId,
  setKey: LocationSetKey,
  imageId: AssetId,
): Promise<void> {
  await setUserSetting(db, userId, {
    key: locationSetIdentityImageSetting.entity.marshalKey({
      locationId,
      setKey,
    }),
    value: locationSetIdentityImageSetting.entity.marshalValue({
      locationId: locationId,
      setKey,
      imageId: imageId,
    }),
  });
}

export async function getLocationSetIdentityImage(
  db: Drizzle,
  userId: string,
  locationId: LocationId,
  setKey: LocationSetKey,
): Promise<AssetId | null> {
  const decoded = await getUserSetting(
    db,
    userId,
    locationSetIdentityImageSetting,
    { locationId, setKey },
  );

  return decoded?.imageId ?? null;
}

export async function getMnemonicAssociationsForPinyin(
  db: Drizzle,
  userId: string,
  pinyin: PinyinUnit,
): Promise<{
  actorId: ActorId;
  locationId: LocationId;
  locationSetKey: LocationSetKey;
}> {
  const splitPinyin = splitPinyinUnitOrThrow(pinyin);

  const actorResult = await getUserSetting(
    db,
    userId,
    pinyinSoundActorSetting,
    { soundId: splitPinyin.initialSoundId },
  );

  const locationResult = await getUserSetting(
    db,
    userId,
    pinyinSoundLocationSetting,
    { soundId: splitPinyin.finalSoundId },
  );

  const setKeyResult = await getUserSetting(
    db,
    userId,
    pinyinSoundLocationSetKeySetting,
    { soundId: splitPinyin.toneSoundId },
  );

  const actorId = actorIdSchema.parse(actorResult?.actorId, {
    reportInput: true,
  });
  const locationId = locationIdSchema.parse(locationResult?.locationId, {
    reportInput: true,
  });
  const locationSetKey = locationSetKeySchema.parse(setKeyResult?.setKey, {
    reportInput: true,
  });

  return { actorId, locationId, locationSetKey };
}
