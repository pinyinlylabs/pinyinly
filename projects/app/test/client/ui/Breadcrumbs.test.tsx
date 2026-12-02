// @vitest-environment happy-dom

import { Breadcrumbs } from "#client/ui/Breadcrumbs.tsx";
import { DropdownMenu } from "#client/ui/DropdownMenu.tsx";
import { Text } from "#client/ui/Text.tsx";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PortalHost, PortalProvider } from "react-native-teleport";
import { afterEach, describe, expect, test, vi } from "vitest";

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

afterEach(() => {
  cleanup();
});

describe(`Breadcrumbs`, () => {
  test(`renders a menu trigger with chevron-up-down and opens its dropdown items`, async () => {
    const onSelect = vi.fn();
    const { container } = render(
      <PortalProvider>
        <Breadcrumbs>
          <Breadcrumbs.Item href="/skills">Skills</Breadcrumbs.Item>
          <Breadcrumbs.Item
            menu={
              <DropdownMenu.Content align="start" sideOffset={4}>
                <DropdownMenu.Item onPress={onSelect}>
                  <Text>HSK 1</Text>
                </DropdownMenu.Item>
                <DropdownMenu.Item>
                  <Text>HSK 2</Text>
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            }
          >
            HSK 1
          </Breadcrumbs.Item>
        </Breadcrumbs>
        <PortalHost name="root" />
      </PortalProvider>,
    );

    const trigger = screen.getByRole(`button`, { name: `HSK 1` });
    expect(trigger).toBeInTheDocument();
    expect(
      container.querySelector(`[data-icon="chevron-up-down"]`),
    ).toBeInTheDocument();

    fireEvent.keyDown(trigger, { key: `ArrowDown` });

    const itemTwo = await screen.findByRole(`menuitem`, { name: `HSK 2` });
    expect(itemTwo).toBeInTheDocument();

    fireEvent.click(screen.getByRole(`menuitem`, { name: `HSK 1` }));
    expect(onSelect).toHaveBeenCalledOnce();
  });

  test(`keeps a breadcrumb item visible even when its menu has no items`, () => {
    render(
      <PortalProvider>
        <Breadcrumbs>
          <Breadcrumbs.Item menu={<DropdownMenu.Content />}>
            Empty menu
          </Breadcrumbs.Item>
        </Breadcrumbs>
        <PortalHost name="root" />
      </PortalProvider>,
    );

    expect(
      screen.getByRole(`button`, { name: `Empty menu` }),
    ).toBeInTheDocument();
  });
});
