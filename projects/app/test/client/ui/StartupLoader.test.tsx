import { renderToStaticMarkup } from "react-dom/server.browser";
import { expect, test } from "vitest";
import { StartupLoader } from "#client/ui/StartupLoader.tsx";

test(`renders the startup loader with its logomark and bootstrap script`, () => {
  const html = renderToStaticMarkup(<StartupLoader />);

  expect(html).toContain(`id="pyly-startup"`);
  expect(html).toContain(`id="pyly-startup-logo"`);
  expect(html).toMatch(/<path\b[^>]*data-startup-loader-stroke=""/u);
  expect(html).toContain(`role="progressbar"`);
  expect(html).toContain(
    `id="pyly-startup-recovery" style="visibility:hidden"`,
  );
  expect(html).toContain(`#pyly-startup-recovery p { margin: 12px 0 0; }`);
  expect(html).toContain(`Pinyinly couldn&#x27;t load`);
  expect(html).toContain(
    `[data-startup-loader-error] [data-startup-loader-progress] { display: none; }`,
  );
  expect(html).toContain(`pyly-startup-logo-draw`);
  expect(html).toContain(`@keyframes pyly-startup-progress-reveal`);
  expect(html).toContain(
    `animation:pyly-startup-progress-reveal 500ms ease-out 3000ms both`,
  );
  expect(html).toContain(`from { width: 0%; }`);
  expect(html).toContain(
    `animation:pyly-startup-fill 60s cubic-bezier(0.1, 0.8, 0.2, 1) 3500ms both`,
  );
  expect(html).toContain(
    `[data-startup-loader-progress],\n  [data-startup-loader-progress-fill] { animation: none !important; }`,
  );
  expect(html).toMatch(/<script\b[^>]*>[\s\S]+<\/script>/u);
  expect(html).toMatch(/<h1\b[^>]*>Enable JavaScript<\/h1>/u);
  expect(html).toContain(
    `Pinyinly needs JavaScript to load. It looks like JavaScript is disabled in your browser.`,
  );
});

test(`allows showing the progress bar immediately when progressDelayMs is zero`, () => {
  const html = renderToStaticMarkup(<StartupLoader progressDelayMs={0} />);

  expect(html).not.toContain(`animation:pyly-startup-progress-reveal`);
  expect(html).toContain(
    `animation:pyly-startup-fill 60s cubic-bezier(0.1, 0.8, 0.2, 1) 0ms both`,
  );
});
