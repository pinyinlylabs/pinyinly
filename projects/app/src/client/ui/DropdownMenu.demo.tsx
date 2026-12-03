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

export default () => {
  return (
    <View className="flex-1">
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
    </View>
  );
};
