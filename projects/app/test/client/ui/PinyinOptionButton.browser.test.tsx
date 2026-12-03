import { PinyinOptionButton } from "#client/ui/PinyinOptionButton.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import type { IconRegistry } from "#client/ui/iconRegistry.ts";
import "#global.css";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

vi.mock(import(`#client/ui/iconRegistry.ts`), () => ({
  iconRegistry: {} as IconRegistry,
  iconNames: [],
}));

test(`active PinyinOptionButton in light mode uses darker cyan border and even darker text with accessible contrast`, async () => {
  await render(
    <Theme theme="light">
      <View className="flex-row gap-2 bg-bg p-8">
        <PinyinOptionButton
          pinyin="jiāo"
          shortcutKey="1"
          testID="inactive-pinyin-button"
        />
        <PinyinOptionButton
          pinyin="jiǎo"
          shortcutKey="3"
          active
          testID="active-pinyin-button"
        />
        <PinyinOptionButton
          pinyin="jiao"
          shortcutKey="5"
          active
          testID="tone5-pinyin-button"
        />
        <View testID="bg-probe" className="size-4 bg-bg" />
        <View testID="cyan-probe" className="size-4 bg-cyan" />
      </View>
    </Theme>,
  );

  const activeButton = page.getByTestId(`active-pinyin-button`);
  await expect.element(activeButton).toBeInTheDocument();
  const activeFace = activeButton.element().firstElementChild;
  const inactiveFace = page
    .getByTestId(`inactive-pinyin-button`)
    .element().firstElementChild;
  const tone5Face = page
    .getByTestId(`tone5-pinyin-button`)
    .element().firstElementChild;
  if (activeFace == null || inactiveFace == null || tone5Face == null) {
    throw new Error(`Expected PinyinOptionButton to render its face`);
  }

  const pageBg = getComputedStyle(
    page.getByTestId(`bg-probe`).element(),
  ).backgroundColor;
  const expectedCyan = getComputedStyle(
    page.getByTestId(`cyan-probe`).element(),
  ).backgroundColor;
  expect(expectedCyan).toBe(`rgb(0, 117, 149)`);

  const activeFaceStyle = getComputedStyle(activeFace);
  expect(activeFaceStyle.borderTopColor).toBe(expectedCyan);
  expect(
    contrastRatio(activeFaceStyle.borderTopColor, pageBg),
  ).toBeGreaterThanOrEqual(4.5);

  const pinyinText = page.getByText(`jiǎo`, { exact: true }).element();
  const shortcutText = page.getByText(`3`, { exact: true }).element();
  const pinyinColor = getComputedStyle(pinyinText).color;
  const shortcutColor = getComputedStyle(shortcutText).color;

  expect(contrastRatio(pinyinColor, pageBg)).toBeGreaterThanOrEqual(4.5);
  expect(relativeLuminance(pinyinColor)).toBeLessThan(
    relativeLuminance(activeFaceStyle.borderTopColor),
  );
  expect(
    contrastRatio(blendOver(shortcutColor, pageBg), pageBg),
  ).toBeGreaterThanOrEqual(2.8);

  // Neutral tone 5 stays visually inactive even when active={true}.
  expect(getComputedStyle(tone5Face).borderTopColor).toBe(
    getComputedStyle(inactiveFace).borderTopColor,
  );
  expect(
    getComputedStyle(page.getByText(`jiao`, { exact: true }).element()).color,
  ).toBe(
    getComputedStyle(page.getByText(`jiāo`, { exact: true }).element()).color,
  );
});

test(`active PinyinOptionButton in dark mode uses bright cyan border and text with high contrast`, async () => {
  await render(
    <Theme theme="dark">
      <View className="flex-row gap-2 bg-bg p-8">
        <PinyinOptionButton
          pinyin="jiǎo"
          shortcutKey="3"
          active
          testID="active-pinyin-button"
        />
        <View testID="bg-probe" className="size-4 bg-bg" />
        <View testID="cyan-probe" className="size-4 bg-cyan" />
      </View>
    </Theme>,
  );

  const activeButton = page.getByTestId(`active-pinyin-button`);
  await expect.element(activeButton).toBeInTheDocument();
  const activeFace = activeButton.element().firstElementChild;
  if (activeFace == null) {
    throw new Error(`Expected PinyinOptionButton to render its face`);
  }

  const pageBg = getComputedStyle(
    page.getByTestId(`bg-probe`).element(),
  ).backgroundColor;
  const expectedCyan = getComputedStyle(
    page.getByTestId(`cyan-probe`).element(),
  ).backgroundColor;
  expect(expectedCyan).toBe(`rgb(0, 211, 242)`);

  expect(getComputedStyle(activeFace).borderTopColor).toBe(expectedCyan);

  const pinyinColor = getComputedStyle(
    page.getByText(`jiǎo`, { exact: true }).element(),
  ).color;
  expect(pinyinColor).toBe(expectedCyan);
  expect(contrastRatio(pinyinColor, pageBg)).toBeGreaterThanOrEqual(7);
});

function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function parseRgba(cssColor: string): [number, number, number, number] {
  const canvas = document.createElement(`canvas`);
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext(`2d`);
  if (ctx == null) {
    throw new Error(`Expected 2d canvas context`);
  }
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = cssColor;
  ctx.fillRect(0, 0, 1, 1);
  const data = ctx.getImageData(0, 0, 1, 1).data;
  return [data[0] ?? 0, data[1] ?? 0, data[2] ?? 0, (data[3] ?? 255) / 255];
}

function blendOver(fgCss: string, bgCss: string): string {
  const [fr, fg, fb, fa] = parseRgba(fgCss);
  const [br, bg, bb] = parseRgba(bgCss);
  const r = Math.round(fr * fa + br * (1 - fa));
  const g = Math.round(fg * fa + bg * (1 - fa));
  const b = Math.round(fb * fa + bb * (1 - fa));
  return `rgb(${r}, ${g}, ${b})`;
}

function relativeLuminance(cssColor: string): number {
  const [r, g, b] = parseRgba(cssColor);
  const toLinear = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}
