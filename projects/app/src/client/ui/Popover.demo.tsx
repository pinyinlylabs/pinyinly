import { ExampleStack, LittlePrimaryHeader } from "@/client/ui/demo/components";
import { Icon } from "@/client/ui/Icon";
import { Lozenge } from "@/client/ui/Lozenge";
import { Popover } from "@/client/ui/Popover";
import { RectButton } from "@/client/ui/RectButton";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";

const sampleRows = Array.from({ length: 15 }, (_, index) => ({
  id: index + 1,
  name: `Skill item ${index + 1}`,
  status: index < 3 ? `Mastered` : index < 8 ? `Learning` : `Not started`,
}));

export default () => (
  <View className="flex-1 gap-4">
    <LittlePrimaryHeader title="Responsive" />

    <View className="flex-row flex-wrap">
      <ExampleStack title="Responsive (auto by viewport)" showFrame>
        <Popover>
          <Popover.Trigger asChild>
            <Lozenge
              color="blue"
              progress={0.45}
              accessibilityRole="button"
              accessibilityLabel="Novice proficiency details"
              onPress={(event) => {
                event.stopPropagation();
              }}
            >
              Novice
            </Lozenge>
          </Popover.Trigger>
          <Popover.Content
            accessibilityLabel="Novice proficiency details"
            popoverClassName="w-80"
          >
            <Text
              className="
                font-sans text-lg font-semibold text-fg-loud

                sm:text-sm
              "
            >
              Novice
            </Text>
            <Text className="font-sans text-sm text-fg">
              You&apos;re beginning to learn this word.
            </Text>
            <Text className="font-sans text-sm text-muted-fg">
              On desktop (640px+) this opens as an anchored popover that stays
              open until you click outside or press Escape. On mobile (under
              640px), it presents as a centered floating card with a dimmed
              backdrop.
            </Text>
          </Popover.Content>
        </Popover>
      </ExampleStack>
    </View>

    <LittlePrimaryHeader title="Forced Presentations" />

    <View className="flex-row flex-wrap">
      <ExampleStack title="Mobile modal (scrollable list)" showFrame>
        <Popover presentation="modal">
          <Popover.Trigger asChild>
            <RectButton variant="filled" iconStart="medal">
              Open modal
            </RectButton>
          </Popover.Trigger>
          <Popover.Content
            accessibilityLabel="Proficiency breakdown"
            header={
              <View className="gap-3">
                <View className="size-12 items-center justify-center rounded-full bg-fg/10">
                  <Icon icon="medal" size={24} />
                </View>
                <View className="gap-1">
                  <Text className="font-sans text-xl font-bold text-fg-loud">
                    15 Skill Checks
                  </Text>
                  <Text className="font-sans text-sm text-muted-fg">
                    Scroll inside the centered floating card, or tap outside to
                    dismiss.
                  </Text>
                </View>
              </View>
            }
          >
            <View className="gap-3">
              {sampleRows.map((row) => (
                <View
                  key={row.id}
                  className="flex-row items-center justify-between gap-3 py-1"
                >
                  <View className="flex-row items-center gap-3">
                    <View className="size-8 items-center justify-center rounded-full bg-blue/15">
                      <Text className="font-sans text-xs font-semibold text-blue">
                        {row.id}
                      </Text>
                    </View>
                    <Text className="font-sans text-base text-fg">
                      {row.name}
                    </Text>
                  </View>
                  <Text className="font-sans text-xs text-muted-fg">
                    {row.status}
                  </Text>
                </View>
              ))}
            </View>
          </Popover.Content>
        </Popover>
      </ExampleStack>

      <ExampleStack title="Desktop popover (anchored)" showFrame>
        <Popover presentation="popover">
          <Popover.Trigger asChild>
            <RectButton variant="outline" iconStart="help-circled">
              Details
            </RectButton>
          </Popover.Trigger>
          <Popover.Content
            accessibilityLabel="Long-form explanation"
            popoverClassName="w-80"
          >
            <Text className="font-sans text-sm font-semibold text-fg-loud">
              Long-form explanation
            </Text>
            <Text className="font-sans text-sm text-fg">
              Anchored popovers open on click and remain open until dismissed by
              clicking outside or pressing Escape, so users can read or scroll
              comfortably without losing their place on hover-out.
            </Text>
          </Popover.Content>
        </Popover>
      </ExampleStack>
    </View>
  </View>
);
