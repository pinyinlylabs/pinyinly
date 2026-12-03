import { ExampleStack } from "@/client/ui/demo/components";
import { View } from "@/client/ui/View";
import { useState } from "react";
import { DropdownMenu } from "./DropdownMenu";
import { Icon } from "./Icon";
import { RectButton } from "./RectButton";
import { Text } from "@/client/ui/Text";

function StyleRadioMenuDemo() {
  const [style, setStyle] = useState(`one`);

  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <RectButton
          variant="bareDim"
          iconEnd="chevron-down"
          iconSize={16}
          className="justify-start"
        >
          {`Style`}
        </RectButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="start" sideOffset={4}>
        <DropdownMenu.Label>Style</DropdownMenu.Label>
        <DropdownMenu.Separator />
        <DropdownMenu.RadioGroup value={style} onValueChange={setStyle}>
          <DropdownMenu.RadioItem value="one">
            <Text>One</Text>
          </DropdownMenu.RadioItem>
          <DropdownMenu.RadioItem value="two">
            <Text>Two</Text>
          </DropdownMenu.RadioItem>
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

function DrilldownSubmenuDemo() {
  const [bookmarksEnabled, setBookmarksEnabled] = useState(true);
  const [hsk1Enabled, setHsk1Enabled] = useState(true);
  const [hsk2Enabled, setHsk2Enabled] = useState(false);

  const summary = [
    bookmarksEnabled ? `Bookmarks` : null,
    hsk1Enabled ? `HSK 1` : null,
    hsk2Enabled ? `HSK 2` : null,
  ]
    .filter((label) => label != null)
    .join(`, `);

  return (
    <DropdownMenu submenuPresentation="drilldown">
      <DropdownMenu.Trigger asChild>
        <RectButton variant="outline">
          <Text>Drilldown submenu</Text>
        </RectButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content className="w-60" align="start">
        <DropdownMenu.Label>Practice</DropdownMenu.Label>
        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger>
            <View className="min-w-0 flex-1 flex-row items-center justify-between gap-2 pr-1">
              <Text>Study sources</Text>
              <Text
                className="shrink truncate font-sans text-xs font-normal text-muted-fg"
                numberOfLines={1}
              >
                {summary.length > 0 ? summary : `None`}
              </Text>
            </View>
          </DropdownMenu.SubTrigger>
          <DropdownMenu.SubContent>
            <DropdownMenu.CheckboxItem
              checked={bookmarksEnabled}
              closeOnPress={false}
              onCheckedChange={setBookmarksEnabled}
            >
              <Text>Bookmarks</Text>
            </DropdownMenu.CheckboxItem>
            <DropdownMenu.CheckboxItem
              checked={hsk1Enabled}
              closeOnPress={false}
              onCheckedChange={setHsk1Enabled}
            >
              <Text>HSK 1</Text>
            </DropdownMenu.CheckboxItem>
            <DropdownMenu.CheckboxItem
              checked={hsk2Enabled}
              closeOnPress={false}
              onCheckedChange={setHsk2Enabled}
            >
              <Text>HSK 2</Text>
            </DropdownMenu.CheckboxItem>
            <DropdownMenu.Separator />
            <DropdownMenu.Sub>
              <DropdownMenu.SubTrigger>
                <Text>More options</Text>
              </DropdownMenu.SubTrigger>
              <DropdownMenu.SubContent>
                <DropdownMenu.Item
                  onPress={() => {
                    setBookmarksEnabled(true);
                    setHsk1Enabled(true);
                    setHsk2Enabled(true);
                  }}
                >
                  <Text>Enable all</Text>
                </DropdownMenu.Item>
              </DropdownMenu.SubContent>
            </DropdownMenu.Sub>
          </DropdownMenu.SubContent>
        </DropdownMenu.Sub>
        <DropdownMenu.Separator />
        <DropdownMenu.Item>
          <Text>All settings</Text>
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

export default () => {
  return (
    <View className="flex-1 gap-4">
      <ExampleStack title="default" childrenClassName="items-start">
        <DropdownMenu>
          <DropdownMenu.Trigger asChild>
            <RectButton variant="outline">
              <Text>Open</Text>
            </RectButton>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content className="w-56" align="start">
            <DropdownMenu.Label>My Account</DropdownMenu.Label>
            <DropdownMenu.Separator />
            <DropdownMenu.Group>
              <DropdownMenu.Item>
                <Text>Profile</Text>
                <DropdownMenu.Shortcut>⇧⌘P</DropdownMenu.Shortcut>
              </DropdownMenu.Item>
              <DropdownMenu.Item>
                <Text>Billing</Text>
                <DropdownMenu.Shortcut>⌘B</DropdownMenu.Shortcut>
              </DropdownMenu.Item>
              <DropdownMenu.Item>
                <Text>Settings</Text>
                <DropdownMenu.Shortcut>⌘S</DropdownMenu.Shortcut>
              </DropdownMenu.Item>
              <DropdownMenu.Item>
                <Text>Keyboard shortcuts</Text>
                <DropdownMenu.Shortcut>⌘K</DropdownMenu.Shortcut>
              </DropdownMenu.Item>
            </DropdownMenu.Group>
            <DropdownMenu.Separator />
            <DropdownMenu.Group>
              <DropdownMenu.Item>
                <Text>Team</Text>
              </DropdownMenu.Item>
              <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger>
                  <Text>Invite users</Text>
                </DropdownMenu.SubTrigger>
                <DropdownMenu.SubContent>
                  <DropdownMenu.Item>
                    <Text>Email</Text>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item>
                    <Text>Message</Text>
                  </DropdownMenu.Item>
                  <DropdownMenu.Separator />
                  <DropdownMenu.Item>
                    <Text>More...</Text>
                  </DropdownMenu.Item>
                </DropdownMenu.SubContent>
              </DropdownMenu.Sub>
              <DropdownMenu.Item>
                <Text>New Team</Text>
                <DropdownMenu.Shortcut>⌘+T</DropdownMenu.Shortcut>
              </DropdownMenu.Item>
            </DropdownMenu.Group>
            <DropdownMenu.Separator />
            <DropdownMenu.Item>
              <Text>GitHub</Text>
            </DropdownMenu.Item>
            <DropdownMenu.Item>
              <Text>Support</Text>
            </DropdownMenu.Item>
            <DropdownMenu.Item disabled>
              <Text>API</Text>
            </DropdownMenu.Item>
            <DropdownMenu.Separator />
            <DropdownMenu.Item>
              <Text>Log out</Text>
              <DropdownMenu.Shortcut>⇧⌘Q</DropdownMenu.Shortcut>
            </DropdownMenu.Item>
            <DropdownMenu.Separator />
            <DropdownMenu.Item variant="destructive">
              <Icon icon="trash" size={16} />
              <Text>Delete</Text>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>

        <StyleRadioMenuDemo />
      </ExampleStack>

      <ExampleStack title="Drilldown submenu" childrenClassName="items-start">
        <DrilldownSubmenuDemo />
      </ExampleStack>
    </View>
  );
};
