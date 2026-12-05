import { TextAnswerInputSingle } from "#client/ui/TextAnswerInputSingle.tsx";
import { TextInputSingle } from "#client/ui/TextInputSingle.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import { forcePseudoStateByTestId } from "#test/util/browser.ts";
import "#global.css";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

// ShootingStars loads a Rive asset via Metro require(), which is unavailable in browser tests.
vi.mock(`#client/ui/ShootingStars.tsx`, async () => {
  const { View } = await import(`#client/ui/View.tsx`);
  return {
    ShootingStars: ({
      className,
      play,
    }: {
      className?: string;
      play: boolean;
    }) => (
      <View
        testID="shooting-stars"
        aria-label={play ? `playing` : `idle`}
        className={className}
      />
    ),
  };
});

const variants = [`bare`, `flat`] as const;
const themes = [`default`, `dark`] as const;
const focusStates = [`not-focused`, `focused`] as const;
const snapshotCases = themes.flatMap((theme) =>
  variants.flatMap((variant) =>
    focusStates.map((focusState) => ({ theme, variant, focusState })),
  ),
);

test.for(snapshotCases)(
  `$theme $variant TextInputSingle $focusState appearance`,
  async ({ variant, theme, focusState }) => {
    await render(
      <Theme theme={theme}>
        <View testID="pyly-snapshot" className="inline-flex w-64 bg-bg p-8">
          <TextInputSingle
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
    const inputElement = input.element() as HTMLInputElement;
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

test(`flat TextInputSingle and TextAnswerInputSingle focus behavior`, async () => {
  await render(
    <Theme theme="default">
      <View className="w-64 gap-4 p-4">
        <TextInputSingle
          className="w-full"
          placeholder="Flat input"
          testID="flat-input"
          variant="flat"
        />
        <TextInputSingle
          className="w-full"
          editable={false}
          placeholder="Readonly flat input"
          testID="readonly-input"
          variant="flat"
        />
        <TextInputSingle
          className="w-full"
          disabled
          placeholder="Disabled flat input"
          testID="disabled-input"
          variant="flat"
        />
        <TextAnswerInputSingle
          onChangeValue={() => {}}
          onSubmit={() => {}}
          placeholder="Answer"
          state="default"
        />
        <View testID="answer-success-wrap">
          <TextAnswerInputSingle
            editable={false}
            initialValue="hello"
            onChangeValue={() => {}}
            onSubmit={() => {}}
            placeholder="Success answer"
            state="success"
          />
        </View>
        <View testID="answer-error-wrap">
          <TextAnswerInputSingle
            editable={false}
            initialValue="helo"
            onChangeValue={() => {}}
            onSubmit={() => {}}
            placeholder="Error answer"
            state="error"
          />
        </View>
        <View testID="answer-focused-success-wrap">
          <TextAnswerInputSingle
            initialValue="hello"
            onChangeValue={() => {}}
            onSubmit={() => {}}
            placeholder="Focused success answer"
            state="success"
          />
        </View>
      </View>
    </Theme>,
  );

  const flatLocator = page.getByTestId(`flat-input`);
  await expect.element(flatLocator).toBeInTheDocument();
  const flatElement = flatLocator.element() as HTMLInputElement;
  flatElement.blur();
  const initialRect = flatElement.getBoundingClientRect();

  // 1. :focus + :focus-visible: 2px inner ring, no outer outline, zero layout shift.
  await forcePseudoStateByTestId(`flat-input`, [`focus`, `focus-visible`]);
  const focusStyle = getComputedStyle(flatElement);
  expect(focusStyle.outlineStyle).toBe(`none`);
  expect(focusStyle.boxShadow).toContain(`inset`);
  expect(focusStyle.boxShadow).toContain(`2px`);
  const focusRect = flatElement.getBoundingClientRect();
  expect(focusRect.width).toBe(initialRect.width);
  expect(focusRect.height).toBe(initialRect.height);

  // 2. editable={false} and disabled={true} flat inputs are natively disabled, cannot receive focus,
  //    do not get the 2px inner ring on :focus, and preserve opacity 1 vs 0.4.
  const readonlyLocator = page.getByTestId(`readonly-input`);
  const readonlyElement = readonlyLocator.element() as HTMLInputElement;
  await expect.element(readonlyLocator).toBeDisabled();
  expect(readonlyElement.disabled).toBe(true);
  readonlyElement.focus();
  expect(document.activeElement).not.toBe(readonlyElement);
  await forcePseudoStateByTestId(`readonly-input`, [`focus`, `focus-visible`]);
  const readonlyStyle = getComputedStyle(readonlyElement);
  expect(readonlyStyle.outlineStyle).toBe(`none`);
  expect(readonlyStyle.boxShadow).not.toContain(`2px`);
  expect(readonlyStyle.opacity).toBe(`1`);

  const disabledLocator = page.getByTestId(`disabled-input`);
  const disabledElement = disabledLocator.element() as HTMLInputElement;
  await expect.element(disabledLocator).toBeDisabled();
  expect(disabledElement.disabled).toBe(true);
  disabledElement.focus();
  expect(document.activeElement).not.toBe(disabledElement);
  expect(getComputedStyle(disabledElement).opacity).toBe(`0.4`);

  // 3. TextAnswerInputSingle gets 2px blue inner ring (and no outer outline) when focused in default state,
  //    and retains its thicker 3px themed ring (not blue) in graded states, even when focused.
  const answerLocator = page.getByPlaceholder(`Answer`);
  await answerLocator.click();
  const answerStyle = getComputedStyle(answerLocator.element());
  expect(answerStyle.outlineStyle).toBe(`none`);
  expect(answerStyle.boxShadow).toContain(`inset`);
  expect(answerStyle.boxShadow).toContain(`2px`);

  const successElement = page
    .getByTestId(`answer-success-wrap`)
    .element()
    .querySelector(`input`);
  expect(successElement).not.toBeNull();
  expect(successElement!.disabled).toBe(true);
  const successStyle = getComputedStyle(successElement!);
  expect(successStyle.opacity).toBe(`1`);
  expect(successStyle.backgroundColor).toBe(`rgb(235, 253, 233)`);
  expect(successStyle.color).toBe(`rgb(0, 117, 10)`);
  expect(successStyle.boxShadow).toContain(`inset`);
  expect(successStyle.boxShadow).toContain(`3px`);
  expect(successStyle.boxShadow).toContain(`rgb(0, 168, 20)`);
  expect(successStyle.boxShadow).not.toBe(answerStyle.boxShadow);

  const errorElement = page
    .getByTestId(`answer-error-wrap`)
    .element()
    .querySelector(`input`);
  expect(errorElement).not.toBeNull();
  expect(errorElement!.disabled).toBe(true);
  const errorStyle = getComputedStyle(errorElement!);
  expect(errorStyle.opacity).toBe(`1`);
  expect(errorStyle.boxShadow).toContain(`inset`);
  expect(errorStyle.boxShadow).toContain(`3px`);
  expect(errorStyle.boxShadow).toContain(`rgb(216, 55, 61)`);

  const focusedSuccessLocator = page
    .getByTestId(`answer-focused-success-wrap`)
    .getByRole(`textbox`);
  await focusedSuccessLocator.click();
  const focusedSuccessStyle = getComputedStyle(focusedSuccessLocator.element());
  expect(focusedSuccessStyle.boxShadow).toContain(`inset`);
  expect(focusedSuccessStyle.boxShadow).toContain(`3px`);
  expect(focusedSuccessStyle.boxShadow).toContain(`rgb(0, 168, 20)`);
});

test(`TextAnswerInputSingle plays ShootingStars on success without remounting`, async () => {
  const renderInput = (state: `default` | `success` | `error` | `warning`) => (
    <Theme theme="default">
      <View className="w-64 p-8">
        <TextAnswerInputSingle
          hintText="Helpful hint"
          initialValue="hello"
          onChangeValue={() => {}}
          onSubmit={() => {}}
          placeholder="Answer"
          state={state}
        />
      </View>
    </Theme>
  );

  const result = await render(renderInput(`default`));

  const inputLocator = page.getByRole(`textbox`);
  const starsLocator = page.getByTestId(`shooting-stars`);
  await expect.element(inputLocator).toBeInTheDocument();
  await expect.element(starsLocator).toBeInTheDocument();

  const inputElement = inputLocator.element();
  const starsElement = starsLocator.element();

  expect(starsElement.getAttribute(`aria-label`)).toBe(`idle`);
  expect(getComputedStyle(starsElement).pointerEvents).toBe(`none`);

  // Clicking the input works through the pointer-events-none overlay.
  await inputLocator.click();
  expect(document.activeElement).toBe(inputElement);

  // Overlay hugs the input box expanded by 12px (-inset-3) and does not cover hintText.
  const inputRect = inputElement.getBoundingClientRect();
  const starsRect = starsElement.getBoundingClientRect();
  expect(starsRect.left).toBeCloseTo(inputRect.left - 12, 1);
  expect(starsRect.right).toBeCloseTo(inputRect.right + 12, 1);
  expect(starsRect.top).toBeCloseTo(inputRect.top - 12, 1);
  expect(starsRect.bottom).toBeCloseTo(inputRect.bottom + 12, 1);

  await result.rerender(renderInput(`success`));
  await expect.element(starsLocator).toHaveAttribute(`aria-label`, `playing`);
  expect(page.getByRole(`textbox`).element()).toBe(inputElement);
  expect(page.getByTestId(`shooting-stars`).element()).toBe(starsElement);

  await result.rerender(renderInput(`warning`));
  await expect.element(starsLocator).toHaveAttribute(`aria-label`, `idle`);

  await result.rerender(renderInput(`error`));
  await expect.element(starsLocator).toHaveAttribute(`aria-label`, `idle`);
});
