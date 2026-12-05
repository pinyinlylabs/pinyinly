import { use, useState } from "react";
import type { ReactNode } from "react";
import type { ViewProps } from "react-native";
import type {
  TitledBoxHeaderAction,
  TitledBoxTab,
} from "@/client/ui/TitledBox";
import { TitledBox } from "@/client/ui/TitledBox";
import { View } from "@/client/ui/View";
import { RectButton } from "./RectButton";
import { LibraryPageEditModeContext } from "./LibraryPageEditModeContext";

export interface LibraryTitledBoxTab<
  T extends string = string,
> extends TitledBoxTab<T> {
  /** Enables the Edit/Done header button when this tab is active. */
  onEditingChange?: (isEditing: boolean) => void;
}

interface LibraryTitledBoxBaseProps {
  title: string;
  bottomCaption?: string;
  contentTestID?: ViewProps[`testID`];
  className?: ViewProps[`className`];
  headerAction?: TitledBoxHeaderAction | null;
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
          tabs: readonly LibraryTitledBoxTab<T>[];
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
    headerAction: headerActionProp,
    onEditingChange,
    collapsedMaxHeight,
    onLayout,
  } = props;

  const [isEditing, setIsEditing] = useState(false);
  const [uncontrolledTabId, setUncontrolledTabId] = useState<
    string | undefined
  >(props.defaultTabId);
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const libraryPageEditMode = use(LibraryPageEditModeContext);
  const isOverflowExpandable = collapsedMaxHeight != null;
  const isEditButtonVisible =
    libraryPageEditMode == null ||
    (libraryPageEditMode.isEditPageEnabled && libraryPageEditMode.isEditMode);

  function getEditHeaderAction(
    editing: boolean,
    onToggle: () => void,
  ): TitledBoxHeaderAction | undefined {
    if (!isEditButtonVisible) {
      return undefined;
    }

    return editing
      ? {
          label: `Done`,
          variant: `barePrimary`,
          onPress: onToggle,
        }
      : {
          label: `Edit`,
          variant: `bareDim`,
          iconStart: `pencil`,
          onPress: onToggle,
        };
  }

  const headerAction =
    headerActionProp === undefined
      ? onEditingChange == null
        ? undefined
        : getEditHeaderAction(isEditing, () => {
            const next = !isEditing;
            setIsEditing(next);
            onEditingChange(next);
          })
      : headerActionProp;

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

  if (props.tabs != null) {
    const currentTabId = props.activeTabId ?? uncontrolledTabId;
    const activeTab =
      props.tabs.find((tab) => tab.id === currentTabId) ?? props.tabs[0];
    const isActiveEditing =
      (activeTab != null && editingTabId === activeTab.id) || isEditing;
    const boxClassName = isActiveEditing ? `outline-2 outline-blue` : undefined;

    const wrappedTabs: TitledBoxTab<T>[] = props.tabs.map((tab) => {
      const { onEditingChange: tabOnEditingChange, ...restTab } = tab;
      const isTabEditing = editingTabId === tab.id;
      const tabHeaderAction =
        tab.headerAction === undefined
          ? tabOnEditingChange == null
            ? undefined
            : getEditHeaderAction(isTabEditing, () => {
                const next = !isTabEditing;
                setEditingTabId(next ? tab.id : null);
                tabOnEditingChange(next);
              })
          : tab.headerAction;

      return {
        ...restTab,
        headerAction: tabHeaderAction,
        content: renderBoxBody(tab.content),
      };
    });

    return (
      <TitledBox
        title={title}
        tabs={wrappedTabs}
        defaultTabId={props.defaultTabId}
        activeTabId={props.activeTabId}
        onTabChange={(tabId) => {
          setIsExpanded(false);
          if (props.activeTabId === undefined) {
            setUncontrolledTabId(tabId);
          }
          if (editingTabId != null && editingTabId !== tabId) {
            const prevEditingTab = props.tabs.find(
              (tab) => tab.id === editingTabId,
            );
            prevEditingTab?.onEditingChange?.(false);
            setEditingTabId(null);
          }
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

  const boxClassName = isEditing ? `outline-2 outline-blue` : undefined;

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
