import { HeaderContext } from "@/client/ui/contexts";
import { ExampleStack, LittlePrimaryHeader } from "@/client/ui/demo/components";
import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { use } from "react";
import { ScrollView } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { cn } from "tailwind-variants";

export default function HeaderProviderDemo() {
  return (
    <View className="flex-1 gap-4">
      <LittlePrimaryHeader title="HeaderProvider Title Scroll Trigger" />

      <View className="flex-row flex-wrap">
        <ExampleStack title="Large sections" showFrame>
          <HeaderProviderScrollDemo
            sections={[
              {
                title: `Character`,
                summary: `Top-level character overview and decomposition.`,
              },
              {
                title: `Pronunciation`,
                summary: `Pinyin hints, tone clues, and sound associations.`,
              },
              {
                title: `Usage`,
                summary: `Example words and sentence-style context.`,
              },
              {
                title: `Memory Story`,
                summary: `Mnemonic imagery and personal memory hooks.`,
              },
            ]}
          />
        </ExampleStack>

        <ExampleStack title="Dense trigger changes" showFrame>
          <HeaderProviderScrollDemo
            sections={[
              {
                title: `Overview`,
                summary: `Fast section transitions for trigger precedence testing.`,
              },
              {
                title: `Radicals`,
                summary: `Components and positional clues in compact form.`,
              },
              {
                title: `Examples`,
                summary: `Short usage snippets with quick title switching.`,
              },
              {
                title: `Review`,
                summary: `Checklist recap with rapid trigger updates.`,
              },
            ]}
            compact
          />
        </ExampleStack>

        <ExampleStack title="Breadcrumbs crossfade" showFrame>
          <HeaderProviderBreadcrumbsDemo />
        </ExampleStack>
      </View>
    </View>
  );
}

function HeaderProviderScrollDemo({
  sections,
  compact = false,
}: {
  sections: readonly { title: string; summary: string }[];
  compact?: boolean;
}) {
  return (
    <View className="h-140 w-105 overflow-hidden rounded-lg border border-fg/10 bg-bg">
      <HeaderProvider>
        <View
          className={`
            sticky top-0 z-10 h-13 flex-row items-center border-b border-fg/10 bg-bg/95 px-4
          `}
        >
          <Text className="pyly-body text-muted-fg">Floating title:</Text>
          <View className="w-2" />
          <View className="flex-1">
            <HeaderProvider.TitleText className="pyly-body-heading text-fg-loud" />
          </View>
        </View>

        <ScrollView contentContainerClassName="gap-6 p-4 pb-10">
          <View className="rounded-lg border border-fg/10 bg-fg/5 p-3">
            <Text className="pyly-body-dt text-muted-fg">
              Scroll to see the header title switch to the most recently
              scrolled-off trigger.
            </Text>
          </View>

          {sections.map((section) => (
            <View key={section.title} className="gap-3">
              <Text className="pyly-body-heading">{section.title}</Text>
              <HeaderProvider.ScrollTrigger title={section.title} />

              <Text className="pyly-body text-muted-fg">{section.summary}</Text>

              <View
                className={
                  compact
                    ? `h-30 rounded-lg border border-fg/10 bg-fg/5`
                    : `h-55 rounded-lg border border-fg/10 bg-fg/5`
                }
              />
            </View>
          ))}
        </ScrollView>
      </HeaderProvider>
    </View>
  );
}

function HeaderProviderBreadcrumbsDemo() {
  return (
    <View className="h-140 w-105 overflow-hidden rounded-lg border border-fg/10 bg-bg">
      <HeaderProvider breadcrumbsSlotEnabled>
        <BreadcrumbsDemoHeader />

        <ScrollView contentContainerClassName="gap-4 p-4 pb-10">
          <HeaderProvider.Breadcrumbs>
            <HeaderProvider.Breadcrumbs.Item href="/skills">
              Skills
            </HeaderProvider.Breadcrumbs.Item>
            <HeaderProvider.Breadcrumbs.Item href="/skills/bookmark">
              Bookmarks
            </HeaderProvider.Breadcrumbs.Item>
          </HeaderProvider.Breadcrumbs>
          <HeaderProvider.ScrollTrigger title="Bookmarks" />

          <Text className="pyly-body-dt text-muted-fg">
            Scroll down to crossfade the header from breadcrumbs to the centered
            title.
          </Text>

          {Array.from({ length: 6 }, (_, index) => (
            <View
              key={index}
              className="h-28 rounded-lg border border-fg/10 bg-fg/5 p-3"
            >
              <Text className="pyly-body-caption text-muted-fg">
                Item {index + 1}
              </Text>
            </View>
          ))}
        </ScrollView>
      </HeaderProvider>
    </View>
  );
}

function BreadcrumbsDemoHeader() {
  const showTitle = use(HeaderContext)?.showTitle ?? false;

  return (
    <View className="sticky top-0 z-10 h-13 flex-row items-center border-b border-fg/10 bg-bg/95 px-4">
      <View
        className={cn(
          `min-w-0 flex-1 transition-opacity duration-150`,
          showTitle ? `pointer-events-none opacity-0` : `opacity-100`,
        )}
      >
        <HeaderProvider.BreadcrumbsSlot />
      </View>
      <View className="pointer-events-none absolute inset-0 items-center justify-center">
        <HeaderProvider.TitleText
          className="pyly-body-heading text-fg-loud"
          numberOfLines={1}
        />
      </View>
    </View>
  );
}
