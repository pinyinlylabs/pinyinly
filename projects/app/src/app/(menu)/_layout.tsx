import { HeaderContext } from "@/client/ui/contexts";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { LibraryNavigationContext } from "@/client/ui/LibraryNavigationContext";
import { NavMenuTrigger } from "@/client/ui/MobileNavMenu";
import { BuildTimestampStamp } from "@/client/ui/BuildTimestampStamp";
import { UserSettingToggleGuard } from "@/client/ui/UserSettingToggleGuard";
import { navItems } from "@/client/ui/navItems";
import { QuickSearchButton } from "@/client/ui/QuickSearchButton";
import { RectButton } from "@/client/ui/RectButton";
import { surfaceClass } from "@/client/ui/surfaceStyles";
import { MobileSearchControl } from "@/client/ui/MobileSearchControl";
import type { Href } from "expo-router";
import { Link, Stack, usePathname } from "expo-router";
import type { ReactNode } from "react";
import { Fragment, use, useState } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { Platform, Pressable, ScrollView } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { cn, tv } from "tailwind-variants";
import Reanimated, { FadeIn, FadeOut } from "react-native-reanimated";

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

export default function MenuLayout() {
  return (
    <LibraryNavigationContext.Provider value={{ presentation: `page` }}>
      <HeaderProvider actionsSlotEnabled breadcrumbsSlotEnabled>
        <MenuLayoutContent />
      </HeaderProvider>
    </LibraryNavigationContext.Provider>
  );
}

function MenuLayoutContent() {
  const [isHeaderBackgroundVisible, setIsHeaderBackgroundVisible] =
    useState(false);

  function handleMenuScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const shouldShowBackground = event.nativeEvent.contentOffset.y > 8;
    setIsHeaderBackgroundVisible((prev) => {
      if (prev === shouldShowBackground) {
        return prev;
      }
      return shouldShowBackground;
    });
  }

  return (
    <View
      className={`
        flex-1 items-stretch self-stretch

        md:flex-row
      `}
    >
      {/* Mobile header nav */}
      <ScrollView
        onScroll={handleMenuScroll}
        scrollEventThrottle={16}
        contentContainerClassName={`
          flex-row pt-safe-offset-16 px-safe-or-4

          sm:py-safe-offset-5
        `}
      >
        {/* Left side */}
        <View
          className={`
            hidden

            sm:flex sm:min-w-60 sm:items-end sm:pr-8

            menu-lg:flex-1
          `}
        >
          <View className="sticky top-safe-offset-5 items-end">
            <View className="mb-5 h-8 justify-center pr-4">
              <Link href="/learn" asChild>
                <RectButton variant="bare" iconStart="arrow-return-left">
                  Back to practice
                </RectButton>
              </Link>
            </View>

            <QuickSearchButton className="mb-4" />

            <View
              className={cn(
                surfaceClass({ edge: `outline` }),
                `w-full items-stretch overflow-hidden py-3`,
              )}
            >
              {navItems
                .filter((section) => section.primary === true)
                .map((section, sectionIndex) => (
                  <Fragment key={sectionIndex}>
                    {section.title == null ? null : (
                      <View className="my-2 h-px bg-fg/5" />
                    )}
                    {section.items.map((item, itemIndex) => (
                      <UserSettingToggleGuard
                        key={itemIndex}
                        setting={item.guard}
                      >
                        <DesktopNavItem
                          name={item.name}
                          href={item.href}
                          lozenge={item.lozenge}
                        />
                      </UserSettingToggleGuard>
                    ))}
                  </Fragment>
                ))}
            </View>

            {navItems
              .filter((section) => section.primary !== true)
              .map((section, sectionIndex) => (
                <Fragment key={sectionIndex}>
                  {sectionIndex === 0 ? null : (
                    <View className="invisible min-h-10 flex-1" />
                  )}
                  <View
                    className={
                      sectionIndex === 0
                        ? `mt-3 items-end px-5`
                        : `items-end px-5`
                    }
                  >
                    {section.items.map((item, itemIndex) => (
                      <UserSettingToggleGuard
                        key={itemIndex}
                        setting={item.guard}
                      >
                        <DesktopNavSubtleItem
                          name={item.name}
                          href={item.href}
                          lozenge={undefined}
                        />
                      </UserSettingToggleGuard>
                    ))}
                  </View>
                </Fragment>
              ))}
            {Platform.OS === `web` ? <BuildTimestampStamp /> : null}
          </View>
        </View>

        {/* Middle */}
        <MiddleColumn>
          <Stack screenOptions={{ headerShown: false }} />
        </MiddleColumn>

        {/* Right side */}
        <View
          className={`
            hidden

            sm:flex

            menu-lg:flex-1
          `}
        ></View>
      </ScrollView>

      {/* Mobile header nav */}
      <MobileFloatingTitle
        className="sm:hidden"
        isBackgroundVisible={isHeaderBackgroundVisible}
        leftButton={<NavMenuTrigger closeOnDesktop />}
        rightButton={
          <View className="flex-row items-center gap-2">
            <MobileSearchControl />
            <HeaderProvider.ActionsSlot />
          </View>
        }
      />

      <DesktopFloatingHeader isBackgroundVisible={isHeaderBackgroundVisible} />
    </View>
  );
}

