// oxlint-disable import/namespace -- See https://github.com/oxc-project/oxc/issues/13258#issuecomment-4582968867
import * as SelectPrimitive from "@rn-primitives/select";
import { KeyboardShortcutProvider } from "#client/ui/KeyboardShortcutProvider.tsx";
import { PageSheetModal } from "#client/ui/PageSheetModal.tsx";
import { Select } from "#client/ui/Select.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import type { IconProps } from "#client/ui/Icon.tsx";
import "#global.css";
import { useState } from "react";
import { Pressable, ScrollView } from "react-native";
import { PortalProvider } from "react-native-teleport";
import { expect, test, vi } from "vitest";
import { cdp, page } from "vitest/browser";
import { render } from "vitest-browser-react";

vi.mock(import(`#client/ui/Icon.tsx`), () => ({
  Icon: ({ icon, size = 24, tintColorClassName }: IconProps) => (
    <svg
      aria-hidden
      className={
        tintColorClassName === `accent-muted-fg` ? `text-muted-fg` : `text-fg`
      }
      data-tint={tintColorClassName}
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
    >
      {icon === `check` ? (
        <path
          d="M4.69886 12.4084L6.7017 10.3984L9.99006 13.63L17.2841 6.36435L19.3011 8.37429L9.99006 17.6357L4.69886 12.4084Z"
          fill="currentColor"
        />
      ) : (
        <path
          d="M4.79289 8.54289C5.18342 8.15237 5.81658 8.15237 6.20711 8.54289L12 14.3358L17.7929 8.54289C18.1834 8.15237 18.8166 8.15237 19.2071 8.54289C19.5976 8.93341 19.5976 9.56658 19.2071 9.9571L13.4142 15.75C12.6332 16.531 11.3668 16.531 10.5858 15.75L4.79289 9.95711C4.40237 9.56658 4.40237 8.93342 4.79289 8.54289Z"
          fill="currentColor"
        />
      )}
    </svg>
  ),
}));

const options = [
  { value: `first`, label: `` },
  { value: `second`, label: `` },
] as const;

async function renderSelect(theme: `light` | `dark`, disabled = false) {
  await render(
    <PortalProvider>
      <Theme theme={theme}>
        <View testID="select-snapshot" className="inline-flex bg-bg p-8">
          <Select
            accessibilityLabel="Color scheme"
            options={options}
            value="first"
            onValueChange={() => {}}
            placeholder=""
            disabled={disabled}
          />
        </View>
      </Theme>
    </PortalProvider>,
  );
}

test.for([`light`, `dark`] as const)(
  `%s select trigger visual snapshots`,
  async (theme) => {
    await renderSelect(theme);

    const trigger = page.getByRole(`button`, { name: `Color scheme` });
    await expect.element(trigger).toBeInTheDocument();
    expect(getComputedStyle(trigger.element()).borderTopWidth).toBe(`0px`);
    await expect(page.getByTestId(`select-snapshot`)).toMatchScreenshot(
      `${theme}-trigger`,
    );
    await page
      .getByTestId(`select-snapshot`)
      .hover({ position: { x: 1, y: 1 } });
    const initialBackground = getComputedStyle(
      trigger.element(),
    ).backgroundColor;
    await trigger.hover();
    await expect
      .poll(() => getComputedStyle(trigger.element()).backgroundColor)
      .not.toBe(initialBackground);

    const chevron = page
      .getByTestId(`select-snapshot`)
      .element()
      .querySelector(`svg`);
    if (chevron == null) {
      throw new Error(`Expected the Select trigger chevron`);
    }
    expect(chevron.getAttribute(`width`)).toBe(`16`);
    expect(chevron.getAttribute(`data-tint`)).toBe(`accent-muted-fg`);
    await expect(page.getByTestId(`select-snapshot`)).toMatchScreenshot(
      `${theme}-trigger-hover`,
    );
  },
);

