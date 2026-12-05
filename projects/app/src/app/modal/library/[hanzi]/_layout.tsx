import { LibraryHanziModalScreenLayout } from "@/client/ui/LibraryModalSheetFrame";
import { useLibraryNavigation } from "@/client/ui/LibraryNavigationContext";
import { Slot, useNavigation, useRouter } from "expo-router";

export default function ModalLibraryEntryLayout() {
  const navigation = useNavigation();
  const router = useRouter();
  const { dismissModal } = useLibraryNavigation();
  const canGoBack = (navigation.getState()?.index ?? 0) > 0;

  function handleGoBack() {
    if (canGoBack) {
      navigation.goBack();
    }
  }

  function handleDismiss() {
    if (dismissModal != null) {
      dismissModal();
      return;
    }
    router.back();
  }

  return (
    <LibraryHanziModalScreenLayout
      canGoBack={canGoBack}
      onGoBack={handleGoBack}
      onDismiss={handleDismiss}
    >
      <Slot />
    </LibraryHanziModalScreenLayout>
  );
}
