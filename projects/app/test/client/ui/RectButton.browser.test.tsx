import { RectButton } from "#client/ui/RectButton.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import type { IconRegistry } from "#client/ui/iconRegistry.ts";
import { forcePseudoStateByTestId } from "#test/util/browser.ts";
import "#global.css";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

vi.mock(import(`#client/ui/iconRegistry.ts`), () => ({
  iconRegistry: {} as IconRegistry,
  iconNames: [],
}));

test(`filled RectButton focus-visible with default foreground`, async () => {
  await render(
    <Theme theme="default">
      <View testID="pyly-snapshot" className="inline-flex p-8">
        <RectButton variant="filled" testID="rect-button" />
      </View>
    </Theme>,
  );

  const button = page.getByTestId(`rect-button`);
  await expect.element(button).toBeInTheDocument();

  await forcePseudoStateByTestId(`rect-button`, [`focus-visible`]);
  await expect(page.getByTestId(`pyly-snapshot`)).toMatchScreenshot(`default`);
});

test(`filled RectButton focus-visible with custom foreground`, async () => {
  await render(
    <Theme theme="default">
      <View testID="pyly-snapshot" className="inline-flex p-8">
        <RectButton color="danger" variant="filled" testID="rect-button" />
      </View>
    </Theme>,
  );

  const button = page.getByTestId(`rect-button`);
  await expect.element(button).toBeInTheDocument();

  await forcePseudoStateByTestId(`rect-button`, [`focus-visible`]);
  await expect(page.getByTestId(`pyly-snapshot`)).toMatchScreenshot(
    `custom-foreground`,
  );
});

test.for([`filled`, `outline`, `option`] as const)(
  `%s RectButton animates when pressed without reflow`,
  async (variant) => {
    const pressDepth = variant === `filled` ? 3 : 2;

    await render(
      <Theme theme="default">
        <RectButtonPressHarness variant={variant} />
      </Theme>,
    );

    await expect
      .element(page.getByTestId(`pressed-state-toggle`))
      .toBeInTheDocument();
    await expect.element(page.getByTestId(`rect-button`)).toBeInTheDocument();
    await expect
      .element(page.getByTestId(`following-content`))
      .toBeInTheDocument();
    const buttonLocator = page.getByTestId(`rect-button`);
    const button = buttonLocator.element();
    const followingContent = page.getByTestId(`following-content`).element();
    const face = button.firstElementChild;
    if (face == null) {
      throw new Error(`Expected RectButton to render its face`);
    }

    const initialUnhoveredShadow = getComputedStyle(face).boxShadow;
    await buttonLocator.hover();
    if (variant !== `filled`) {
      await expect
        .poll(() => getComputedStyle(face).boxShadow)
        .not.toBe(initialUnhoveredShadow);
    }
    for (let frame = 0; frame < 18; frame++) {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve();
        });
      });
    }

    const initialButtonRect = button.getBoundingClientRect();
    const initialFollowingTop = followingContent.getBoundingClientRect().top;
    const initialFaceTop = face.getBoundingClientRect().top;
    const initialStyle = getComputedStyle(face);
    const initialTranslate = initialStyle.translate;
    const initialShadow = initialStyle.boxShadow;
    expect(initialStyle.transitionProperty).toContain(`translate`);
    expect(initialStyle.transitionProperty).toContain(`box-shadow`);
    expect(initialStyle.transitionDuration).toBe(`0.1s`);
    expect(initialStyle.transitionTimingFunction).toBe(
      `cubic-bezier(0.4, 0, 0.2, 1)`,
    );
    expect(initialShadow).toContain(`${pressDepth}px`);
    const togglePressed = () => {
      page
        .getByTestId(`pressed-state-toggle`)
        .element()
        .dispatchEvent(new MouseEvent(`click`, { bubbles: true }));
    };
    const getTranslateY = (value: string) => {
      const y = value.split(/\s+/u)[1];
      return y == null ? 0 : Number(y.replace(`px`, ``));
    };
    const getShadowY = (value: string) => {
      const matches = [
        ...value.matchAll(/(-?\d+(?:\.\d+)?)px (-?\d+(?:\.\d+)?)px 0px 0px/gu),
      ];
      const match = matches.at(-1);
      if (match == null) {
        throw new Error(`Expected a box-shadow offset`);
      }

      return Number(match[2]);
    };

    const expectAnimatedTransitionWithoutReflow = async (
      startTranslate: string,
      startShadow: string,
    ) => {
      const observedTranslations = new Set([startTranslate]);
      const observedShadows = new Set([startShadow]);

      for (let frame = 0; frame < 18; frame++) {
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => {
            resolve();
          });
        });

        const faceStyle = getComputedStyle(face);
        observedTranslations.add(faceStyle.translate);
        observedShadows.add(faceStyle.boxShadow);
        expect(
          getTranslateY(faceStyle.translate) + getShadowY(faceStyle.boxShadow),
          `${faceStyle.translate}; ${faceStyle.boxShadow}`,
        ).toBeCloseTo(pressDepth, 0);
        const currentButtonRect = button.getBoundingClientRect();
        expect(currentButtonRect.width).toBe(initialButtonRect.width);
        expect(currentButtonRect.height).toBe(initialButtonRect.height);
        expect(followingContent.getBoundingClientRect().top).toBe(
          initialFollowingTop,
        );
      }

      expect(observedTranslations.size).toBeGreaterThan(2);
      expect(observedShadows.size).toBeGreaterThan(2);
    };

    togglePressed();
    await expect
      .poll(() => getComputedStyle(face).translate)
      .not.toBe(initialTranslate);
    await expectAnimatedTransitionWithoutReflow(
      initialTranslate,
      initialShadow,
    );

    const pressedTranslate = getComputedStyle(face).translate;
    const pressedShadow = getComputedStyle(face).boxShadow;
    expect(face.getBoundingClientRect().top - initialFaceTop).toBe(pressDepth);
    expect(getComputedStyle(button).paddingBottom).toBe(`${pressDepth}px`);
    expect(pressedShadow).not.toContain(`${pressDepth}px`);
    const pressedStyle = getComputedStyle(face);
    expect(pressedStyle.borderBottomWidth).toBe(
      variant === `filled` ? `0px` : variant === `outline` ? `2px` : `1px`,
    );
    if (variant !== `filled`) {
      expect(pressedStyle.borderBottomColor).toBe(
        pressedStyle.borderRightColor,
      );
    }
    await expect(page.getByTestId(`rect-button`)).toMatchScreenshot(
      `${variant}-pressed`,
    );

    togglePressed();
    await expect
      .poll(() => getComputedStyle(face).translate)
      .not.toBe(pressedTranslate);
    await expectAnimatedTransitionWithoutReflow(
      pressedTranslate,
      pressedShadow,
    );
    await expect
      .poll(() => getComputedStyle(face).translate)
      .toBe(initialTranslate);
    await expect
      .poll(() => getComputedStyle(face).boxShadow)
      .toBe(initialShadow);
  },
);