test(`dark mode Select trigger inside bg-bg-high panel uses translucent light fill`, async () => {
  await render(
    <PortalProvider>
      <Theme theme="dark">
        <View className="bg-bg-high p-4">
          <Select
            accessibilityLabel="Theme swap interval"
            options={options}
            value="first"
            onValueChange={() => {}}
            placeholder=""
          />
        </View>
        <View testID="select-fill-probe" className="bg-fg/8" />
      </Theme>
    </PortalProvider>,
  );

  const trigger = page.getByRole(`button`, { name: `Theme swap interval` });
  await expect.element(trigger).toBeInTheDocument();
  const style = getComputedStyle(trigger.element());
  const probeBg = getComputedStyle(
    page.getByTestId(`select-fill-probe`).element(),
  ).backgroundColor;
  expect(style.borderTopWidth).toBe(`0px`);
  expect(style.backgroundColor).not.toBe(`rgb(26, 29, 30)`);
  expect(style.backgroundColor).toBe(probeBg);
  expect(style.backgroundColor).toContain(`/ 0.08`);
});

test(`select trigger has a visible focus outline`, async () => {
  await renderSelect(`light`);
  const trigger = page.getByRole(`button`, { name: `Color scheme` });
  await expect.element(trigger).toBeInTheDocument();
  const triggerElement = trigger.element();
  const snapshot = page.getByTestId(`select-snapshot`);
  await expect(snapshot).toMatchScreenshot(`trigger-not-focused`);

  const session = cdp();
  await session.send(`Input.dispatchKeyEvent`, {
    type: `keyDown`,
    key: `Tab`,
    code: `Tab`,
    windowsVirtualKeyCode: 9,
  });
  await session.send(`Input.dispatchKeyEvent`, {
    type: `keyUp`,
    key: `Tab`,
    code: `Tab`,
    windowsVirtualKeyCode: 9,
  });

  expect(triggerElement.matches(`:focus-visible`)).toBe(true);
  await expect(snapshot).toMatchScreenshot(`trigger-focused`);
});

test(`appearance-style Select trigger is right-aligned without stretching`, async () => {
  await render(
    <PortalProvider>
      <Theme theme="dark">
        <View testID="select-snapshot" className="flex w-80 flex-col bg-bg p-8">
          <Select
            accessibilityLabel="Color scheme"
            options={options}
            value="first"
            onValueChange={() => {}}
            placeholder=""
            className="self-end"
          />
        </View>
      </Theme>
    </PortalProvider>,
  );

  await expect.element(page.getByTestId(`select-snapshot`)).toBeInTheDocument();
  await expect
    .element(page.getByRole(`button`, { name: `Color scheme` }))
    .toBeInTheDocument();
  const container = page.getByTestId(`select-snapshot`).element();
  const trigger = page.getByRole(`button`, { name: `Color scheme` }).element();
  const containerRect = container.getBoundingClientRect();
  const triggerRect = trigger.getBoundingClientRect();
  expect(Math.round(triggerRect.right)).toBe(
    Math.round(containerRect.right - 32),
  );
  expect(triggerRect.width).toBeLessThan(containerRect.width - 64);
  await expect(page.getByTestId(`select-snapshot`)).toMatchScreenshot(
    `right-aligned-trigger`,
  );
});

test.for([`light`, `dark`] as const)(
  `%s open select menu visual snapshot`,
  async (theme) => {
    await page.viewport(414, 220);
    await renderSelect(theme);
    const trigger = page.getByRole(`button`, { name: `Color scheme` });
    await expect.element(trigger).toBeInTheDocument();
    const triggerElement = trigger.element();
    const chevron = triggerElement.querySelector(`svg`);
    if (chevron == null) {
      throw new Error(`Expected the Select trigger chevron`);
    }
    const chevronContainer = chevron.parentElement;
    if (chevronContainer == null) {
      throw new Error(`Expected the Select trigger chevron container`);
    }
    await trigger.click();
    expect(triggerElement.getAttribute(`aria-expanded`)).toBe(`true`);
    expect(chevronContainer.classList.contains(`rotate-180`)).toBe(true);

    const menu = page.getByRole(`listbox`);
    await expect.element(menu).toBeVisible();
    const menuElement = menu.element();
    const wrapper = menuElement.closest(`[data-radix-popper-content-wrapper]`);
    expect(wrapper).not.toBeNull();
    if (wrapper == null) {
      throw new Error(`Expected a positioned select popper wrapper`);
    }
    await expect.poll(() => getComputedStyle(wrapper).zIndex).toBe(`50`);
    await expect
      .poll(() => {
        const backdrop = document.querySelector(`.bg-backdrop`);
        return backdrop == null
          ? null
          : getComputedStyle(backdrop).backgroundColor;
      })
      .toBe(`rgba(0, 0, 0, 0.6)`);
    await expect
      .poll(() => {
        const rect = menuElement.getBoundingClientRect();
        return menuElement.contains(
          document.elementFromPoint(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
          ),
        );
      })
      .toBe(true);

    await expect(page).toMatchScreenshot(`${theme}-trigger-open`);
    const checkIcon = menuElement.querySelector(`svg`);
    if (checkIcon == null) {
      throw new Error(`Expected the selected option checkmark`);
    }
    expect(checkIcon.getAttribute(`width`)).toBe(`16`);
    expect(checkIcon.getAttribute(`height`)).toBe(`16`);
    expect(page.getByRole(`option`).first()).toHaveAttribute(
      `aria-selected`,
      `true`,
    );
    expect(
      getComputedStyle(page.getByRole(`option`).first().element()).cursor,
    ).toBe(`pointer`);
    await expect(menu).toMatchScreenshot(`${theme}-menu-open`);
  },
);

