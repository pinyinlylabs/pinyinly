import { Breadcrumbs } from "@/client/ui/Breadcrumbs";
import { DropdownMenu } from "@/client/ui/DropdownMenu";
import { ExampleStack } from "@/client/ui/demo/components";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";

function DemoMenu() {
  return (
    <DropdownMenu.Content align="start" sideOffset={4}>
      <DropdownMenu.Item>
        <Text>Item one</Text>
      </DropdownMenu.Item>
      <DropdownMenu.Item>
        <Text>Item two</Text>
      </DropdownMenu.Item>
    </DropdownMenu.Content>
  );
}

export default () => (
  <View className="p-4">
    <ExampleStack
      title="Two items (both linked)"
      childrenClassName="items-start"
    >
      <Breadcrumbs>
        <Breadcrumbs.Item href="/library">Library</Breadcrumbs.Item>
        <Breadcrumbs.Item href="/skills/bookmark">Bookmarks</Breadcrumbs.Item>
      </Breadcrumbs>
    </ExampleStack>

    <ExampleStack
      title="Three items (last unlinked = current page)"
      childrenClassName="items-start"
    >
      <Breadcrumbs>
        <Breadcrumbs.Item href="/library">Library</Breadcrumbs.Item>
        <Breadcrumbs.Item href="/sounds">Sounds</Breadcrumbs.Item>
        <Breadcrumbs.Item>zh</Breadcrumbs.Item>
      </Breadcrumbs>
    </ExampleStack>

    <ExampleStack title="Menu item" childrenClassName="items-start">
      <Breadcrumbs>
        <Breadcrumbs.Item href="/sounds">Sounds</Breadcrumbs.Item>
        <Breadcrumbs.Item menu={<DemoMenu />}>Current sound</Breadcrumbs.Item>
      </Breadcrumbs>
    </ExampleStack>
  </View>
);
