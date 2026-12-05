import { ExampleStack, LittlePrimaryHeader } from "@/client/ui/demo/components";
import { RectButton } from "@/client/ui/RectButton";
import { Text } from "@/client/ui/Text";
import { TitledBox } from "@/client/ui/TitledBox";
import { View } from "@/client/ui/View";
import { useState } from "react";

function ControlledTitledBoxExample() {
  const [activeTabId, setActiveTabId] = useState<`components` | `strokes`>(
    `components`,
  );

  return (
    <View className="w-100 gap-3">
      <View className="flex-row gap-2">
        <RectButton
          variant={activeTabId === `components` ? `filled` : `outline`}
          onPress={() => {
            setActiveTabId(`components`);
          }}
        >
          Select Components
        </RectButton>
        <RectButton
          variant={activeTabId === `strokes` ? `filled` : `outline`}
          onPress={() => {
            setActiveTabId(`strokes`);
          }}
        >
          Select Strokes
        </RectButton>
      </View>

      <TitledBox
        title="Character"
        activeTabId={activeTabId}
        onTabChange={setActiveTabId}
        tabs={[
          {
            id: `components`,
            label: `Components`,
            content: (
              <View className="p-4">
                <Text className="pyly-body">
                  Controlled components tab content.
                </Text>
              </View>
            ),
          },
          {
            id: `strokes`,
            label: `Strokes`,
            content: (
              <View className="p-4">
                <Text className="pyly-body">
                  Controlled strokes tab content.
                </Text>
              </View>
            ),
          },
        ]}
      />
    </View>
  );
}

export default () => (
  <View className="flex-1 gap-4">
    <LittlePrimaryHeader title="Untabbed" />

    <View className="flex-row flex-wrap">
      <ExampleStack title="Standard TitledBox" showFrame>
        <TitledBox
          title="Character components"
          bottomCaption="Optional caption displayed below the box."
          className="w-100"
        >
          <View className="p-4">
            <Text className="pyly-body">Standard untabbed box content.</Text>
          </View>
        </TitledBox>
      </ExampleStack>

      <ExampleStack title="Single-tab fallback" showFrame>
        <TitledBox
          title="Character"
          className="w-100"
          tabs={[
            {
              id: `strokes`,
              label: `Strokes`,
              standaloneTitle: `Strokes`,
              content: (
                <View className="p-4">
                  <Text className="pyly-body">
                    When only one tab is provided, the tab bar is omitted and
                    standaloneTitle is shown.
                  </Text>
                </View>
              ),
            },
          ]}
        />
      </ExampleStack>
    </View>

    <LittlePrimaryHeader title="Tabbed" />

    <View className="flex-row flex-wrap">
      <ExampleStack title="Two tabs (Character)" showFrame>
        <TitledBox
          title="Character"
          className="w-100"
          tabs={[
            {
              id: `components`,
              label: `Components`,
              content: (
                <View className="p-4">
                  <Text className="pyly-body">
                    Component tiles render here.
                  </Text>
                </View>
              ),
            },
            {
              id: `strokes`,
              label: `Strokes`,
              content: (
                <View className="p-4">
                  <Text className="pyly-body">
                    Stroke order tiles render here.
                  </Text>
                </View>
              ),
            },
          ]}
        />
      </ExampleStack>

      <ExampleStack title="Three tabs" showFrame>
        <TitledBox
          title="Similar items"
          defaultTabId="visually"
          className="w-100"
          tabs={[
            {
              id: `meaning`,
              label: `Meaning`,
              content: (
                <View className="p-4">
                  <Text className="pyly-body">Meaning tab content.</Text>
                </View>
              ),
            },
            {
              id: `visually`,
              label: `Visually`,
              content: (
                <View className="p-4">
                  <Text className="pyly-body">
                    Visually similar tab content.
                  </Text>
                </View>
              ),
            },
            {
              id: `pronunciation`,
              label: `Pronunciation`,
              content: (
                <View className="p-4">
                  <Text className="pyly-body">Pronunciation tab content.</Text>
                </View>
              ),
            },
          ]}
        />
      </ExampleStack>
    </View>

    <LittlePrimaryHeader title="Controlled & Per-Tab Metadata" />

    <View className="flex-row flex-wrap">
      <ExampleStack title="Controlled tabs" showFrame>
        <ControlledTitledBoxExample />
      </ExampleStack>

      <ExampleStack title="Per-tab caption & headerAction" showFrame>
        <TitledBox
          title="Character"
          bottomCaption="Fallback caption."
          headerAction={{
            label: `Default`,
            onPress: () => {},
          }}
          className="w-100"
          tabs={[
            {
              id: `components`,
              label: `Components`,
              bottomCaption: `Tap a component to animate or inspect.`,
              headerAction: {
                label: `Edit`,
                variant: `bare`,
                iconStart: `pencil`,
                onPress: () => {},
              },
              content: (
                <View className="p-4">
                  <Text className="pyly-body">
                    Uses per-tab headerAction and bottomCaption.
                  </Text>
                </View>
              ),
            },
            {
              id: `strokes`,
              label: `Strokes`,
              content: (
                <View className="p-4">
                  <Text className="pyly-body">
                    Falls back to the outer headerAction and bottomCaption.
                  </Text>
                </View>
              ),
            },
            {
              id: `notes`,
              label: `Notes`,
              headerAction: null,
              content: (
                <View className="p-4">
                  <Text className="pyly-body">
                    Passes headerAction: null to suppress the outer action
                    without changing header height.
                  </Text>
                </View>
              ),
            },
          ]}
        />
      </ExampleStack>
    </View>
  </View>
);