test(`disabled select trigger visual snapshot`, async () => {
  await renderSelect(`light`, true);

  await expect
    .element(page.getByRole(`button`, { name: `Color scheme` }))
    .toBeDisabled();
  await expect(page.getByTestId(`select-snapshot`)).toMatchScreenshot(
    `disabled-trigger`,
  );
});

const listOptions = [
  { value: `none`, label: `None (top-level list)` },
  { value: `hsk-1`, label: `HSK 1` },
  { value: `hsk-2`, label: `HSK 2` },
] as const;

test(`Select inside PageSheetModal renders above the sheet and is selectable`, async () => {
  const onValueChange = vi.fn();
  const onSheetDismiss = vi.fn();

  function SheetWithSelect() {
    const [value, setValue] = useState<string>(`none`);
    return (
      <PortalProvider>
        <Theme theme="light">
          <KeyboardShortcutProvider>
            <PageSheetModal onDismiss={onSheetDismiss} suspenseFallback={null}>
              {() => (
                <View testID="sheet-body" className="gap-4 p-4">
                  <Select
                    accessibilityLabel="Parent list"
                    options={listOptions}
                    value={value}
                    onValueChange={(next) => {
                      setValue(next);
                      onValueChange(next);
                    }}
                    placeholder="None (top-level list)"
                  />
                </View>
              )}
            </PageSheetModal>
          </KeyboardShortcutProvider>
        </Theme>
      </PortalProvider>
    );
  }

  await render(<SheetWithSelect />);

  const trigger = page.getByRole(`button`, { name: `Parent list` });
  await expect.element(trigger).toBeVisible();
  await trigger.click();

  const listbox = page.getByRole(`listbox`);
  await expect.element(listbox).toBeVisible();
  const listboxEl = listbox.element();
  await expect
    .poll(() => {
      const rect = listboxEl.getBoundingClientRect();
      return listboxEl.contains(
        document.elementFromPoint(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
        ),
      );
    })
    .toBe(true);

  const option = page.getByRole(`option`, { name: `HSK 2` });
  await expect.element(option).toBeVisible();
  await option.click();

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(`hsk-2`);
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(page.getByTestId(`sheet-body`)).toBeVisible();
  expect(onSheetDismiss).not.toHaveBeenCalled();
});

