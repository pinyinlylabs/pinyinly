import { Popover } from "#client/ui/Popover.tsx";
import { Text } from "#client/ui/Text.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import "#global.css";
import { Pressable } from "react-native";
import { PortalHost, PortalProvider } from "react-native-teleport";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";

function TestPopover({
  itemCount = 3,
  theme = `dark`,
}: {
  itemCount?: number;
  theme?: `light` | `dark`;
}) {
  return (
    <PortalProvider>
      <Theme theme={theme}>
        <View className="p-8">
          <Popover>
            <Popover.Trigger asChild>
              <Pressable accessibilityRole="button">
                <Text>Novice</Text>
              </Pressable>
            </Popover.Trigger>
            <Popover.Content
              accessibilityLabel="Proficiency details"
              popoverClassName="w-80"
              header={
                <Text className="font-sans text-lg font-bold text-fg-loud">
                  Novice Details
                </Text>
              }
            >
              <View className="gap-3">
                {Array.from({ length: itemCount }, (_, index) => (
                  <Text key={index} className="font-sans text-base text-fg">
                    {`Skill row ${index + 1}`}
                  </Text>
                ))}
              </View>
            </Popover.Content>
          </Popover>
        </View>
        <PortalHost name="root" />
      </Theme>
    </PortalProvider>
  );
}

test(`desktop opens anchored popover on click (not hover) and closes on outside click or Escape`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(1024, 768);
  try {
    await render(<TestPopover />);

    const trigger = page.getByRole(`button`, { name: `Novice` });
    await expect.element(trigger).toBeVisible();

    await trigger.hover();
    await expect.element(page.getByRole(`dialog`)).not.toBeInTheDocument();

    await trigger.click();
    const dialog = page.getByRole(`dialog`, { name: `Proficiency details` });
    await expect.element(dialog).toBeVisible();
    expect(dialog.element().getAttribute(`aria-modal`)).toBe(`false`);

    await expect
      .poll(() => {
        const rect = dialog.element().getBoundingClientRect();
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          rect.left >= 0 &&
          rect.right <= 1024 &&
          rect.top >= 0 &&
          rect.bottom <= 768
        );
      })
      .toBe(true);

    await page.getByTestId(`popover-backdrop`).click();
    await expect.element(dialog).not.toBeInTheDocument();

    trigger.element().focus();
    await userEvent.keyboard(`{Enter}`);
    await expect.element(dialog).toBeVisible();
    await userEvent.keyboard(`{Escape}`);
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});

test(`mobile presents centered scrollable modal card with backdrop dismissal`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(390, 844);
  try {
    await render(<TestPopover itemCount={30} />);

    const trigger = page.getByRole(`button`, { name: `Novice` });
    await trigger.click();

    const dialog = page.getByRole(`dialog`, { name: `Proficiency details` });
    await expect.element(dialog).toBeVisible();
    expect(dialog.element().getAttribute(`aria-modal`)).toBe(`true`);

    await expect
      .poll(() => {
        const rect = dialog.element().getBoundingClientRect();
        const backdropRect = page
          .getByTestId(`popover-backdrop`)
          .element()
          .getBoundingClientRect();
        return (
          backdropRect.width >= 390 &&
          backdropRect.height >= 844 &&
          rect.left > 16 &&
          rect.right < 390 - 16 &&
          rect.top > 24 &&
          rect.bottom < 844 - 24 &&
          rect.height <= 844 * 0.75
        );
      })
      .toBe(true);

    const lastItem = page.getByText(`Skill row 30`, { exact: true });
    lastItem.element().scrollIntoView({ block: `nearest` });
    await expect
      .poll(() => {
        const itemRect = lastItem.element().getBoundingClientRect();
        const dialogRect = dialog.element().getBoundingClientRect();
        return (
          itemRect.top >= dialogRect.top && itemRect.bottom <= dialogRect.bottom
        );
      })
      .toBe(true);

    await page.getByText(`Novice Details`, { exact: true }).click();
    await expect.element(dialog).toBeVisible();

    await page
      .getByTestId(`popover-backdrop`)
      .click({ position: { x: 8, y: 8 } });
    await expect.element(dialog).not.toBeInTheDocument();
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});

test.for([`light`, `dark`] as const)(
  `%s popover uses shared backdrop, corner radii, and lighter shadow in desktop and modal presentations`,
  async (theme) => {
    const { innerWidth, innerHeight } = window;
    try {
      await page.viewport(1024, 768);
      await render(<TestPopover theme={theme} />);

      await page.getByRole(`button`, { name: `Novice` }).click();
      const desktopDialog = page.getByRole(`dialog`, {
        name: `Proficiency details`,
      });
      await expect.element(desktopDialog).toBeVisible();

      await expect
        .poll(() => {
          const backdrop = page.getByTestId(`popover-backdrop`).element();
          const dialogStyle = getComputedStyle(desktopDialog.element());
          return {
            backdropColor: getComputedStyle(backdrop).backgroundColor,
            borderRadius: dialogStyle.borderRadius,
            boxShadow: dialogStyle.boxShadow,
          };
        })
        .toEqual({
          backdropColor: `rgba(0, 0, 0, 0.6)`,
          borderRadius: `12px`,
          boxShadow: expect.stringContaining(`rgba(0, 0, 0, 0.1)`),
        });
      expect(getComputedStyle(desktopDialog.element()).boxShadow).not.toContain(
        `0.2`,
      );

      await page.getByTestId(`popover-backdrop`).click();
      await expect.element(desktopDialog).not.toBeInTheDocument();

      await page.viewport(390, 844);
      await page.getByRole(`button`, { name: `Novice` }).click();
      const modalDialog = page.getByRole(`dialog`, {
        name: `Proficiency details`,
      });
      await expect.element(modalDialog).toBeVisible();

      await expect
        .poll(() => {
          const backdrop = page.getByTestId(`popover-backdrop`).element();
          const dialogStyle = getComputedStyle(modalDialog.element());
          return {
            backdropColor: getComputedStyle(backdrop).backgroundColor,
            borderRadius: dialogStyle.borderRadius,
            boxShadow: dialogStyle.boxShadow,
          };
        })
        .toEqual({
          backdropColor: `rgba(0, 0, 0, 0.6)`,
          borderRadius: `16px`,
          boxShadow: expect.stringContaining(`rgba(0, 0, 0, 0.1)`),
        });
      expect(getComputedStyle(modalDialog.element()).boxShadow).not.toContain(
        `0.45`,
      );
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);
