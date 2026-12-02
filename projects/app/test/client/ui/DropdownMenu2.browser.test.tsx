import { DropdownMenu2 } from "#client/ui/DropdownMenu2.tsx";
import { Text } from "#client/ui/Text.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import "#global.css";
import { useState } from "react";
import { PortalHost, PortalProvider } from "react-native-teleport";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

vi.mock(`#client/ui/Icon.tsx`, () => ({ Icon: () => null }));

test(`double-clicking the trigger suppresses native text selection`, async () => {
  await render(
    <DropdownMenu2 hideIfEmpty={false}>
      <DropdownMenu2.Trigger asChild>
        <button data-testid="trigger" type="button">
          More
        </button>
      </DropdownMenu2.Trigger>
      <p data-testid="toast-copy">Correct answer</p>
    </DropdownMenu2>,
  );

  const triggerLocator = page.getByTestId(`trigger`);
  await expect.element(triggerLocator).toBeInTheDocument();
  const trigger = triggerLocator.element();
  await triggerLocator.dblClick();
  expect(getComputedStyle(trigger).userSelect).toBe(`none`);
  expect(trigger.ownerDocument.defaultView?.getSelection()?.toString()).toBe(
    ``,
  );
  expect(
    getComputedStyle(page.getByTestId(`toast-copy`).element()).userSelect,
  ).not.toBe(`none`);
});

test(`dropdown surfaces blur the background on web`, async () => {
  await render(
    <PortalProvider>
      <DropdownMenu2>
        <DropdownMenu2.Trigger asChild>
          <button data-testid="trigger" type="button">
            More
          </button>
        </DropdownMenu2.Trigger>
        <DropdownMenu2.Content data-testid="dropdown-content">
          <DropdownMenu2.Sub>
            <DropdownMenu2.SubTrigger>More options</DropdownMenu2.SubTrigger>
            <DropdownMenu2.SubContent data-testid="dropdown-sub-content">
              <DropdownMenu2.Item>Option</DropdownMenu2.Item>
            </DropdownMenu2.SubContent>
          </DropdownMenu2.Sub>
        </DropdownMenu2.Content>
      </DropdownMenu2>
    </PortalProvider>,
  );

  await page.getByTestId(`trigger`).click();
  await expect
    .element(page.getByTestId(`dropdown-content`))
    .toBeInTheDocument();
  await page.getByText(`More options`).click();
  await expect
    .element(page.getByTestId(`dropdown-sub-content`))
    .toBeInTheDocument();

  for (const testId of [`dropdown-content`, `dropdown-sub-content`]) {
    const menu = page.getByTestId(testId).element();
    expect(menu.classList.contains(`web:bg-bg-high/80`)).toBe(true);
    expect(getComputedStyle(menu).backdropFilter).toContain(`blur(`);
  }
});

