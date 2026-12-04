import { breakpoints } from "@/client/ui/breakpoints";
import { BuildTimestampStamp } from "@/client/ui/BuildTimestampStamp";
import { DropdownMenu, useDropdownMenu } from "@/client/ui/DropdownMenu";
import { useVisualViewportSize } from "@/client/ui/hooks/useVisualViewportSize";
import { Icon } from "@/client/ui/Icon";
import {
  MobileSearchModal,
  MobileSearchTrigger,
} from "@/client/ui/MobileSearchControl";
import { navItems } from "@/client/ui/navItems";
import { RectButton } from "@/client/ui/RectButton";
import { surfaceClass } from "@/client/ui/surfaceStyles";
import { Text } from "@/client/ui/Text";
import { UserSettingToggleGuard } from "@/client/ui/UserSettingToggleGuard";
import { View } from "@/client/ui/View";
import type { Href } from "expo-router";
import { Link, usePathname } from "expo-router";
import type { ReactNode } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { Platform, Pressable } from "react-native";
import { cn } from "tailwind-variants";

/**
 * Check if a pathname should highlight a navigation item.
 * Returns true if the pathname matches the href or is a child route.
 */
function isNavItemActive(pathname: string, href: string): boolean {
  if (pathname === href) {
    return true;
  }
  if (pathname.startsWith(href + `/`)) {
    return true;
  }
  return false;
}

export function NavMenuTrigger({
  closeOnDesktop = false,
}: {
  closeOnDesktop?: boolean;
}) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(``);
  const closingForSearchRef = useRef(false);

  return (
    <>
      <DropdownMenu hideIfEmpty={false}>
        <NavMenuAutoClose closeOnDesktop={closeOnDesktop} />
        <DropdownMenu.Trigger asChild>
          <RectButton
            variant="bare"
            iconStart="menu"
            iconSize={32}
            accessibilityLabel="Open menu"
            className="size-8 p-0"
          />
        </DropdownMenu.Trigger>
        <DropdownMenu.Content
          align="start"
          sideOffset={10}
          className="w-68 max-w-[calc(100vw-32px)]"
          onCloseAutoFocus={(event) => {
            if (closingForSearchRef.current) {
              closingForSearchRef.current = false;
              event.preventDefault();
            }
          }}
        >
          <NavMenuContent
            searchQuery={searchQuery}
            onChangeSearchQuery={setSearchQuery}
            onOpenSearch={() => {
              closingForSearchRef.current = true;
              setIsSearchOpen(true);
            }}
          />
        </DropdownMenu.Content>
      </DropdownMenu>

      <MobileSearchModal
        isOpen={isSearchOpen}
        query={searchQuery}
        onChangeQuery={setSearchQuery}
        onClose={() => {
          setSearchQuery(``);
          setIsSearchOpen(false);
        }}
      />
    </>
  );
}

function NavMenuAutoClose({ closeOnDesktop }: { closeOnDesktop: boolean }) {
  const { open, close } = useDropdownMenu();
  const pathName = usePathname();
  const previousPathNameRef = useRef(pathName);

  const visualViewport = useVisualViewportSize();
  const isSm = visualViewport != null && visualViewport.width >= breakpoints.sm;

  useLayoutEffect(() => {
    if (closeOnDesktop && open && isSm) {
      close();
    }
  }, [close, closeOnDesktop, isSm, open]);

  useLayoutEffect(() => {
    if (open && previousPathNameRef.current !== pathName) {
      close();
    }
    previousPathNameRef.current = pathName;
  }, [close, open, pathName]);

  return null;
}

function NavMenuContent({
  searchQuery,
  onChangeSearchQuery,
  onOpenSearch,
}: {
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  onOpenSearch: () => void;
}) {
  const { close } = useDropdownMenu();

  return (
    <View className="w-full gap-3">
      <View className="flex-row items-center justify-between pr-0.5 pl-1.5">
        <Text className="pyly-body-heading">Pinyinly</Text>
        <MobileSearchTrigger
          query={searchQuery}
          onChangeQuery={onChangeSearchQuery}
          onOpen={() => {
            onOpenSearch();
            close();
          }}
        />
      </View>

      <View className="w-full gap-2.5">
        {navItems
          .filter((section) => section.primary === true)
          .map((section, sectionIndex) => (
            <View
              key={sectionIndex}
              className={cn(
                surfaceClass({ edge: `outline` }),
                `w-full overflow-hidden`,
              )}
            >
              {section.items.map((item, itemIndex) => (
                <UserSettingToggleGuard key={itemIndex} setting={item.guard}>
                  <MobileNavItem
                    name={item.name}
                    href={item.href}
                    lozenge={item.lozenge}
                    onNavigate={close}
                  />
                </UserSettingToggleGuard>
              ))}
            </View>
          ))}
      </View>

      <View className="w-full">
        <View className="items-start px-4">
          {navItems
            .filter((section) => section.primary !== true)
            .map((section, sectionIndex) => (
              <View key={sectionIndex}>
                {section.items.map((item, itemIndex) => (
                  <UserSettingToggleGuard key={itemIndex} setting={item.guard}>
                    <MobileNavSubtleItem
                      name={item.name}
                      href={item.href}
                      onNavigate={close}
                    />
                  </UserSettingToggleGuard>
                ))}
              </View>
            ))}
        </View>
        {Platform.OS === `web` ? <BuildTimestampStamp /> : null}
      </View>
    </View>
  );
}

function MobileNavItem({
  name,
  href,
  lozenge,
  onNavigate,
}: {
  name: string;
  href: Href;
  lozenge: ReactNode;
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const isActive = isNavItemActive(pathname, href as string);

  return (
    <Link href={href} asChild>
      <Pressable
        onPress={onNavigate}
        className={`
          w-full flex-row items-center py-2.5 pr-3 pl-4

          hover:bg-fg/10

          active:bg-fg/10
        `}
      >
        <View className="relative flex-row items-center gap-2">
          <Text className="pyly-button-outline">{name}</Text>
          {lozenge}
        </View>
        <View className="flex-1 items-end">
          {isActive ? <Icon icon="check" size={24} /> : null}
        </View>
      </Pressable>
    </Link>
  );
}

function MobileNavSubtleItem({
  name,
  href,
  onNavigate,
}: {
  name: string;
  href: Href;
  onNavigate: () => void;
}) {
  return (
    <Link href={href} asChild>
      <Pressable onPress={onNavigate}>
        <Text
          className={`font-sans text-sm/[32px] font-bold text-muted-fg uppercase`}
        >
          {name}
        </Text>
      </Pressable>
    </Link>
  );
}