test(`tapping Select backdrop inside PageSheetModal closes only Select without triggering buttons underneath`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(390, 844);
  try {
    const onUnderlyingClick = vi.fn();
    const onSheetDismiss = vi.fn();

    await render(
      <PortalProvider>
        <Theme theme="light">
          <KeyboardShortcutProvider>
            <PageSheetModal onDismiss={onSheetDismiss} suspenseFallback={null}>
              {() => (
                <View testID="sheet-body" className="flex-1 gap-4 p-4">
                  <Select
                    accessibilityLabel="Parent list"
                    options={listOptions}
                    value="none"
                    onValueChange={() => {}}
                    placeholder="None (top-level list)"
                  />
                  <div className="mt-auto">
                    <button
                      data-testid="underlying-sheet-button"
                      type="button"
                      onClick={onUnderlyingClick}
                      className="h-12 w-full"
                    >
                      Underlying action
                    </button>
                  </div>
                </View>
              )}
            </PageSheetModal>
          </KeyboardShortcutProvider>
        </Theme>
      </PortalProvider>,
    );

    const trigger = page.getByRole(`button`, { name: `Parent list` });
    await trigger.click();
    await expect.element(page.getByRole(`listbox`)).toBeVisible();

    const underlyingRect = page
      .getByTestId(`underlying-sheet-button`)
      .element()
      .getBoundingClientRect();
    const tapX = underlyingRect.left + underlyingRect.width / 2;
    const tapY = underlyingRect.top + underlyingRect.height / 2;

    const session = cdp();
    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchStart`,
      touchPoints: [{ x: tapX, y: tapY }],
    });
    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchEnd`,
      touchPoints: [],
    });

    await expect.element(page.getByRole(`listbox`)).not.toBeInTheDocument();
    await expect.element(page.getByTestId(`sheet-body`)).toBeVisible();
    expect(onSheetDismiss).not.toHaveBeenCalled();
    expect(onUnderlyingClick).not.toHaveBeenCalled();

    // Also verify mouse click on backdrop does not click through.
    await trigger.click();
    await expect.element(page.getByRole(`listbox`)).toBeVisible();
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

    await expect.element(page.getByRole(`listbox`)).not.toBeInTheDocument();
    await expect.element(page.getByTestId(`sheet-body`)).toBeVisible();
    expect(onSheetDismiss).not.toHaveBeenCalled();
    expect(onUnderlyingClick).not.toHaveBeenCalled();
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});

function getElementCenter(element: Element) {
  const rect = element.getBoundingClientRect();
  return {
    x: Math.round(rect.left + rect.width / 2),
    y: Math.round(rect.top + rect.height / 2),
  };
}

async function withTouchEmulation(
  fn: (session: ReturnType<typeof cdp>) => Promise<void>,
) {
  const session = cdp();
  await session.send(`Emulation.setTouchEmulationEnabled`, { enabled: true });
  try {
    await fn(session);
  } finally {
    await session.send(`Emulation.setTouchEmulationEnabled`, {
      enabled: false,
    });
  }
}

test(`touch scroll starting on Select trigger scrolls without opening menu`, async () => {
  await page.viewport(414, 400);
  await render(
    <PortalProvider>
      <Theme theme="light">
        <ScrollView testID="settings-scroll" className="h-60 bg-bg">
          <View className="gap-4 p-8">
            <Select
              accessibilityLabel="Color scheme"
              options={options}
              value="first"
              onValueChange={() => {}}
              placeholder=""
            />
            <View className="h-[600px]" />
          </View>
        </ScrollView>
      </Theme>
    </PortalProvider>,
  );

  const trigger = page.getByRole(`button`, { name: `Color scheme` });
  await expect.element(trigger).toBeInTheDocument();
  const scrollContainer = page.getByTestId(`settings-scroll`).element();
  const { x, y } = getElementCenter(trigger.element());

  await withTouchEmulation(async (session) => {
    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchStart`,
      touchPoints: [{ x, y }],
    });
    expect(trigger.element().getAttribute(`aria-expanded`)).toBe(`false`);
    await expect.element(page.getByRole(`listbox`)).not.toBeInTheDocument();

    for (const deltaY of [-15, -35, -60, -90]) {
      await session.send(`Input.dispatchTouchEvent`, {
        type: `touchMove`,
        touchPoints: [{ x, y: y + deltaY }],
      });
    }

    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchEnd`,
      touchPoints: [],
    });

    await expect.poll(() => scrollContainer.scrollTop).toBeGreaterThan(0);
    expect(trigger.element().getAttribute(`aria-expanded`)).toBe(`false`);
    await expect.element(page.getByRole(`listbox`)).not.toBeInTheDocument();
  });
});