test.for([`light`, `dark`] as const)(
  `%s nested submenu renders above the backdrop and remains clickable`,
  async (theme) => {
    const onPress = vi.fn();
    await render(
      <PortalProvider>
        <Theme theme={theme}>
          <DropdownMenu2>
            <DropdownMenu2.Trigger role="button">
              <Text>Open</Text>
            </DropdownMenu2.Trigger>
            <DropdownMenu2.Content overlayClassName="bg-black/50">
              <DropdownMenu2.Sub>
                <DropdownMenu2.SubTrigger>
                  <Text>Report a problem</Text>
                </DropdownMenu2.SubTrigger>
                <DropdownMenu2.SubContent testID="submenu">
                  <DropdownMenu2.Item testID="submenu-item" onPress={onPress}>
                    <Text>Wrong rating</Text>
                  </DropdownMenu2.Item>
                </DropdownMenu2.SubContent>
              </DropdownMenu2.Sub>
            </DropdownMenu2.Content>
          </DropdownMenu2>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    await page.getByRole(`button`, { name: `Open` }).click();
    await page.getByRole(`menuitem`, { name: `Report a problem` }).hover();
    const submenu = page.getByTestId(`submenu`);
    await expect.element(submenu).toBeVisible();
    const content = submenu.element();
    expect(getComputedStyle(content).boxShadow).not.toBe(`none`);
    const wrapper = content.closest(`[data-radix-popper-content-wrapper]`);
    expect(wrapper).not.toBeNull();
    if (wrapper == null) {
      throw new Error(`Expected a positioned submenu wrapper`);
    }
    await expect.poll(() => getComputedStyle(wrapper).zIndex).toBe(`50`);
    await expect
      .poll(() => {
        const rect = content.getBoundingClientRect();
        return content.contains(
          document.elementFromPoint(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
          ),
        );
      })
      .toBe(true);

    await page.getByTestId(`submenu-item`).hover();
    await expect.element(submenu).toBeVisible();
    await page.getByTestId(`submenu-item`).click();
    expect(onPress).toHaveBeenCalledOnce();
    await expect.element(submenu).not.toBeInTheDocument();
  },
);

test.for([`light`, `dark`] as const)(
  `%s default dropdown overlay uses the shared dark backdrop`,
  async (theme) => {
    await render(
      <PortalProvider>
        <Theme theme={theme}>
          <DropdownMenu2>
            <DropdownMenu2.Trigger role="button">
              <Text>Open</Text>
            </DropdownMenu2.Trigger>
            <DropdownMenu2.Content>
              <DropdownMenu2.Item>
                <Text>Option</Text>
              </DropdownMenu2.Item>
            </DropdownMenu2.Content>
          </DropdownMenu2>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    await page.getByRole(`button`, { name: `Open` }).click();
    await expect.element(page.getByRole(`menu`)).toBeVisible();
    await expect
      .poll(() => {
        const overlay = document.querySelector(`.bg-backdrop`);
        return overlay == null
          ? null
          : getComputedStyle(overlay).backgroundColor;
      })
      .toBe(`rgba(0, 0, 0, 0.6)`);
  },
);

test(`CheckboxItem with closeOnPress={false} toggles once and keeps the menu open on web`, async () => {
  const onCheckedChange = vi.fn();
  function TestMenu() {
    const [checked, setChecked] = useState(true);
    return (
      <PortalProvider>
        <DropdownMenu2>
          <DropdownMenu2.Trigger asChild>
            <button data-testid="trigger" type="button">
              Open
            </button>
          </DropdownMenu2.Trigger>
          <DropdownMenu2.Content data-testid="dropdown-content">
            <DropdownMenu2.CheckboxItem
              checked={checked}
              closeOnPress={false}
              onCheckedChange={(next) => {
                onCheckedChange(next);
                setChecked(next);
              }}
            >
              <Text>Meaning</Text>
            </DropdownMenu2.CheckboxItem>
          </DropdownMenu2.Content>
        </DropdownMenu2>
        <PortalHost name="root" />
      </PortalProvider>
    );
  }

  await render(<TestMenu />);

  await page.getByTestId(`trigger`).click();
  await expect
    .element(page.getByTestId(`dropdown-content`))
    .toBeInTheDocument();

  const item = page.getByRole(`menuitemcheckbox`, { name: `Meaning` });
  await expect.element(item).toHaveAttribute(`aria-checked`, `true`);

  await item.click();
  expect(onCheckedChange).toHaveBeenCalledTimes(1);
  expect(onCheckedChange).toHaveBeenCalledWith(false);
  await expect
    .element(page.getByTestId(`dropdown-content`))
    .toBeInTheDocument();
  await expect.element(item).toHaveAttribute(`aria-checked`, `false`);
});

test.for([`light`, `dark`] as const)(
  `%s focused dropdown item uses neutral bg-fg/10 highlight and fg text`,
  async (theme) => {
    await render(
      <PortalProvider>
        <Theme theme={theme}>
          <Theme theme="popover">
            <View testID="highlight-reference" className="bg-fg/10 text-fg" />
          </Theme>
          <DropdownMenu2>
            <DropdownMenu2.Trigger role="button">
              <Text>Open</Text>
            </DropdownMenu2.Trigger>
            <DropdownMenu2.Content>
              <DropdownMenu2.Item>
                <Text>Option</Text>
              </DropdownMenu2.Item>
            </DropdownMenu2.Content>
          </DropdownMenu2>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    await page.getByRole(`button`, { name: `Open` }).click();
    const item = page.getByRole(`menuitem`, { name: `Option` });
    await expect.element(item).toBeVisible();
    await item.hover();

    const ref = page.getByTestId(`highlight-reference`).element();
    const expectedBg = getComputedStyle(ref).backgroundColor;
    const expectedColor = getComputedStyle(ref).color;
    expect(expectedBg).not.toBe(`rgba(0, 0, 0, 0)`);

    await expect
      .poll(() => getComputedStyle(item.element()).backgroundColor)
      .toBe(expectedBg);
    await expect
      .poll(() => getComputedStyle(item.element()).color)
      .toBe(expectedColor);
  },
);
