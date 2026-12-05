// @vitest-environment happy-dom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { Text } from "#client/ui/Text.tsx";
import { TitledBox } from "#client/ui/TitledBox.tsx";

describe(`TitledBox`, () => {
  test(`renders untabbed box with title, content, headerAction, and bottomCaption`, () => {
    const onActionPress = vi.fn();

    render(
      <TitledBox
        title="Character components"
        headerAction={{ label: `Action`, onPress: onActionPress }}
        bottomCaption="Bottom caption"
      >
        <Text>Box content</Text>
      </TitledBox>,
    );

    expect(screen.getByText(`Character components`)).toBeInTheDocument();
    fireEvent.click(screen.getByText(`Action`));
    expect(onActionPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText(`Box content`)).toBeInTheDocument();
    expect(screen.getByText(`Bottom caption`)).toBeInTheDocument();
    expect(screen.queryByRole(`tablist`)).not.toBeInTheDocument();
  });

  test(`renders tabs, selects first tab by default, and switches on click`, () => {
    render(
      <TitledBox
        title="Character"
        tabs={[
          {
            id: `components`,
            label: `Components`,
            content: <Text>Components content</Text>,
          },
          {
            id: `strokes`,
            label: `Strokes`,
            content: <Text>Strokes content</Text>,
          },
        ]}
      />,
    );

    expect(screen.getByText(`Character`)).toBeInTheDocument();
    expect(screen.getByRole(`tablist`)).toBeInTheDocument();

    const componentsTab = screen.getByRole(`tab`, { name: `Components` });
    const strokesTab = screen.getByRole(`tab`, { name: `Strokes` });
    expect(componentsTab).toHaveAttribute(`aria-selected`, `true`);
    expect(strokesTab).toHaveAttribute(`aria-selected`, `false`);

    expect(screen.getByText(`Components content`)).toBeInTheDocument();
    expect(screen.queryByText(`Strokes content`)).not.toBeInTheDocument();

    fireEvent.click(strokesTab);

    expect(componentsTab).toHaveAttribute(`aria-selected`, `false`);
    expect(strokesTab).toHaveAttribute(`aria-selected`, `true`);
    expect(screen.queryByText(`Components content`)).not.toBeInTheDocument();
    expect(screen.getByText(`Strokes content`)).toBeInTheDocument();
  });

  test(`respects defaultTabId and per-tab bottomCaption and headerAction overrides`, () => {
    const onOuterPress = vi.fn();
    const onComponentsPress = vi.fn();

    render(
      <TitledBox
        title="Character"
        defaultTabId="strokes"
        headerAction={{ label: `Outer action`, onPress: onOuterPress }}
        bottomCaption="Outer caption"
        tabs={[
          {
            id: `components`,
            label: `Components`,
            headerAction: {
              label: `Components action`,
              onPress: onComponentsPress,
            },
            bottomCaption: `Components caption`,
            content: <Text>Components content</Text>,
          },
          {
            id: `strokes`,
            label: `Strokes`,
            content: <Text>Strokes content</Text>,
          },
          {
            id: `notes`,
            label: `Notes`,
            headerAction: null,
            content: <Text>Notes content</Text>,
          },
        ]}
      />,
    );

    expect(screen.getByText(`Strokes content`)).toBeInTheDocument();
    fireEvent.click(screen.getByText(`Outer action`));
    expect(onOuterPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText(`Outer caption`)).toBeInTheDocument();

    fireEvent.click(screen.getByRole(`tab`, { name: `Components` }));

    expect(screen.getByText(`Components content`)).toBeInTheDocument();
    fireEvent.click(screen.getByText(`Components action`));
    expect(onComponentsPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText(`Components caption`)).toBeInTheDocument();
    expect(screen.queryByText(`Outer action`)).not.toBeInTheDocument();
    expect(screen.queryByText(`Outer caption`)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole(`tab`, { name: `Notes` }));

    expect(screen.getByText(`Notes content`)).toBeInTheDocument();
    expect(screen.queryByText(`Outer action`)).not.toBeInTheDocument();
    expect(screen.queryByText(`Components action`)).not.toBeInTheDocument();
  });

  test(`supports controlled activeTabId and onTabChange`, () => {
    const onTabChange = vi.fn();

    const { rerender } = render(
      <TitledBox
        title="Character"
        activeTabId="components"
        onTabChange={onTabChange}
        tabs={[
          {
            id: `components`,
            label: `Components`,
            content: <Text>Components content</Text>,
          },
          {
            id: `strokes`,
            label: `Strokes`,
            content: <Text>Strokes content</Text>,
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole(`tab`, { name: `Strokes` }));
    expect(onTabChange).toHaveBeenCalledWith(`strokes`);
    expect(screen.getByText(`Components content`)).toBeInTheDocument();

    rerender(
      <TitledBox
        title="Character"
        activeTabId="strokes"
        onTabChange={onTabChange}
        tabs={[
          {
            id: `components`,
            label: `Components`,
            content: <Text>Components content</Text>,
          },
          {
            id: `strokes`,
            label: `Strokes`,
            content: <Text>Strokes content</Text>,
          },
        ]}
      />,
    );

    expect(screen.getByText(`Strokes content`)).toBeInTheDocument();
    expect(screen.queryByText(`Components content`)).not.toBeInTheDocument();
  });

  test(`omits tab bar and uses standaloneTitle when only one tab is provided`, () => {
    const { rerender } = render(
      <TitledBox
        title="Character"
        tabs={[
          {
            id: `strokes`,
            label: `Strokes`,
            standaloneTitle: `Character strokes`,
            content: <Text>Strokes content</Text>,
          },
        ]}
      />,
    );

    expect(screen.queryByRole(`tablist`)).not.toBeInTheDocument();
    expect(screen.queryByRole(`tab`)).not.toBeInTheDocument();
    expect(screen.getByText(`Character strokes`)).toBeInTheDocument();
    expect(screen.queryByText(`Character`)).not.toBeInTheDocument();
    expect(screen.getByText(`Strokes content`)).toBeInTheDocument();

    rerender(
      <TitledBox
        title="Character"
        tabs={[
          {
            id: `strokes`,
            label: `Strokes`,
            content: <Text>Strokes content</Text>,
          },
        ]}
      />,
    );

    expect(screen.getByText(`Strokes`)).toBeInTheDocument();
  });

  test(`renders nothing when tabs array is empty`, () => {
    const { container } = render(<TitledBox title="Character" tabs={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  test(`falls back to first remaining tab when active tab is removed`, () => {
    const { rerender } = render(
      <TitledBox
        title="Character"
        defaultTabId="strokes"
        tabs={[
          {
            id: `components`,
            label: `Components`,
            content: <Text>Components content</Text>,
          },
          {
            id: `strokes`,
            label: `Strokes`,
            content: <Text>Strokes content</Text>,
          },
          {
            id: `examples`,
            label: `Examples`,
            content: <Text>Examples content</Text>,
          },
        ]}
      />,
    );

    expect(screen.getByText(`Strokes content`)).toBeInTheDocument();

    rerender(
      <TitledBox
        title="Character"
        defaultTabId="strokes"
        tabs={[
          {
            id: `components`,
            label: `Components`,
            content: <Text>Components content</Text>,
          },
          {
            id: `examples`,
            label: `Examples`,
            content: <Text>Examples content</Text>,
          },
        ]}
      />,
    );

    expect(screen.getByText(`Components content`)).toBeInTheDocument();
    expect(screen.getByRole(`tab`, { name: `Components` })).toHaveAttribute(
      `aria-selected`,
      `true`,
    );
  });
});
