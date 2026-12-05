import { TextInputMulti } from "#client/ui/TextInputMulti.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import { forcePseudoStateByTestId } from "#test/util/browser.ts";
import "#global.css";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

const variants = [`bare`, `flat`] as const;
const themes = [`default`, `dark`] as const;
const focusStates = [`not-focused`, `focused`] as const;
const snapshotCases = themes.flatMap((theme) =>
  variants.flatMap((variant) =>
    focusStates.map((focusState) => ({ theme, variant, focusState })),
  ),
);

test.for(snapshotCases)(
  `$theme $variant TextInputMulti $focusState appearance`,
  async ({ variant, theme, focusState }) => {
    await render(
      <Theme theme={theme}>
        <View testID="pyly-snapshot" className="inline-flex w-64 bg-bg p-8">
          <TextInputMulti
            className="w-full"
            placeholder={undefined}
            testID="text-input"
            variant={variant}
          />
        </View>
        <View testID="bg-focus-probe" className="bg-bg-focus" />
        <View testID="bg-high-probe" className="bg-bg-high" />
      </Theme>,
    );

    const input = page.getByTestId(`text-input`);
    await expect.element(input).toBeInTheDocument();
    const inputElement = input.element() as HTMLTextAreaElement;
    inputElement.blur();
    expect(getComputedStyle(inputElement).fontWeight).toBe(`400`);

    if (focusState === `not-focused`) {
      if (variant === `flat` && theme === `default`) {
        expect(getComputedStyle(inputElement).backgroundColor).toBe(
          `rgb(244, 245, 246)`,
        );
      }
    } else {
      await forcePseudoStateByTestId(`text-input`, [`focus`, `focus-visible`]);
      expect(inputElement.matches(`:focus`)).toBe(true);
      expect(inputElement.matches(`:focus-visible`)).toBe(true);
      if (variant === `flat`) {
        const style = getComputedStyle(inputElement);
        expect(style.outlineStyle).toBe(`none`);
        expect(style.boxShadow).toContain(`inset`);
        expect(style.boxShadow).toContain(`2px`);
        const containerBg = getComputedStyle(
          page.getByTestId(`pyly-snapshot`).element(),
        ).backgroundColor;
        const focusProbeBg = getComputedStyle(
          page.getByTestId(`bg-focus-probe`).element(),
        ).backgroundColor;
        const highProbeBg = getComputedStyle(
          page.getByTestId(`bg-high-probe`).element(),
        ).backgroundColor;
        expect(containerBg).toBe(
          theme === `dark` ? `rgb(26, 29, 30)` : `rgb(255, 255, 255)`,
        );
        expect(style.backgroundColor).toBe(focusProbeBg);
        expect(style.backgroundColor).not.toBe(containerBg);
        expect(style.backgroundColor).not.toBe(highProbeBg);
      }
    }

    const snapshotName = theme === `default` ? variant : `${theme}-${variant}`;
    await expect(page.getByTestId(`pyly-snapshot`)).toMatchScreenshot(
      focusState === `focused` ? `${snapshotName}-focused` : snapshotName,
    );
  },
);

test(`non-editable and disabled TextInputMulti are natively disabled`, async () => {
  await render(
    <Theme theme="default">
      <View className="w-64 gap-4 p-4">
        <TextInputMulti
          className="w-full"
          editable={false}
          placeholder="Readonly multiline"
          testID="readonly-multi"
          variant="flat"
        />
        <TextInputMulti
          className="w-full"
          disabled
          placeholder="Disabled multiline"
          testID="disabled-multi"
          variant="flat"
        />
        <TextInputMulti
          className="w-full"
          disabled
          editable
          placeholder="Disabled wins multiline"
          testID="disabled-wins-multi"
          variant="flat"
        />
      </View>
    </Theme>,
  );

  const readonlyLocator = page.getByTestId(`readonly-multi`);
  await expect.element(readonlyLocator).toBeInTheDocument();
  const readonlyElement = readonlyLocator.element() as HTMLTextAreaElement;
  await expect.element(readonlyLocator).toBeDisabled();
  expect(readonlyElement.disabled).toBe(true);
  readonlyElement.focus();
  expect(document.activeElement).not.toBe(readonlyElement);
  expect(getComputedStyle(readonlyElement).opacity).toBe(`1`);

  const disabledLocator = page.getByTestId(`disabled-multi`);
  const disabledElement = disabledLocator.element() as HTMLTextAreaElement;
  await expect.element(disabledLocator).toBeDisabled();
  expect(disabledElement.disabled).toBe(true);
  disabledElement.focus();
  expect(document.activeElement).not.toBe(disabledElement);
  expect(getComputedStyle(disabledElement).opacity).toBe(`0.4`);

  const disabledWinsLocator = page.getByTestId(`disabled-wins-multi`);
  const disabledWinsElement =
    disabledWinsLocator.element() as HTMLTextAreaElement;
  await expect.element(disabledWinsLocator).toBeDisabled();
  expect(disabledWinsElement.disabled).toBe(true);
  expect(getComputedStyle(disabledWinsElement).opacity).toBe(`0.4`);
});