test(`touch tap opens Select on finger lift and allows selecting an option`, async () => {
  await page.viewport(414, 300);
  const onValueChange = vi.fn();
  await render(
    <PortalProvider>
      <Theme theme="light">
        <View className="inline-flex bg-bg p-8">
          <Select
            accessibilityLabel="Color scheme"
            options={options}
            value="first"
            onValueChange={onValueChange}
            placeholder=""
          />
        </View>
      </Theme>
    </PortalProvider>,
  );

  const trigger = page.getByRole(`button`, { name: `Color scheme` });
  await expect.element(trigger).toBeInTheDocument();
  const triggerElement = trigger.element();
  const triggerCenter = getElementCenter(triggerElement);

  await withTouchEmulation(async (session) => {
    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchStart`,
      touchPoints: [triggerCenter],
    });
    expect(triggerElement.getAttribute(`aria-expanded`)).toBe(`false`);
    await expect.element(page.getByRole(`listbox`)).not.toBeInTheDocument();

    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchEnd`,
      touchPoints: [],
    });

    await expect.element(page.getByRole(`listbox`)).toBeVisible();
    expect(triggerElement.getAttribute(`aria-expanded`)).toBe(`true`);

    const secondOption = page.getByRole(`option`).nth(1);
    await expect.element(secondOption).toBeVisible();
    const optionCenter = getElementCenter(secondOption.element());

    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchStart`,
      touchPoints: [optionCenter],
    });
    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchEnd`,
      touchPoints: [],
    });

    await expect.poll(() => onValueChange.mock.calls).toEqual([[`second`]]);
    await expect.element(page.getByRole(`listbox`)).not.toBeInTheDocument();
  });
});

test(`touch tap on disabled Select trigger does not open menu`, async () => {
  await renderSelect(`light`, true);

  const trigger = page.getByRole(`button`, { name: `Color scheme` });
  await expect.element(trigger).toBeDisabled();
  const triggerCenter = getElementCenter(trigger.element());

  await withTouchEmulation(async (session) => {
    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchStart`,
      touchPoints: [triggerCenter],
    });
    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchEnd`,
      touchPoints: [],
    });

    expect(trigger.element().getAttribute(`aria-expanded`)).toBe(`false`);
    await expect.element(page.getByRole(`listbox`)).not.toBeInTheDocument();
  });
});

test(`touch tap on asChild Pressable Select trigger opens on finger lift and invokes child onPress`, async () => {
  await page.viewport(414, 300);
  const onChildPress = vi.fn();
  await render(
    <PortalProvider>
      <Theme theme="light">
        <View className="inline-flex bg-bg p-8">
          <SelectPrimitive.Root>
            <SelectPrimitive.Trigger asChild>
              <Pressable
                accessibilityLabel="Custom select trigger"
                onPress={onChildPress}
                className="h-10 min-w-40 flex-row items-center px-3"
              >
                <SelectPrimitive.Value placeholder="Choose" />
              </Pressable>
            </SelectPrimitive.Trigger>
            <SelectPrimitive.Portal>
              <SelectPrimitive.Content>
                <SelectPrimitive.Viewport>
                  <SelectPrimitive.Item value="first" label="First">
                    <SelectPrimitive.ItemText />
                  </SelectPrimitive.Item>
                </SelectPrimitive.Viewport>
              </SelectPrimitive.Content>
            </SelectPrimitive.Portal>
          </SelectPrimitive.Root>
        </View>
      </Theme>
    </PortalProvider>,
  );

  const trigger = page.getByRole(`button`, { name: `Custom select trigger` });
  await expect.element(trigger).toBeInTheDocument();
  const triggerElement = trigger.element();
  const triggerCenter = getElementCenter(triggerElement);

  await withTouchEmulation(async (session) => {
    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchStart`,
      touchPoints: [triggerCenter],
    });
    expect(triggerElement.getAttribute(`aria-expanded`)).toBe(`false`);
    expect(onChildPress).not.toHaveBeenCalled();
    await expect.element(page.getByRole(`listbox`)).not.toBeInTheDocument();

    await session.send(`Input.dispatchTouchEvent`, {
      type: `touchEnd`,
      touchPoints: [],
    });

    await expect.element(page.getByRole(`listbox`)).toBeVisible();
    expect(triggerElement.getAttribute(`aria-expanded`)).toBe(`true`);
    expect(onChildPress).toHaveBeenCalledTimes(1);
  });
});