const filledColorThemes = [
  `light`,
  `light-success-panel`,
  `light-danger-panel`,
  `dark`,
  `dark-success-panel`,
  `dark-danger-panel`,
] as const;

test.for(filledColorThemes)(
  `filled RectButton matches fg at rest, brightens on hover, and has darker shadow in %s`,
  async (theme) => {
    await render(
      <Theme theme={theme}>
        <View className="inline-flex gap-4 bg-bg p-8">
          <RectButton variant="filled" testID="rect-button">
            Continue
          </RectButton>
          <View testID="fg-probe" className="size-4 bg-fg" />
          <View testID="fg-hover-probe" className="size-4 bg-fg-hover" />
        </View>
      </Theme>,
    );

    const buttonLocator = page.getByTestId(`rect-button`);
    await expect.element(buttonLocator).toBeInTheDocument();
    const face = buttonLocator.element().firstElementChild;
    if (face == null) {
      throw new Error(`Expected RectButton to render its face`);
    }

    const expectedRestingBg = getComputedStyle(
      page.getByTestId(`fg-probe`).element(),
    ).backgroundColor;
    const expectedHoverBg = getComputedStyle(
      page.getByTestId(`fg-hover-probe`).element(),
    ).backgroundColor;

    const restingStyle = getComputedStyle(face);
    expect(restingStyle.backgroundColor).toBe(expectedRestingBg);

    const shadowColor = restingStyle.boxShadow
      .replace(/\s*(-?\d+(?:\.\d+)?)px(?:\s+(-?\d+(?:\.\d+)?)px){3}/u, ``)
      .trim();
    expect(shadowColor).not.toBe(``);
    expect(relativeLuminance(shadowColor)).toBeLessThan(
      relativeLuminance(restingStyle.backgroundColor),
    );

    await buttonLocator.hover();
    await expect
      .poll(() => getComputedStyle(face).backgroundColor)
      .toBe(expectedHoverBg);
  },
);

