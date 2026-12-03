import { use, useState } from "react";
import type { ReactNode } from "react";
import type { ViewProps } from "react-native";
import type { TitledBoxTab } from "@/client/ui/TitledBox";
import { TitledBox } from "@/client/ui/TitledBox";
import { View } from "@/client/ui/View";
import { LibraryEditButton } from "./LibraryEditButton";
import { RectButton } from "./RectButton";
import { LibraryPageEditModeContext } from "./LibraryPageEditModeContext";

interface LibraryTitledBoxBaseProps {
  title: string;
  bottomCaption?: string;
  contentTestID?: ViewProps[`testID`];
  className?: ViewProps[`className`];
  headerCustomAction?: ReactNode;
  onEditingChange?: (isEditing: boolean) => void;
  collapsedMaxHeight?: number;
  onLayout?: ViewProps[`onLayout`];
}

export type LibraryTitledBoxProps<T extends string = string> =
  LibraryTitledBoxBaseProps &
    (
      | {
          children: ReactNode;
          tabs?: undefined;
          defaultTabId?: undefined;
          activeTabId?: undefined;
          onTabChange?: undefined;
        }
      | {
          tabs: readonly TitledBoxTab<T>[];
          defaultTabId?: T;
          activeTabId?: T;
          onTabChange?: (tabId: T) => void;
          children?: undefined;
        }
    );

export function LibraryTitledBox<T extends string = string>(
  props: LibraryTitledBoxProps<T>,
) {
  const {
    title,
    bottomCaption,
    contentTestID,
    className,
    headerCustomAction,
    onEditingChange,
    collapsedMaxHeight,
    onLayout,
  } = props;

  const [isEditing, setIsEditing] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const libraryPageEditMode = use(LibraryPageEditModeContext);
  const isOverflowExpandable = collapsedMaxHeight != null;
  const isEditButtonVisible =
    libraryPageEditMode == null ||
    (libraryPageEditMode.isEditPageEnabled && libraryPageEditMode.isEditMode);
  const headerAction =
    headerCustomAction ??
    (onEditingChange == null ? null : (
      <View style={{ visibility: isEditButtonVisible ? `visible` : `hidden` }}>
        <LibraryEditButton
          editing={isEditing}
          onPress={() => {
            const next = !isEditing;
            setIsEditing(next);
            onEditingChange(next);
          }}
        />
      </View>
    ));

  function renderBoxBody(content: ReactNode) {
    if (!isOverflowExpandable) {
      return <View testID={contentTestID}>{content}</View>;
    }

    return (
      <>
        {isExpanded ? null : (
          <>
            <View
              className={`
                pointer-events-none absolute inset-x-0 bottom-2 z-10 h-20
                [mask-image:linear-gradient(to_bottom,transparent,black_45%,black)] backdrop-blur-sm
              `}
            />
            <View className="absolute inset-x-0 bottom-2 z-10 items-center">
              <RectButton
                variant="bareDim"
                iconStart="chevron-down-circled"
                onPress={() => {
                  setIsExpanded(true);
                }}
              >
                Expand
              </RectButton>
            </View>
          </>
        )}

        <View className="relative">
          <View
            testID={contentTestID}
            className={`
              overflow-hidden rounded-t-xl

              ${
                isExpanded
                  ? ``
                  : `[mask-image:linear-gradient(to_bottom,black,black_55%,transparent)]`
              }
            `}
            style={isExpanded ? undefined : { maxHeight: collapsedMaxHeight }}
          >
            {content}
          </View>
        </View>

        {isExpanded ? (
          <View className="px-2 pt-1 pb-2">
            <RectButton
              variant="bareDim"
              iconStart="chevron-up-circled"
              onPress={() => {
                setIsExpanded(false);
              }}
            >
              Collapse
            </RectButton>
          </View>
        ) : null}
      </>
    );
  }

  const boxClassName = isEditing ? `outline-2 outline-blue` : undefined;

  if (props.tabs != null) {
    const wrappedTabs = props.tabs.map((tab) => ({
      ...tab,
      content: renderBoxBody(tab.content),
    }));

    return (
      <TitledBox
        title={title}
        tabs={wrappedTabs}
        defaultTabId={props.defaultTabId}
        activeTabId={props.activeTabId}
        onTabChange={(tabId) => {
          setIsExpanded(false);
          props.onTabChange?.(tabId);
        }}
        headerAction={headerAction}
        bottomCaption={bottomCaption}
        className={className}
        boxClassName={boxClassName}
        onLayout={onLayout}
      />
    );
  }

  return (
    <TitledBox
      title={title}
      headerAction={headerAction}
      bottomCaption={bottomCaption}
      className={className}
      boxClassName={boxClassName}
      onLayout={onLayout}
    >
      {renderBoxBody(props.children)}
    </TitledBox>
  );
}
