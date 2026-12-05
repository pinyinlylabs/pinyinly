import { DropdownMenu } from "#client/ui/DropdownMenu.tsx";
import { Text } from "#client/ui/Text.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import "#global.css";
import { useState } from "react";
import { PortalHost, PortalProvider } from "react-native-teleport";
import { expect, test, vi } from "vitest";
import { cdp, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";

vi.mock(`#client/ui/Icon.tsx`, () => ({ Icon: () => null }));

test(`double-clicking the trigger suppresses native text selection`, async () => {
  await render(
    <DropdownMenu hideIfEmpty={false}>
      <DropdownMenu.Trigger asChild>
        <button data-testid="trigger" type="button">
          More
        </button>
      </DropdownMenu.Trigger>
      <p data-testid="toast-copy">Correct answer</p>
    </DropdownMenu>,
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

test.for([`light`, `dark`] as const)(
  `%s dropdown surfaces use the opaque theme background without backdrop blur`,
  async (theme) => {
    const { innerWidth, innerHeight } = window;
    await page.viewport(1024, 768);
    try {
      await render(
        <PortalProvider>
          <Theme theme={theme}>
            <View testID="bg-reference" className="bg-bg" />
            <DropdownMenu>
              <DropdownMenu.Trigger asChild>
                <button data-testid="trigger" type="button">
                  More
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Content data-testid="dropdown-content">
                <DropdownMenu.Sub>
                  <DropdownMenu.SubTrigger>
                    More options
                  </DropdownMenu.SubTrigger>
                  <DropdownMenu.SubContent data-testid="dropdown-sub-content">
                    <DropdownMenu.Item>Option</DropdownMenu.Item>
                  </DropdownMenu.SubContent>
                </DropdownMenu.Sub>
              </DropdownMenu.Content>
            </DropdownMenu>
            <PortalHost name="root" />
          </Theme>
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

      const expectedBg = getComputedStyle(
        page.getByTestId(`bg-reference`).element(),
      ).backgroundColor;
      expect(expectedBg).not.toBe(`rgba(0, 0, 0, 0)`);

      for (const testId of [`dropdown-content`, `dropdown-sub-content`]) {
        const menu = page.getByTestId(testId).element();
        expect(getComputedStyle(menu).backgroundColor).toBe(expectedBg);
        expect(getComputedStyle(menu).backdropFilter).toBe(`none`);
      }
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);

test.for([`light`, `dark`] as const)(
  `%s nested submenu renders above the backdrop and remains clickable`,
  async (theme) => {
    const { innerWidth, innerHeight } = window;
    await page.viewport(1024, 768);
    try {
      const onPress = vi.fn();
      await render(
        <PortalProvider>
          <Theme theme={theme}>
            <DropdownMenu>
              <DropdownMenu.Trigger role="button">
                <Text>Open</Text>
              </DropdownMenu.Trigger>
              <DropdownMenu.Content overlayClassName="bg-black/50">
                <DropdownMenu.Sub>
                  <DropdownMenu.SubTrigger>
                    <Text>Report a problem</Text>
                  </DropdownMenu.SubTrigger>
                  <DropdownMenu.SubContent testID="submenu">
                    <DropdownMenu.Item testID="submenu-item" onPress={onPress}>
                      <Text>Wrong rating</Text>
                    </DropdownMenu.Item>
                  </DropdownMenu.SubContent>
                </DropdownMenu.Sub>
              </DropdownMenu.Content>
            </DropdownMenu>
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
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);

test.for([`light`, `dark`] as const)(
  `%s default dropdown overlay uses the shared dark backdrop`,
  async (theme) => {
    await render(
      <PortalProvider>
        <Theme theme={theme}>
          <DropdownMenu>
            <DropdownMenu.Trigger role="button">
              <Text>Open</Text>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content>
              <DropdownMenu.Item>
                <Text>Option</Text>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu>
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
        <DropdownMenu>
          <DropdownMenu.Trigger asChild>
            <button data-testid="trigger" type="button">
              Open
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content data-testid="dropdown-content">
            <DropdownMenu.CheckboxItem
              checked={checked}
              closeOnPress={false}
              onCheckedChange={(next) => {
                onCheckedChange(next);
                setChecked(next);
              }}
            >
              <Text>Meaning</Text>
            </DropdownMenu.CheckboxItem>
          </DropdownMenu.Content>
        </DropdownMenu>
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
          <View testID="highlight-reference" className="bg-fg/10 text-fg" />
          <DropdownMenu>
            <DropdownMenu.Trigger role="button">
              <Text>Open</Text>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content>
              <DropdownMenu.Item>
                <Text>Option</Text>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu>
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

test(`narrow viewport renders submenus via in-place drill-down within bounds without hover flyout`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(390, 844);
  try {
    const onCheckedChange = vi.fn();
    function TestMobileMenu() {
      const [checked, setChecked] = useState(true);
      return (
        <PortalProvider>
          <Theme theme="light">
            <View className="items-end p-4">
              <DropdownMenu>
                <DropdownMenu.Trigger role="button">
                  <Text>Open</Text>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content
                  align="end"
                  className="w-60"
                  testID="dropdown-content"
                >
                  <DropdownMenu.Item testID="root-item">
                    <Text>Meaning</Text>
                  </DropdownMenu.Item>
                  <DropdownMenu.Sub>
                    <DropdownMenu.SubTrigger>
                      <View className="min-w-0 flex-1 flex-row items-center justify-between gap-2">
                        <Text>Study sources</Text>
                        <Text>Ch 17 Text 1</Text>
                      </View>
                    </DropdownMenu.SubTrigger>
                    <DropdownMenu.SubContent
                      className="min-w-56"
                      testID="submenu"
                    >
                      <DropdownMenu.CheckboxItem
                        checked={checked}
                        closeOnPress={false}
                        onCheckedChange={(next) => {
                          onCheckedChange(next);
                          setChecked(next);
                        }}
                      >
                        <Text>Bookmarks</Text>
                      </DropdownMenu.CheckboxItem>
                    </DropdownMenu.SubContent>
                  </DropdownMenu.Sub>
                </DropdownMenu.Content>
              </DropdownMenu>
            </View>
            <PortalHost name="root" />
          </Theme>
        </PortalProvider>
      );
    }

    await render(<TestMobileMenu />);

    await page.getByRole(`button`, { name: `Open` }).click();
    const menu = page.getByTestId(`dropdown-content`);
    await expect.element(menu).toBeVisible();

    const subTrigger = page.getByRole(`menuitem`, {
      name: /Study sources/u,
    });
    await subTrigger.hover();
    await expect.element(page.getByTestId(`submenu`)).not.toBeInTheDocument();

    await subTrigger.click();
    const submenu = page.getByTestId(`submenu`);
    await expect.element(submenu).toBeVisible();
    await expect.element(page.getByTestId(`root-item`)).not.toBeVisible();

    expect(
      document.querySelectorAll(`[data-radix-popper-content-wrapper]`).length,
    ).toBe(1);
    expect(menu.element().contains(submenu.element())).toBe(true);

    const rect = submenu.element().getBoundingClientRect();
    expect(rect.left).toBeGreaterThanOrEqual(0);
    expect(rect.right).toBeLessThanOrEqual(390);

    const backItem = page.getByRole(`menuitem`, { name: `Back` });
    await expect.element(backItem).toBeVisible();
    expect(backItem.element().textContent).toBe(`Back`);

    const bookmarksItem = page.getByRole(`menuitemcheckbox`, {
      name: `Bookmarks`,
    });
    await expect.element(bookmarksItem).toHaveAttribute(`aria-checked`, `true`);
    await bookmarksItem.click();
    expect(onCheckedChange).toHaveBeenCalledWith(false);
    await expect
      .element(bookmarksItem)
      .toHaveAttribute(`aria-checked`, `false`);
    await expect.element(submenu).toBeVisible();

    await backItem.click();
    await expect.element(submenu).not.toBeInTheDocument();
    await expect.element(page.getByTestId(`root-item`)).toBeVisible();
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});

test(`narrow viewport supports ArrowLeft, Escape, nested submenus, and resets on reopen`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(390, 844);
  try {
    const onLeafPress = vi.fn();
    await render(
      <PortalProvider>
        <Theme theme="dark">
          <DropdownMenu>
            <DropdownMenu.Trigger role="button">
              <Text>Open</Text>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content testID="dropdown-content">
              <DropdownMenu.Item testID="root-item">
                <Text>Root action</Text>
              </DropdownMenu.Item>
              <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger>
                  <Text>Level 1</Text>
                </DropdownMenu.SubTrigger>
                <DropdownMenu.SubContent testID="submenu-1">
                  <DropdownMenu.Sub>
                    <DropdownMenu.SubTrigger>
                      <Text>Level 2</Text>
                    </DropdownMenu.SubTrigger>
                    <DropdownMenu.SubContent testID="submenu-2">
                      <DropdownMenu.Item
                        testID="leaf-item"
                        onPress={onLeafPress}
                      >
                        <Text>Leaf action</Text>
                      </DropdownMenu.Item>
                    </DropdownMenu.SubContent>
                  </DropdownMenu.Sub>
                </DropdownMenu.SubContent>
              </DropdownMenu.Sub>
            </DropdownMenu.Content>
          </DropdownMenu>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    const trigger = page.getByRole(`button`, { name: `Open` });
    await trigger.click();

    await page.getByRole(`menuitem`, { name: `Level 1` }).click();
    await expect.element(page.getByTestId(`submenu-1`)).toBeVisible();

    await page.getByRole(`menuitem`, { name: `Level 2` }).click();
    await expect.element(page.getByTestId(`submenu-2`)).toBeVisible();
    await expect.element(page.getByTestId(`submenu-1`)).not.toBeVisible();

    await userEvent.keyboard(`{ArrowLeft}`);
    await expect.element(page.getByTestId(`submenu-2`)).not.toBeInTheDocument();
    await expect.element(page.getByTestId(`submenu-1`)).toBeVisible();

    await userEvent.keyboard(`{Escape}`);
    await expect.element(page.getByTestId(`submenu-1`)).not.toBeInTheDocument();
    await expect.element(page.getByTestId(`root-item`)).toBeVisible();

    await page.getByRole(`menuitem`, { name: `Level 1` }).click();
    await expect.element(page.getByTestId(`submenu-1`)).toBeVisible();
    await page.getByRole(`menuitem`, { name: `Level 2` }).click();
    await expect.element(page.getByTestId(`submenu-2`)).toBeVisible();

    await page.getByTestId(`leaf-item`).click();
    expect(onLeafPress).toHaveBeenCalledOnce();
    await expect
      .element(page.getByTestId(`dropdown-content`))
      .not.toBeInTheDocument();

    await trigger.click();
    await expect.element(page.getByTestId(`root-item`)).toBeVisible();
    await expect.element(page.getByTestId(`submenu-1`)).not.toBeInTheDocument();

    await userEvent.keyboard(`{Escape}`);
    await expect
      .element(page.getByTestId(`dropdown-content`))
      .not.toBeInTheDocument();
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});

test.for([`light`, `dark`] as const)(
  `%s destructive dropdown item uses danger foreground and translucent danger highlight`,
  async (theme) => {
    await render(
      <PortalProvider>
        <Theme theme={theme}>
          <Theme theme="popover">
            <View testID="danger-rest-reference" className="text-fg" />
            <View
              testID="danger-reference"
              className={
                theme === `dark`
                  ? `bg-danger/20 text-danger`
                  : `bg-danger/10 text-danger`
              }
            />
          </Theme>
          <DropdownMenu>
            <DropdownMenu.Trigger role="button">
              <Text>Open</Text>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content>
              <DropdownMenu.Item variant="destructive">
                <View testID="destructive-icon-probe" className="bg-fg" />
                <Text testID="destructive-label">Delete list</Text>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    await page.getByRole(`button`, { name: `Open` }).click();

    const item = page.getByRole(`menuitem`, { name: `Delete list` });
    await expect.element(item).toBeVisible();

    const restRef = page.getByTestId(`danger-rest-reference`).element();
    const dangerRef = page.getByTestId(`danger-reference`).element();
    const expectedColor = getComputedStyle(dangerRef).color;
    const expectedBg = getComputedStyle(dangerRef).backgroundColor;
    expect(expectedColor).toBe(
      theme === `dark` ? `rgb(242, 85, 90)` : `rgb(216, 55, 61)`,
    );
    expect(expectedColor).not.toBe(getComputedStyle(restRef).color);
    expect(expectedColor).not.toBe(`rgb(255, 255, 255)`);
    expect(expectedBg).not.toBe(`rgba(0, 0, 0, 0)`);

    const label = page.getByTestId(`destructive-label`).element();
    const iconProbe = page.getByTestId(`destructive-icon-probe`).element();
    expect(getComputedStyle(label).color).toBe(expectedColor);
    expect(getComputedStyle(iconProbe).backgroundColor).toBe(expectedColor);

    await item.hover();
    await expect
      .poll(() => getComputedStyle(item.element()).backgroundColor)
      .toBe(expectedBg);
    await expect
      .poll(() => getComputedStyle(item.element()).color)
      .toBe(expectedColor);
    expect(getComputedStyle(label).color).toBe(expectedColor);
  },
);

test.for([
  { name: `mobile`, width: 390, height: 844 },
  { name: `desktop`, width: 1024, height: 768 },
] as const)(
  `backdrop click and touch tap dismiss DropdownMenu without triggering underlying button ($name)`,
  async ({ width, height }) => {
    const { innerWidth, innerHeight } = window;
    await page.viewport(width, height);
    try {
      const onUnderlyingClick = vi.fn();
      await render(
        <PortalProvider>
          <Theme theme="light">
            <View className="min-h-screen justify-between p-4">
              <DropdownMenu>
                <DropdownMenu.Trigger asChild>
                  <button data-testid="trigger" type="button">
                    Open
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content testID="dropdown-content">
                  <DropdownMenu.Item>
                    <Text>Option</Text>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu>
              <button
                data-testid="underlying-button"
                type="button"
                onClick={onUnderlyingClick}
                className="h-12 w-40"
              >
                Underlying button
              </button>
            </View>
            <PortalHost name="root" />
          </Theme>
        </PortalProvider>,
      );

      const trigger = page.getByTestId(`trigger`);
      const underlyingButton = page.getByTestId(`underlying-button`);
      await expect.element(trigger).toBeVisible();
      await expect.element(underlyingButton).toBeVisible();
      const underlyingRect = underlyingButton.element().getBoundingClientRect();
      const tapX = underlyingRect.left + underlyingRect.width / 2;
      const tapY = underlyingRect.top + underlyingRect.height / 2;

      const session = cdp();

      // Dismiss via mouse click on backdrop over underlying button.
      await trigger.click();
      await expect.element(page.getByTestId(`dropdown-content`)).toBeVisible();
      await session.send(`Input.dispatchMouseEvent`, {
        type: `mousePressed`,
        x: tapX,
        y: tapY,
        button: `left`,
        clickCount: 1,
      });
      await session.send(`Input.dispatchMouseEvent`, {
        type: `mouseReleased`,
        x: tapX,
        y: tapY,
        button: `left`,
        clickCount: 1,
      });

      await expect
        .element(page.getByTestId(`dropdown-content`))
        .not.toBeInTheDocument();
      expect(onUnderlyingClick).not.toHaveBeenCalled();

      // Dismiss via touch tap on backdrop over underlying button.
      await trigger.click();
      await expect.element(page.getByTestId(`dropdown-content`)).toBeVisible();
      await session.send(`Input.dispatchTouchEvent`, {
        type: `touchStart`,
        touchPoints: [{ x: tapX, y: tapY }],
      });
      await session.send(`Input.dispatchTouchEvent`, {
        type: `touchEnd`,
        touchPoints: [],
      });

      await expect
        .element(page.getByTestId(`dropdown-content`))
        .not.toBeInTheDocument();
      expect(onUnderlyingClick).not.toHaveBeenCalled();
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);

test(`desktop backdrop click while flyout submenu is open dismisses menu without triggering underlying button`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(1024, 768);
  try {
    const onUnderlyingClick = vi.fn();
    await render(
      <PortalProvider>
        <Theme theme="light">
          <View className="min-h-screen justify-between p-4">
            <DropdownMenu>
              <DropdownMenu.Trigger asChild>
                <button data-testid="trigger" type="button">
                  Open
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Content testID="dropdown-content">
                <DropdownMenu.Sub>
                  <DropdownMenu.SubTrigger>
                    <Text>More</Text>
                  </DropdownMenu.SubTrigger>
                  <DropdownMenu.SubContent testID="submenu">
                    <DropdownMenu.Item>
                      <Text>Sub option</Text>
                    </DropdownMenu.Item>
                  </DropdownMenu.SubContent>
                </DropdownMenu.Sub>
              </DropdownMenu.Content>
            </DropdownMenu>
            <button
              data-testid="underlying-button"
              type="button"
              onClick={onUnderlyingClick}
              className="h-12 w-40"
            >
              Underlying button
            </button>
          </View>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    await page.getByTestId(`trigger`).click();
    await page.getByRole(`menuitem`, { name: `More` }).hover();
    await expect.element(page.getByTestId(`submenu`)).toBeVisible();

    const underlyingRect = page
      .getByTestId(`underlying-button`)
      .element()
      .getBoundingClientRect();
    const session = cdp();
    await session.send(`Input.dispatchMouseEvent`, {
      type: `mousePressed`,
      x: underlyingRect.left + underlyingRect.width / 2,
      y: underlyingRect.top + underlyingRect.height / 2,
      button: `left`,
      clickCount: 1,
    });
    await session.send(`Input.dispatchMouseEvent`, {
      type: `mouseReleased`,
      x: underlyingRect.left + underlyingRect.width / 2,
      y: underlyingRect.top + underlyingRect.height / 2,
      button: `left`,
      clickCount: 1,
    });

    await expect
      .element(page.getByTestId(`dropdown-content`))
      .not.toBeInTheDocument();
    await expect.element(page.getByTestId(`submenu`)).not.toBeInTheDocument();
    expect(onUnderlyingClick).not.toHaveBeenCalled();
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});

test(`compact viewport renders DropdownMenu over the trigger without activating the first item on open`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(390, 844);
  try {
    const onFirstItemPress = vi.fn();
    await render(
      <PortalProvider>
        <Theme theme="light">
          <View className="p-4">
            <DropdownMenu>
              <DropdownMenu.Trigger asChild>
                <button
                  data-testid="trigger"
                  type="button"
                  className="h-10 w-24"
                >
                  Open
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Content sideOffset={10} testID="dropdown-content">
                <DropdownMenu.Item
                  testID="first-item"
                  onPress={onFirstItemPress}
                >
                  <Text>First action</Text>
                </DropdownMenu.Item>
                <DropdownMenu.Item>
                  <Text>Second action</Text>
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu>
          </View>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    const trigger = page.getByTestId(`trigger`);
    await expect.element(trigger).toBeVisible();
    const triggerRect = trigger.element().getBoundingClientRect();

    await trigger.click();

    const menu = page.getByTestId(`dropdown-content`);
    await expect.element(menu).toBeVisible();
    expect(onFirstItemPress).not.toHaveBeenCalled();

    await expect
      .poll(() => {
        const menuRect = menu.element().getBoundingClientRect();
        return Math.abs(menuRect.top - triggerRect.top);
      })
      .toBeLessThanOrEqual(1);

    await page.getByTestId(`first-item`).click();
    expect(onFirstItemPress).toHaveBeenCalledOnce();
    await expect.element(menu).not.toBeInTheDocument();
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});

test(`compact viewport aligns bottom edge over trigger when flipped upward`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(390, 844);
  try {
    await render(
      <PortalProvider>
        <Theme theme="light">
          <View className="min-h-screen justify-end p-4">
            <DropdownMenu>
              <DropdownMenu.Trigger asChild>
                <button
                  data-testid="trigger"
                  type="button"
                  className="h-10 w-24"
                >
                  Open
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Content sideOffset={10} testID="dropdown-content">
                <DropdownMenu.Item>
                  <Text>Item 1</Text>
                </DropdownMenu.Item>
                <DropdownMenu.Item>
                  <Text>Item 2</Text>
                </DropdownMenu.Item>
                <DropdownMenu.Item>
                  <Text>Item 3</Text>
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu>
          </View>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    const trigger = page.getByTestId(`trigger`);
    await expect.element(trigger).toBeVisible();
    const triggerRect = trigger.element().getBoundingClientRect();

    await trigger.click();

    const menu = page.getByTestId(`dropdown-content`);
    await expect.element(menu).toBeVisible();

    await expect
      .poll(() => {
        const menuRect = menu.element().getBoundingClientRect();
        return Math.abs(menuRect.bottom - triggerRect.bottom);
      })
      .toBeLessThanOrEqual(1);
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});

test(`desktop viewport keeps sideOffset below trigger without overlapping`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(1024, 768);
  try {
    await render(
      <PortalProvider>
        <Theme theme="light">
          <View className="p-4">
            <DropdownMenu>
              <DropdownMenu.Trigger asChild>
                <button
                  data-testid="trigger"
                  type="button"
                  className="h-10 w-24"
                >
                  Open
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Content sideOffset={10} testID="dropdown-content">
                <DropdownMenu.Item>
                  <Text>Item 1</Text>
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu>
          </View>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    const trigger = page.getByTestId(`trigger`);
    await expect.element(trigger).toBeVisible();
    const triggerRect = trigger.element().getBoundingClientRect();

    await trigger.click();

    const menu = page.getByTestId(`dropdown-content`);
    await expect.element(menu).toBeVisible();

    await expect
      .poll(() => menu.element().getBoundingClientRect().top)
      .toBeGreaterThanOrEqual(triggerRect.bottom + 9);
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});

test(`DropdownMenu.Separator spans full content width without horizontal inset`, async () => {
  await render(
    <PortalProvider>
      <Theme theme="light">
        <DropdownMenu>
          <DropdownMenu.Trigger asChild>
            <button data-testid="trigger" type="button">
              Open
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content className="w-60" testID="dropdown-content">
            <DropdownMenu.Item>
              <Text>First</Text>
            </DropdownMenu.Item>
            <DropdownMenu.Separator data-testid="menu-separator" />
            <DropdownMenu.Item>
              <Text>Second</Text>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu>
        <PortalHost name="root" />
      </Theme>
    </PortalProvider>,
  );

  await page.getByTestId(`trigger`).click();
  const menu = page.getByTestId(`dropdown-content`);
  const separator = page.getByTestId(`menu-separator`);
  await expect.element(menu).toBeVisible();
  await expect.element(separator).toBeVisible();

  const menuRect = menu.element().getBoundingClientRect();
  const sepRect = separator.element().getBoundingClientRect();
  expect(Math.abs(sepRect.left - menuRect.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(sepRect.right - menuRect.right)).toBeLessThanOrEqual(1);
});

test(`hideDefaultHeader allows custom drilldown header with SubBackItem and useSubmenu`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(390, 844);
  try {
    function CustomSubmenuBody() {
      const submenu = DropdownMenu.useSubmenu();
      const [dirty, setDirty] = useState(false);

      return (
        <View className="gap-1">
          {submenu.isDrilldown || dirty ? (
            <View testID="custom-header">
              {dirty ? (
                <button
                  type="button"
                  data-testid="cancel-button"
                  onClick={() => {
                    setDirty(false);
                    submenu.goBack();
                  }}
                >
                  Cancel
                </button>
              ) : (
                <DropdownMenu.SubBackItem />
              )}
            </View>
          ) : null}
          <DropdownMenu.Item
            closeOnPress={false}
            onPress={() => {
              setDirty(true);
            }}
          >
            <Text>Make change</Text>
          </DropdownMenu.Item>
        </View>
      );
    }

    await render(
      <PortalProvider>
        <Theme theme="light">
          <DropdownMenu>
            <DropdownMenu.Trigger asChild>
              <button data-testid="trigger" type="button">
                Open
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content testID="dropdown-content">
              <DropdownMenu.Item testID="root-item">
                <Text>Root</Text>
              </DropdownMenu.Item>
              <DropdownMenu.Sub>
                <DropdownMenu.SubTrigger>
                  <Text>Submenu</Text>
                </DropdownMenu.SubTrigger>
                <DropdownMenu.SubContent hideDefaultHeader testID="submenu">
                  <CustomSubmenuBody />
                </DropdownMenu.SubContent>
              </DropdownMenu.Sub>
            </DropdownMenu.Content>
          </DropdownMenu>
          <PortalHost name="root" />
        </Theme>
      </PortalProvider>,
    );

    await page.getByTestId(`trigger`).click();
    await page.getByRole(`menuitem`, { name: `Submenu` }).click();
    await expect.element(page.getByTestId(`submenu`)).toBeVisible();

    // Only our custom header's Back button should be present
    const backItem = page.getByRole(`menuitem`, { name: `Back` });
    await expect.element(backItem).toBeVisible();
    await backItem.click();
    await expect.element(page.getByTestId(`submenu`)).not.toBeInTheDocument();
    await expect.element(page.getByTestId(`root-item`)).toBeVisible();

    // Open again, dirty state, then Cancel to navigate back
    await page.getByRole(`menuitem`, { name: `Submenu` }).click();
    await page.getByRole(`menuitem`, { name: `Make change` }).click();
    await expect.element(page.getByTestId(`cancel-button`)).toBeVisible();
    await page.getByTestId(`cancel-button`).click();
    await expect.element(page.getByTestId(`submenu`)).not.toBeInTheDocument();
    await expect.element(page.getByTestId(`root-item`)).toBeVisible();
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});
