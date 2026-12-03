import { studyListWordSortOrders } from "@/data/studyLists";
import type { StudyListWordSortOrder } from "@/data/studyLists";
import { DropdownMenu } from "./DropdownMenu";
import { Icon } from "./Icon";
import type { IconName } from "./iconRegistry";
import { RectButton } from "./RectButton";
import { Text } from "./Text";
import { View } from "./View";

const sortOptionMeta: Record<
  StudyListWordSortOrder,
  { label: string; icon: IconName }
> = {
  "added-asc": { label: `Oldest first`, icon: `arrow-up` },
  "added-desc": { label: `Newest first`, icon: `arrow-down` },
  "proficiency-desc": { label: `Highest proficiency`, icon: `arrow-down` },
  "proficiency-asc": { label: `Lowest proficiency`, icon: `arrow-up` },
};

export function StudyListSortButton({
  sortOrder,
  onChange,
}: {
  sortOrder: StudyListWordSortOrder;
  onChange: (sortOrder: StudyListWordSortOrder) => void;
}) {
  const activeOption = sortOptionMeta[sortOrder];

  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <RectButton
          variant="bareDim"
          iconStart={activeOption.icon}
          iconEnd="chevron-down"
          iconSize={16}
          accessibilityLabel={`Sort order: ${activeOption.label}`}
          className="self-start px-1.5 py-1 text-sm font-normal"
        >
          {activeOption.label}
        </RectButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="start" sideOffset={4} className="min-w-52">
        {studyListWordSortOrders.map((order) => {
          const option = sortOptionMeta[order];
          return (
            <DropdownMenu.Item
              key={order}
              className="justify-between gap-4"
              onPress={() => {
                onChange(order);
              }}
            >
              <View className="flex-row items-center gap-2">
                <Icon
                  icon={option.icon}
                  size={16}
                  tintColorClassName="accent-muted-fg"
                />
                <Text>{option.label}</Text>
              </View>
              {order === sortOrder ? (
                <Icon icon="check" size={16} tintColorClassName="accent-fg" />
              ) : null}
            </DropdownMenu.Item>
          );
        })}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}
