import { LibraryModalSheetFrame } from "@/client/ui/LibraryModalSheetFrame";
import { LibraryNavigationContext } from "@/client/ui/LibraryNavigationContext";
import { canonicalLibraryHrefFromModalPathname } from "@/client/ui/libraryRoutes";
import {
  Redirect,
  Stack,
  useNavigation,
  usePathname,
  useRootNavigationState,
  useRouter,
} from "expo-router";

export default function ModalLayout() {
  const navigation = useNavigation();
  const rootNavigationState = useRootNavigationState();
  const pathname = usePathname();
  const router = useRouter();

  const hasUnderlyingRoute = rootNavigationState.routes.length > 1;
  if (!hasUnderlyingRoute) {
    return <Redirect href={canonicalLibraryHrefFromModalPathname(pathname)} />;
  }

  function dismissModal() {
    if (navigation.canGoBack()) {
      navigation.dispatch({
        type: `POP`,
        payload: { count: 1 },
      });
      return;
    }
    router.replace(`/library`);
  }

  return (
    <LibraryNavigationContext.Provider
      value={{
        presentation: `modal`,
        dismissModal,
      }}
    >
      <LibraryModalSheetFrame onDismiss={dismissModal}>
        <Stack screenOptions={{ headerShown: false }} />
      </LibraryModalSheetFrame>
    </LibraryNavigationContext.Provider>
  );
}
