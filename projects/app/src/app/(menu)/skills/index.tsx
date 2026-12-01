import { HeaderProvider } from "@/client/ui/HeaderProvider";
import { Icon } from "@/client/ui/Icon";
import { SectionTitle } from "@/client/ui/SectionTitle";
import { Link } from "expo-router";
import { Pressable } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";

export default function SkillsPage() {
  return (
    <>
      <HeaderProvider.Breadcrumbs>
        <HeaderProvider.Breadcrumbs.Item href="/skills">
          Skills
        </HeaderProvider.Breadcrumbs.Item>
      </HeaderProvider.Breadcrumbs>

      <HeaderProvider.ScrollTrigger title="Skills" />

      <View className="gap-5">
        <View className="gap-2">
          <Link href="/skills/bookmark" asChild>
            <Pressable
              className={`
                flex-row items-center justify-between rounded-lg border border-fg/10 bg-bg-high px-4
                py-3

                hover:bg-fg/5
              `}
            >
              <Text className="pyly-body-title text-fg-loud">Bookmarks</Text>
              <Icon icon="chevron-right" size={16} />
            </Pressable>
          </Link>
        </View>

        <View className="gap-2">
          <SectionTitle>HSK</SectionTitle>
          {([1, 2, 3, 4] as const).map((level) => (
            <Link href={`/skills/hsk/${level}`} asChild key={level}>
              <Pressable
                className={`
                  flex-row items-center justify-between rounded-xl border border-fg/10 bg-bg-high
                  px-4 py-3

                  hover:bg-fg/5
                `}
              >
                <View className="flex-row items-center gap-3">
                  <Text className="pyly-body-title text-fg-loud">{`HSK ${level}`}</Text>
                </View>
                <Text className="pyly-body-caption text-muted-fg">Open</Text>
              </Pressable>
            </Link>
          ))}
        </View>
      </View>
    </>
  );
}