function MiddleColumn({ children }: { children: ReactNode }) {
  const hasBreadcrumbs = use(HeaderContext)?.hasBreadcrumbs ?? false;

  return (
    <View
      className={cn(
        `
          flex-1

          menu-lg:w-150 menu-lg:max-w-150 menu-lg:flex-none
        `,
        hasBreadcrumbs && `sm:pt-13`,
      )}
    >
      {children}
    </View>
  );
}

function DesktopFloatingHeader({
  isBackgroundVisible,
}: {
  isBackgroundVisible: boolean;
}) {
  const headerContext = use(HeaderContext);
  const hasActions = headerContext?.hasActions ?? false;
  const hasBreadcrumbs = headerContext?.hasBreadcrumbs ?? false;
  const showTitle = headerContext?.showTitle ?? false;

  if (!hasBreadcrumbs && !hasActions && !showTitle) {
    return null;
  }

  return (
    <Reanimated.View
      entering={FadeIn.duration(100)}
      exiting={FadeOut.duration(100)}
      className={`
        pointer-events-none hidden

        sm:flex
      `}
      style={{
        position: `fixed`,
        left: 0,
        right: 0,
        top: 0,
        zIndex: 20,
      }}
    >
      <View className="pointer-events-none size-full flex-row">
        <View
          className={`
            hidden

            sm:ml-safe-or-4 sm:flex sm:min-w-60 sm:pr-8

            menu-lg:flex-1
          `}
        ></View>

        <View
          className={`
            relative flex-1 pt-safe-offset-2

            menu-lg:w-150 menu-lg:max-w-150 menu-lg:flex-none
          `}
        >
          {isBackgroundVisible || showTitle ? (
            <Reanimated.View
              entering={FadeIn.duration(100)}
              exiting={FadeOut.duration(100)}
              className={`
                pointer-events-none absolute -inset-x-2 top-0 -bottom-10 bg-bg/90
                [mask-image:linear-gradient(to_top,transparent,black_50%,black)] backdrop-blur-sm
              `}
            />
          ) : null}

          <View className="pointer-events-none relative h-14 flex-row items-center">
            <View
              className={cn(
                `min-w-0 flex-1 pr-2 transition-opacity duration-150`,
                hasBreadcrumbs && !showTitle
                  ? `pointer-events-auto opacity-100`
                  : `pointer-events-none opacity-0`,
              )}
              aria-hidden={showTitle || !hasBreadcrumbs}
            >
              <HeaderProvider.BreadcrumbsSlot />
            </View>

            {hasActions ? (
              <View className="pointer-events-auto shrink-0 flex-row items-center justify-end">
                <HeaderProvider.ActionsSlot />
              </View>
            ) : null}

            {showTitle ? (
              <Reanimated.View
                entering={FadeIn.duration(150)}
                exiting={FadeOut.duration(150)}
                className={cn(
                  `pointer-events-none absolute inset-y-0 items-center justify-center`,
                  hasActions ? `inset-x-16` : `inset-x-0`,
                )}
              >
                <HeaderProvider.TitleText
                  className="pyly-body-title"
                  numberOfLines={1}
                />
              </Reanimated.View>
            ) : null}
          </View>
        </View>

        <View
          className={`
            hidden

            sm:mr-safe-or-4 sm:flex

            menu-lg:flex-1
          `}
        ></View>
      </View>
    </Reanimated.View>
  );
}