test(`filled cyanold RectButton in light mode has >=3:1 contrast against bg and subtle darker shadow`, async () => {
  await render(
    <Theme theme="light">
      <View className="inline-flex gap-4 bg-bg p-8">
        <RectButton color="cyanold" variant="filled" testID="rect-button">
          Play
        </RectButton>
        <View testID="bg-probe" className="size-4 bg-bg" />
        <View testID="cyan-probe" className="size-4 bg-cyanold" />
      </View>
    </Theme>,
  );

  const buttonLocator = page.getByTestId(`rect-button`);
  await expect.element(buttonLocator).toBeInTheDocument();
  const face = buttonLocator.element().firstElementChild;
  if (face == null) {
    throw new Error(`Expected RectButton to render its face`);
  }

  const expectedCyanBg = getComputedStyle(
    page.getByTestId(`cyan-probe`).element(),
  ).backgroundColor;
  const pageBg = getComputedStyle(
    page.getByTestId(`bg-probe`).element(),
  ).backgroundColor;

  const restingStyle = getComputedStyle(face);
  expect(restingStyle.backgroundColor).toBe(expectedCyanBg);

  const contrastRatio = (a: string, b: string) => {
    const l1 = relativeLuminance(a);
    const l2 = relativeLuminance(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  expect(
    contrastRatio(restingStyle.backgroundColor, pageBg),
  ).toBeGreaterThanOrEqual(3);

  const shadowColor =
    /([a-z-]+\([^)]+\)|#[0-9a-f]+)\s+0px\s+3px\s+0px\s+0px/iu.exec(
      restingStyle.boxShadow,
    )?.[1] ?? ``;
  expect(shadowColor).not.toBe(``);
  expect(relativeLuminance(shadowColor)).toBeLessThan(
    relativeLuminance(restingStyle.backgroundColor),
  );
  expect(contrastRatio(restingStyle.backgroundColor, shadowColor)).toBeLessThan(
    1.7,
  );
});

test.for([`light`, `dark`] as const)(
  `disabled colored RectButtons render in neutral grey in %s`,
  async (theme) => {
    await render(
      <Theme theme={theme}>
        <View className="inline-flex flex-row gap-4 bg-bg p-8">
          <RectButton variant="filled" disabled testID="neutral-disabled">
            Save
          </RectButton>
          <RectButton
            color="blue"
            variant="filled"
            disabled
            testID="blue-filled-disabled"
          >
            Save
          </RectButton>
          <RectButton
            variant="barePrimary"
            disabled
            testID="bare-primary-disabled"
          >
            Save
          </RectButton>
        </View>
      </Theme>,
    );

    const neutralLocator = page.getByTestId(`neutral-disabled`);
    const blueFilledLocator = page.getByTestId(`blue-filled-disabled`);
    const barePrimaryLocator = page.getByTestId(`bare-primary-disabled`);

    await expect.element(neutralLocator).toBeInTheDocument();
    await expect.element(blueFilledLocator).toBeInTheDocument();
    await expect.element(barePrimaryLocator).toBeInTheDocument();

    const getFaceBg = (locator: typeof neutralLocator) => {
      const face = locator.element().firstElementChild;
      if (face == null) {
        throw new Error(`Expected RectButton to render its face`);
      }
      return getComputedStyle(face).backgroundColor;
    };

    const neutralBg = getFaceBg(neutralLocator);
    expect(getFaceBg(blueFilledLocator)).toBe(neutralBg);
    expect(getFaceBg(barePrimaryLocator)).toBe(neutralBg);
  },
);

function relativeLuminance(cssColor: string): number {
  const canvas = document.createElement(`canvas`);
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext(`2d`);
  if (ctx == null) {
    throw new Error(`Expected 2d canvas context`);
  }
  ctx.fillStyle = cssColor;
  ctx.fillRect(0, 0, 1, 1);
  const data = ctx.getImageData(0, 0, 1, 1).data;
  const toLinear = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * toLinear(data[0] ?? 0) +
    0.7152 * toLinear(data[1] ?? 0) +
    0.0722 * toLinear(data[2] ?? 0)
  );
}

function RectButtonPressHarness({
  variant,
}: {
  variant: `filled` | `outline` | `option`;
}) {
  const [pressed, setPressed] = useState(false);

  return (
    <View className="flex flex-col gap-4">
      <button
        type="button"
        data-testid="pressed-state-toggle"
        onClick={() => {
          setPressed((value) => !value);
        }}
      >
        Toggle pressed state
      </button>
      <View className="inline-flex flex-col gap-4">
        <RectButton
          variant={variant}
          pressed={pressed}
          testID="rect-button"
        ></RectButton>
        <View testID="following-content" className="h-4" />
      </View>
    </View>
  );
}
