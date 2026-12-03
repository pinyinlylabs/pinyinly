import { useRizzle } from "@/client/ui/hooks/useRizzle";
import type { HanziText } from "@/data/model";
import type { Rizzle } from "@/data/rizzleSchema";
import { libraryPageViewSetting } from "@/data/userSettings";
import { nanoid } from "@/util/nanoid";
import { useEffect } from "react";

const recordQueues = new WeakMap<Rizzle, Promise<void>>();

/**
 * Record a visit to a Library character or word page in profile history.
 * Serializes compare-and-write operations per Rizzle instance so concurrent
 * mounts or rapid transitions do not append consecutive duplicate entries.
 */
export function useRecordLibraryPageView(hanzi: HanziText): void {
  const r = useRizzle();

  useEffect(() => {
    const trimmed = hanzi.trim();
    if (trimmed.length === 0) {
      return;
    }

    const settingKey = libraryPageViewSetting.entity.marshalKey({});
    const abortController = new AbortController();
    const isAborted = () => abortController.signal.aborted;

    const previous = recordQueues.get(r) ?? Promise.resolve();
    const next = previous
      .then(async () => {
        if (isAborted()) {
          return;
        }

        const existing = await r.replicache.query(async (tx) =>
          r.query.setting.get(tx, { key: settingKey }),
        );
        if (isAborted()) {
          return;
        }

        const currentValue =
          existing?.value == null
            ? null
            : libraryPageViewSetting.decode({}, existing.value);
        if (currentValue?.hanzi === hanzi) {
          return;
        }

        await r.mutate.setSetting({
          key: settingKey,
          value: libraryPageViewSetting.encodeStoredValue({}, { hanzi }),
          now: new Date(),
          skipHistory: false,
          historyId: nanoid(),
        });
      })
      .catch((error: unknown) => {
        console.error(`Failed to record library page view:`, error);
      });

    recordQueues.set(r, next);

    return () => {
      abortController.abort();
    };
  }, [hanzi, r]);
}
