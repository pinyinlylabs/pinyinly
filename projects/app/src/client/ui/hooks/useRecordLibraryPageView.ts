import { useRizzle } from "@/client/ui/hooks/useRizzle";
import type { HanziText } from "@/data/model";
import { libraryPageViewSetting } from "@/data/userSettings";
import { nanoid } from "@/util/nanoid";
import { useEffect } from "react";

/**
 * Record a visit to a Library character or word page in profile history.
 * Reads the authoritative current setting from Replicache to skip consecutive duplicates.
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

    void (async () => {
      try {
        const existing = await r.replicache.query(async (tx) =>
          r.query.setting.get(tx, { key: settingKey }),
        );
        if (abortController.signal.aborted) {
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
      } catch (error: unknown) {
        console.error(`Failed to record library page view:`, error);
      }
    })();

    return () => {
      abortController.abort();
    };
  }, [hanzi, r]);
}
