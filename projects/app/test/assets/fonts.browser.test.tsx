// pyly-not-src-test

import { Text } from "#client/ui/Text.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import "#global.css";
import { beforeAll, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { page, server } from "vitest/browser";

const BUNDLED_FONT_FACES = [
  [
    `NationalPark`,
    new URL(
      `../../src/assets/fonts/NationalPark/NationalPark-VariableFont_wght.ttf`,
      import.meta.url,
    ).href,
  ],
  [
    `MiSans`,
    new URL(
      `../../src/assets/fonts/MiSansVF/MiSansVF.subset.ttf`,
      import.meta.url,
    ).href,
  ],
  [
    `MiSansL3`,
    new URL(
      `../../src/assets/fonts/MiSansL3/MiSansL3.subset.ttf`,
      import.meta.url,
    ).href,
  ],
  [
    `NotoSansSC`,
    new URL(
      `../../src/assets/fonts/NotoSansSC/NotoSansSC-VariableFont_wght.subset.ttf`,
      import.meta.url,
    ).href,
  ],
  [
    `PinyinlyComponents`,
    new URL(
      `../../src/assets/fonts/PinyinlyComponents/PinyinlyComponentsVF.subset.ttf`,
      import.meta.url,
    ).href,
  ],
  [
    `PlangothicP2`,
    new URL(
      `../../src/assets/fonts/Plangothic/PlangothicP2-Regular.subset.ttf`,
      import.meta.url,
    ).href,
  ],
] as const;

const EXPECTED_TIER_GLYPHS = [
  { family: `MiSans`, chars: [`学`, `子`, `龸`] },
  { family: `MiSansL3`, chars: [`𭕄`, `𠀎`, `𠂆`, `𠂊`, `𠂋`] },
  {
    family: `NotoSansSC`,
    chars: [
      `⺀`,
      `⺆`,
      `⺊`,
      `⺍`,
      `⺺`,
      `⺼`,
      `㇀`,
      `㇂`,
      `㇆`,
      `㇇`,
      `㇉`,
      `㇏`,
      `㇐`,
      `㇒`,
      `㇔`,
      `㇖`,
      `㇗`,
      `㇚`,
      `㇜`,
    ],
  },
  { family: `PinyinlyComponents`, chars: [`\uE000`, `\uE001`] },
  { family: `PlangothicP2`, chars: [`𰃮`, `㇤`, `㇥`] },
] as const;

function rasterizeGlyph(char: string, fontFamily: string): Uint8ClampedArray {
  const canvas = document.createElement(`canvas`);
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext(`2d`);
  if (ctx == null) {
    throw new Error(`Expected 2d canvas context`);
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = `#000000`;
  ctx.textBaseline = `alphabetic`;
  ctx.textAlign = `center`;
  ctx.font = `64px ${fontFamily}`;
  ctx.fillText(char, canvas.width / 2, 72);
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
}

function hasVisiblePixels(pixels: Uint8ClampedArray): boolean {
  for (let i = 3; i < pixels.length; i += 4) {
    if ((pixels[i] ?? 0) > 0) {
      return true;
    }
  }
  return false;
}

function pixelsEqual(a: Uint8ClampedArray, b: Uint8ClampedArray): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

beforeAll(async () => {
  const loadedFaces = await Promise.all(
    BUNDLED_FONT_FACES.map(async ([family, url]) => {
      const face = new FontFace(family, `url(${url})`);
      const loaded = await face.load();
      document.fonts.add(loaded);
      return loaded;
    }),
  );
  await document.fonts.ready;

  for (const face of loadedFaces) {
    expect(face.status, `${face.family} FontFace status`).toBe(`loaded`);
  }
});

test(`resolves each fallback tier glyph through --font-sans to its exact bundled font face`, async () => {
  await render(
    <Theme theme="light">
      <View className="bg-bg p-4">
        <Text testID="font-sans-probe" className="font-sans text-2xl">
          学
        </Text>
      </View>
    </Theme>,
  );

  const probe = page.getByTestId(`font-sans-probe`);
  await expect.element(probe).toBeInTheDocument();

  const computedFontFamily = getComputedStyle(probe.element()).fontFamily;
  for (const [family] of BUNDLED_FONT_FACES) {
    expect(
      computedFontFamily,
      `computed font-sans should include ${family}`,
    ).toContain(family);
  }

  for (const { family, chars } of EXPECTED_TIER_GLYPHS) {
    const isolatedFontStack = `"NationalPark", "${family}"`;
    const notdefPixels = rasterizeGlyph(`\uF8FF`, isolatedFontStack);

    for (const char of chars) {
      const codePointHex = char.codePointAt(0)?.toString(16).toUpperCase();
      const label = `${char} (U+${codePointHex}) -> ${family}`;

      const cascadePixels = rasterizeGlyph(char, computedFontFamily);
      const expectedFamilyPixels = rasterizeGlyph(char, isolatedFontStack);
      const systemFallbackPixels = rasterizeGlyph(
        char,
        `"NationalPark", "__pyly_nonexistent_font__"`,
      );

      expect(
        hasVisiblePixels(cascadePixels),
        `${label} should render visible pixels`,
      ).toBe(true);
      expect(
        pixelsEqual(cascadePixels, expectedFamilyPixels),
        `${label} via --font-sans should match isolated "${family}"`,
      ).toBe(true);
      expect(
        pixelsEqual(cascadePixels, notdefPixels),
        `${label} should not render .notdef`,
      ).toBe(false);
      expect(
        pixelsEqual(cascadePixels, systemFallbackPixels),
        `${label} should not fall back to system font`,
      ).toBe(false);
    }
  }
});

test.skipIf(server.platform !== `darwin`)(
  `captures font cascade specimen screenshot on macOS`,
  async () => {
    await render(
      <Theme theme="light">
        <View
          testID="font-cascade-specimen"
          className="w-[380px] gap-3 bg-bg p-4"
        >
          <View className="gap-1">
            <Text className="pyly-body-dt">
              学 decomposition (MiSans + PlangothicP2)
            </Text>
            <Text className="font-sans text-4xl text-fg-loud">学 𰃮 子</Text>
          </View>
          <View className="gap-1">
            <Text className="pyly-body-dt">MiSansL3</Text>
            <Text className="font-sans text-2xl text-fg-loud">
              𭕄 𠀎 𠂆 𠂊 𠂋
            </Text>
          </View>
          <View className="gap-1">
            <Text className="pyly-body-dt">NotoSansSC</Text>
            <Text className="font-sans text-2xl text-fg-loud">
              ⺀ ⺆ ⺊ ⺍ ⺺ ⺼
            </Text>
            <Text className="font-sans text-2xl text-fg-loud">
              ㇀ ㇂ ㇆ ㇇ ㇉ ㇏ ㇒ ㇖ ㇗ ㇚
            </Text>
          </View>
          <View className="gap-1">
            <Text className="pyly-body-dt">PinyinlyComponents</Text>
            <Text className="font-sans text-2xl text-fg-loud"> </Text>
          </View>
          <View className="gap-1">
            <Text className="pyly-body-dt">PlangothicP2</Text>
            <Text className="font-sans text-2xl text-fg-loud">𰃮</Text>
          </View>
        </View>
      </Theme>,
    );

    const specimen = page.getByTestId(`font-cascade-specimen`);
    await expect.element(specimen).toBeInTheDocument();
    await expect(specimen).toMatchScreenshot(`font-cascade-specimen`);
  },
);
