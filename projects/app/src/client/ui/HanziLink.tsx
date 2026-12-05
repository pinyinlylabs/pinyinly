import type { HanziText } from "@/data/model";
import { useRouter } from "expo-router";
import type { PropsWithChildren } from "react";
import { use } from "react";
import { Text } from "@/client/ui/Text";
import { cn } from "tailwind-variants";
import { PageSheetModalContext } from "@/client/ui/contexts";
import { useLibraryNavigation } from "./LibraryNavigationContext";
import { libraryEntryHref } from "./libraryRoutes";

export const HanziLink = ({
  hanzi,
  meaningKey,
  className,
  children,
}: PropsWithChildren<{
  hanzi: HanziText;
  meaningKey?: string | null;
  className?: string;
}>) => {
  const router = useRouter();
  const { presentation } = useLibraryNavigation();
  const pageSheetModal = use(PageSheetModalContext);

  const href = libraryEntryHref({
    hanzi,
    meaningKey,
    modal: presentation === `modal`,
  });

  return (
    <Text
      className={cn(`pyly-ref`, className)}
      onPress={() => {
        pageSheetModal?.dismiss();
        router.push(href);
      }}
    >
      {children}
    </Text>
  );
};
