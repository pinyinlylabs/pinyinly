import { TextAnswerButton } from "#client/ui/TextAnswerButton.tsx";
import { TextAnswerInputSingle } from "#client/ui/TextAnswerInputSingle.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import "#global.css";
import { useEffect } from "react";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

const { onShootingStarsMount } = vi.hoisted(() => ({
  onShootingStarsMount: vi.fn(),
}));

vi.mock(import(`#client/ui/ShootingStars.tsx`), () => ({
  ShootingStars: ({ play }: { play: boolean }) => {
    useEffect(() => {
      onShootingStarsMount();
    }, []);
    return <span data-testid="shooting-stars" data-play={String(play)} />;
  },
}));

const modeCases = [
  {
    theme: `light`,
    expectedBg: `rgb(235, 253, 233)`,
    expectedBorder: `rgb(0, 168, 20)`,
    expectedText: `rgb(0, 117, 10)`,
  },
  {
    theme: `dark`,
    expectedBg: `rgb(25, 50, 34)`,
    expectedBorder: `rgb(19, 240, 66)`,
    expectedText: `rgb(77, 255, 115)`,
  },
] as const;

test.for(modeCases)(
  `TextAnswerButton success state matches TextAnswerInputSingle in $theme mode`,
  async ({ theme, expectedBg, expectedBorder, expectedText }) => {
    await render(
      <Theme theme={theme}>
        <View className="w-64 gap-4 bg-bg p-6">
          <TextAnswerButton testID="success-btn" state="success" text="银" />
          <View testID="input-wrap">
            <TextAnswerInputSingle
              editable={false}
              initialValue="silver"
              onChangeValue={() => {}}
              onSubmit={() => {}}
              placeholder="Answer"
              state="success"
            />
          </View>
        </View>
      </Theme>,
    );

    const btnLocator = page.getByTestId(`success-btn`);
    await expect.element(btnLocator).toBeInTheDocument();

    const btnEl = btnLocator.element();
    const bgLayer = btnEl.children[0];
    const borderRect = btnEl.children[1];
    const inputEl = page
      .getByTestId(`input-wrap`)
      .element()
      .querySelector(`input`);

    if (bgLayer == null || borderRect == null || inputEl == null) {
      throw new Error(`Expected TextAnswerButton layers and input element`);
    }

    await expect
      .poll(() => getComputedStyle(borderRect).borderTopColor)
      .toBe(expectedBorder);

    const inputStyle = getComputedStyle(inputEl);
    const bgStyle = getComputedStyle(bgLayer);
    const textStyle = getComputedStyle(
      page.getByText(`银`, { exact: true }).element(),
    );

    expect(bgStyle.opacity).toBe(`1`);
    expect(bgStyle.backgroundColor).toBe(expectedBg);
    expect(bgStyle.backgroundColor).toBe(inputStyle.backgroundColor);

    expect(textStyle.color).toBe(expectedText);
    expect(textStyle.color).toBe(inputStyle.color);
  },
);

test(`TextAnswerButton warning and error states remain untinted`, async () => {
  await render(
    <Theme theme="dark">
      <View className="w-64 gap-4 bg-bg p-6">
        <TextAnswerButton testID="warning-btn" state="warning" text="slow" />
        <TextAnswerButton testID="error-btn" state="error" text="wrong" />
      </View>
    </Theme>,
  );

  await expect.element(page.getByTestId(`warning-btn`)).toBeInTheDocument();

  const warningBg = page.getByTestId(`warning-btn`).element().children[0];
  const errorBg = page.getByTestId(`error-btn`).element().children[0];
  if (warningBg == null || errorBg == null) {
    throw new Error(`Expected background layers for warning and error buttons`);
  }

  expect(getComputedStyle(warningBg).backgroundColor).toBe(`rgba(0, 0, 0, 0)`);
  expect(getComputedStyle(errorBg).backgroundColor).toBe(`rgba(0, 0, 0, 0)`);
});

test(`transitioning selected to success does not remount and preserves flex-1 sizing`, async () => {
  onShootingStarsMount.mockClear();

  const renderScreen = (state: `selected` | `success`) => (
    <Theme theme="dark">
      <View className="w-64 bg-bg p-4" style={{ height: 160 }}>
        <TextAnswerButton
          testID="transition-btn"
          className="flex-1"
          state={state}
          text="银"
        />
      </View>
    </Theme>
  );

  const result = await render(renderScreen(`selected`));
  const btnLocator = page.getByTestId(`transition-btn`);
  await expect.element(btnLocator).toBeInTheDocument();
  await expect.element(page.getByTestId(`shooting-stars`)).toBeInTheDocument();

  const beforeEl = btnLocator.element();
  const beforeStarsEl = page.getByTestId(`shooting-stars`).element();
  await expect.poll(() => onShootingStarsMount.mock.calls.length).toBe(1);
  expect(beforeEl.getBoundingClientRect().height).toBeGreaterThan(100);

  await result.rerender(renderScreen(`success`));

  const bgLayer = beforeEl.children[0];
  if (bgLayer == null) {
    throw new Error(`Expected background layer on TextAnswerButton`);
  }

  await expect
    .poll(() => getComputedStyle(bgLayer).backgroundColor)
    .toBe(`rgb(25, 50, 34)`);

  await new Promise(requestAnimationFrame);

  const afterEl = page.getByTestId(`transition-btn`).element();
  const afterStarsEl = page.getByTestId(`shooting-stars`).element();
  expect(afterEl).toBe(beforeEl);
  expect(afterStarsEl).toBe(beforeStarsEl);
  expect(onShootingStarsMount).toHaveBeenCalledTimes(1);
  expect(afterEl.getBoundingClientRect().height).toBeGreaterThan(100);
});
