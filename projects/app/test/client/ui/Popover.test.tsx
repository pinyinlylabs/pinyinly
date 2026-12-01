// @vitest-environment happy-dom

import { Popover } from "#client/ui/Popover.tsx";
import { Text } from "#client/ui/Text.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import {
  fireEvent,
  render as renderBase,
  screen,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { Pressable } from "react-native";
import { PortalHost, PortalProvider } from "react-native-teleport";
import { describe, expect, test, vi } from "vitest";

vi.mock(`@floating-ui/react-native`, () => ({
  useFloating: vi.fn(() => ({
    refs: {
      setReference: vi.fn(),
      setFloating: vi.fn(),
    },
    floatingStyles: {
      position: `absolute`,
      top: 100,
      left: 100,
    },
    update: vi.fn(),
  })),
  shift: vi.fn(() => ({})),
  flip: vi.fn(() => ({})),
  offset: vi.fn(() => ({})),
}));

function render(ui: ReactNode) {
  return renderBase(
    <PortalProvider>
      <Theme theme="dark">
        {ui}
        <PortalHost name="root" />
      </Theme>
    </PortalProvider>,
  );
}

describe(`Popover`, () => {
  test(`opens on click/press, does not open on hover, and closes on backdrop click`, () => {
    render(
      <Popover presentation="popover">
        <Popover.Trigger asChild>
          <Pressable>
            <Text>Open details</Text>
          </Pressable>
        </Popover.Trigger>
        <Popover.Content>
          <Text>Detailed explanation</Text>
        </Popover.Content>
      </Popover>,
    );

    const trigger = screen.getByText(`Open details`);
    fireEvent.mouseEnter(trigger);
    expect(screen.queryByText(`Detailed explanation`)).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByText(`Detailed explanation`)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId(`popover-backdrop`));
    expect(screen.queryByText(`Detailed explanation`)).not.toBeInTheDocument();
  });

  test(`closes when Escape is pressed`, () => {
    render(
      <Popover defaultOpen presentation="popover">
        <Popover.Trigger asChild>
          <Pressable>
            <Text>Open details</Text>
          </Pressable>
        </Popover.Trigger>
        <Popover.Content>
          <Text>Popover body</Text>
        </Popover.Content>
      </Popover>,
    );

    expect(screen.getByText(`Popover body`)).toBeInTheDocument();
    fireEvent.keyDown(document, { key: `Escape` });
    expect(screen.queryByText(`Popover body`)).not.toBeInTheDocument();
  });

  test(`supports controlled open and onOpenChange`, () => {
    const onOpenChange = vi.fn();

    const { rerender } = renderBase(
      <PortalProvider>
        <Theme theme="dark">
          <Popover
            open={false}
            onOpenChange={onOpenChange}
            presentation="popover"
          >
            <Popover.Trigger asChild>
              <Pressable>
                <Text>Toggle</Text>
              </Pressable>
            </Popover.Trigger>
            <Popover.Content>
              <Text>Controlled content</Text>
            </Popover.Content>
          </Popover>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    expect(screen.queryByText(`Controlled content`)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText(`Toggle`));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByText(`Controlled content`)).not.toBeInTheDocument();

    rerender(
      <PortalProvider>
        <Theme theme="dark">
          <Popover
            open={true}
            onOpenChange={onOpenChange}
            presentation="popover"
          >
            <Popover.Trigger asChild>
              <Pressable>
                <Text>Toggle</Text>
              </Pressable>
            </Popover.Trigger>
            <Popover.Content>
              <Text>Controlled content</Text>
            </Popover.Content>
          </Popover>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    expect(screen.getByText(`Controlled content`)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId(`popover-backdrop`));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test(`modal presentation sets aria-modal true and renders header`, () => {
    render(
      <Popover defaultOpen presentation="modal">
        <Popover.Trigger asChild>
          <Pressable>
            <Text>Trigger</Text>
          </Pressable>
        </Popover.Trigger>
        <Popover.Content
          accessibilityLabel="Skill breakdown"
          header={<Text>Header title</Text>}
        >
          <Text>Scrollable body</Text>
        </Popover.Content>
      </Popover>,
    );

    const dialog = screen.getByRole(`dialog`, { name: `Skill breakdown` });
    expect(dialog).toHaveAttribute(`aria-modal`, `true`);
    expect(screen.getByText(`Header title`)).toBeInTheDocument();
    expect(screen.getByText(`Scrollable body`)).toBeInTheDocument();
  });

  test(`popover presentation sets aria-modal false`, () => {
    render(
      <Popover defaultOpen presentation="popover">
        <Popover.Trigger asChild>
          <Pressable>
            <Text>Trigger</Text>
          </Pressable>
        </Popover.Trigger>
        <Popover.Content accessibilityLabel="Desktop details">
          <Text>Inline details</Text>
        </Popover.Content>
      </Popover>,
    );

    const dialog = screen.getByRole(`dialog`, { name: `Desktop details` });
    expect(dialog).toHaveAttribute(`aria-modal`, `false`);
  });

  test(`asChild merges child onPress without dropping it`, () => {
    const childOnPress = vi.fn();

    render(
      <Popover presentation="popover">
        <Popover.Trigger asChild>
          <Pressable onPress={childOnPress}>
            <Text>Custom trigger</Text>
          </Pressable>
        </Popover.Trigger>
        <Popover.Content>
          <Text>Body</Text>
        </Popover.Content>
      </Popover>,
    );

    fireEvent.click(screen.getByText(`Custom trigger`));
    expect(childOnPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText(`Body`)).toBeInTheDocument();
  });

  test(`throws when Popover.Trigger is used outside Popover`, () => {
    expect(() => {
      render(
        <Popover.Trigger>
          <View>
            <Text>Invalid</Text>
          </View>
        </Popover.Trigger>,
      );
    }).toThrow(`Popover compound components must be used within a Popover`);
  });

  test(`throws when Popover.Content is used outside Popover`, () => {
    expect(() => {
      render(
        <Popover.Content>
          <Text>Invalid</Text>
        </Popover.Content>,
      );
    }).toThrow(`Popover compound components must be used within a Popover`);
  });
});