interface NavItemProps {
  name: string;
  href: Href;
  lozenge: ReactNode;
}

const DesktopNavItem = ({ name, href, lozenge }: NavItemProps) => {
  const pathname = usePathname();
  const isActive = isNavItemActive(pathname, href as string);

  return (
    <Link href={href} asChild>
      <Pressable className={buttonContainerClass({ isFocused: isActive })}>
        <View className="relative flex-row items-center gap-2">
          <Text className="font-sans text-sm/normal font-bold uppercase">
            {name}
          </Text>
          {lozenge}
        </View>
      </Pressable>
    </Link>
  );
};

const DesktopNavSubtleItem = ({ name, href }: NavItemProps) => {
  return (
    <Link href={href} asChild>
      <Pressable>
        <Text
          className={`font-sans text-sm/[32px] font-bold text-muted-fg uppercase`}
        >
          {name}
        </Text>
      </Pressable>
    </Link>
  );
};

function MobileFloatingTitle({
  leftButton,
  rightButton,
  isBackgroundVisible,
  className,
}: {
  leftButton?: ReactNode;
  rightButton?: ReactNode;
  isBackgroundVisible: boolean;
  className?: string;
}) {
  const headerContext = use(HeaderContext);
  const hasActions = headerContext?.hasActions ?? false;
  const hasBreadcrumbs = headerContext?.hasBreadcrumbs ?? false;
  const showTitle = headerContext?.showTitle ?? false;

  return (
    <Reanimated.View
      entering={FadeIn.duration(100)}
      exiting={FadeOut.duration(100)}
      className={cn(`pointer-events-none`, className)}
      style={{
        position: `fixed`,
        left: 0,
        right: 0,
        top: 0,
        zIndex: 20,
      }}
    >
      <View className="pointer-events-none pt-safe-offset-2 px-safe-or-4">
        {isBackgroundVisible || showTitle ? (
          <Reanimated.View
            entering={FadeIn.duration(100)}
            exiting={FadeOut.duration(100)}
            className={`
              pointer-events-none absolute -inset-x-2 top-0 -bottom-4 bg-bg/90
              [mask-image:linear-gradient(to_top,transparent,black_50%,black)] backdrop-blur-sm
            `}
          />
        ) : null}

        <View className="pointer-events-none relative h-14 flex-row items-center">
          {leftButton == null ? null : (
            <View className="pointer-events-auto shrink-0 flex-row items-center justify-start pr-2">
              {leftButton}
            </View>
          )}
          <View
            className={cn(
              `min-w-0 flex-1 pr-2 transition-opacity duration-150`,
              hasBreadcrumbs && !showTitle
                ? `pointer-events-auto opacity-100`
                : `pointer-events-none opacity-0`,
            )}
            aria-hidden={showTitle || !hasBreadcrumbs}
          >
            <HeaderProvider.BreadcrumbsSlot />
          </View>
          <View className="pointer-events-auto shrink-0 flex-row items-center justify-end">
            {rightButton ?? null}
          </View>
          {showTitle ? (
            <Reanimated.View
              entering={FadeIn.duration(150)}
              exiting={FadeOut.duration(150)}
              className={cn(
                `pointer-events-none absolute inset-y-0 items-center justify-center`,
                hasActions ? `inset-x-28` : `inset-x-14`,
              )}
            >
              <HeaderProvider.TitleText
                className="pyly-body-title"
                numberOfLines={1}
              />
            </Reanimated.View>
          ) : null}
        </View>
      </View>
    </Reanimated.View>
  );
}

const buttonContainerClass = tv({
  base: `
    h-8 flex-row items-center justify-end px-6

    hover:bg-fg/5
  `,
  variants: {
    isFocused: {
      true: `bg-fg/10`,
    },
  },
});
