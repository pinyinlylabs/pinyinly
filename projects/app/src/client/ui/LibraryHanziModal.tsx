import type { HanziText } from "@/data/model";
import { devToolsSlowQuerySleepIfEnabled } from "@/util/devtools";
import { lazy } from "react";
import { PageSheetModal } from "./PageSheetModal";

export const LibraryHanziModal = ({
  hanzi,
  onDismiss,
  devUiSnapshotMode,
}: {
  hanzi: HanziText;
  onDismiss: () => void;
  devUiSnapshotMode?: boolean;
}) => {
  return (
    <PageSheetModal
      onDismiss={onDismiss}
      devUiSnapshotMode={devUiSnapshotMode}
      suspenseFallback={null}
    >
      {({ dismiss }) => (
        <LibraryHanziModalImpl
          hanzi={hanzi}
          onDismiss={dismiss}
          onModalDismiss={onDismiss}
        />
      )}
    </PageSheetModal>
  );
};

const LibraryHanziModalImpl = lazy(async () => {
  await devToolsSlowQuerySleepIfEnabled();

  const { LibraryHanziModalImpl } = await import(`./LibraryHanziModalImpl`);
  return { default: LibraryHanziModalImpl };
});
