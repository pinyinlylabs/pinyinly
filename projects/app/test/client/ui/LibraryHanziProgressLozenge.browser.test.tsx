import type { HanziWord } from "#data/model.ts";
import { ComponentLozenge } from "#client/ui/ComponentLozenge.tsx";
import { LibraryHanziProgressLozengeDisplay } from "#client/ui/LibraryHanziProgressLozenge.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { Text } from "#client/ui/Text.tsx";
import "#global.css";
import { Pressable } from "react-native";
import { PortalHost, PortalProvider } from "react-native-teleport";
import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: ({ icon }: { icon: string }) => (
    <span
      data-testid={icon}
      style={{ display: `inline-block`, width: 12, height: 12 }}
    />
  ),
}));
vi.mock(`expo-router`, () => ({ useRouter: () => ({ push: vi.fn() }) }));

function Meaning({
  onSelect,
  rank = 1,
  isQueued = false,
  hanziWord = `觉得:feel`,
  size = `md`,
}: {
  onSelect: () => void;
  rank?: 0 | 1;
  isQueued?: boolean;
  hanziWord?: HanziWord;
  size?: `sm` | `md`;
}) {
  return (
    <PortalProvider>
      <Theme theme="dark">
        <Pressable
          accessible={false}
          focusable={false}
          onPress={onSelect}
          className="w-80 max-w-full flex-row flex-wrap items-center gap-2"
        >
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: false }}
            aria-checked={false}
            onPress={(event) => {
              event.stopPropagation();
              onSelect();
            }}
          >
            <Text>feel; think</Text>
          </Pressable>
          <LibraryHanziProgressLozengeDisplay
            rank={rank}
            progress={0.5}
            hanziWord={hanziWord}
            skillSrsStates={new Map()}
            hasPinyin
            isQueued={isQueued}
            size={size}
          />
        </Pressable>
        <PortalHost name="root" />
      </Theme>
    </PortalProvider>
  );
}

test(`the lozenge opens proficiency details without selecting the meaning`, async () => {
  const onSelect = vi.fn();
  await render(<Meaning onSelect={onSelect} />);

  const trigger = page.getByRole(`button`, {
    name: `Novice. Bookmark and proficiency details`,
  });
  await expect.element(trigger).toBeVisible();
  await trigger.click();
  await expect
    .element(
      page.getByText(`Each word has its own proficiency level.`, {
        exact: false,
      }),
    )
    .toBeVisible();
  await expect
    .element(page.getByText(`Meaning`, { exact: true }))
    .toBeVisible();
  await userEvent.keyboard(`{Escape}`);
  expect(onSelect).not.toHaveBeenCalled();

  await page.getByText(`feel; think`).click();
  expect(onSelect).toHaveBeenCalledOnce();
});

test(`keyboard users can open and dismiss the combined popover without selecting the meaning`, async () => {
  const onSelect = vi.fn();
  await render(<Meaning onSelect={onSelect} />);
  const trigger = page.getByRole(`button`, {
    name: `Novice. Bookmark and proficiency details`,
  });
  await expect.element(trigger).toBeVisible();
  trigger.element().focus();
  await userEvent.keyboard(`{Enter}`);
  await expect.element(page.getByRole(`dialog`)).toBeVisible();
  await userEvent.keyboard(`{Escape}`);
  await expect.element(trigger).toHaveFocus();
  expect(onSelect).not.toHaveBeenCalled();
});

test(`queued rank-zero words are Queued while unqueued words hide the lozenge`, async () => {
  await render(<Meaning onSelect={vi.fn()} rank={0} />);
  await expect
    .element(
      page.getByRole(`button`, {
        name: `Not Started. Bookmark and proficiency details`,
      }),
    )
    .not.toBeInTheDocument();

  await render(
    <PortalProvider>
      <Theme theme="light">
        <LibraryHanziProgressLozengeDisplay
          rank={0}
          progress={0}
          hanziWord="觉得:feel"
          skillSrsStates={new Map()}
          hasPinyin
          isQueued
        />
        <ComponentLozenge isStructural />
        <PortalHost name="root" />
      </Theme>
    </PortalProvider>,
  );
  const queuedTrigger = page.getByRole(`button`, {
    name: `Queued. Bookmark and proficiency details`,
  });
  const componentTrigger = page.getByRole(`button`, {
    name: `Component`,
  });
  await expect.element(queuedTrigger).toBeVisible();
  await expect.element(componentTrigger).toBeVisible();

  const queuedEl = queuedTrigger.element();
  const componentEl = componentTrigger.element();
  const queuedStyle = getComputedStyle(queuedEl);
  const componentStyle = getComputedStyle(componentEl);
  expect(queuedStyle.borderColor).toBe(componentStyle.borderColor);
  expect(queuedStyle.backgroundColor).toBe(componentStyle.backgroundColor);

  const queuedTextStyle = getComputedStyle(queuedEl.firstElementChild!);
  const componentTextStyle = getComputedStyle(componentEl.firstElementChild!);
  expect(queuedTextStyle.color).toBe(componentTextStyle.color);
});

test(`proficiency details open as a centered scrollable modal inside a narrow viewport`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(320, 480);
  try {
    await render(<Meaning onSelect={vi.fn()} hanziWord="一:one" />);
    await page
      .getByRole(`button`, {
        name: `Novice. Bookmark and proficiency details`,
      })
      .click();
    const dialog = page.getByRole(`dialog`);
    await expect.element(dialog).toBeVisible();
    expect(dialog.element().getAttribute(`aria-modal`)).toBe(`true`);
    await expect
      .poll(() => {
        const rect = dialog.element().getBoundingClientRect();
        return (
          rect.left >= 16 &&
          rect.right <= 304 &&
          rect.top >= 16 &&
          rect.bottom <= 464
        );
      })
      .toBe(true);

    await page.getByText(`Pronunciation`, { exact: true }).click();
    const lastSkill = page.getByText(`Tone`, { exact: true });
    await expect.element(lastSkill).toBeVisible();
    lastSkill.element().scrollIntoView({ block: `nearest` });
    await expect
      .poll(() => {
        const rect = lastSkill.element().getBoundingClientRect();
        const dialogRect = dialog.element().getBoundingClientRect();
        return rect.top >= dialogRect.top && rect.bottom <= dialogRect.bottom;
      })
      .toBe(true);
    await page
      .getByTestId(`popover-backdrop`)
      .click({ position: { x: 8, y: 8 } });
    await expect.element(dialog).not.toBeInTheDocument();
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});

test(`sm lozenge renders shorter than md and still opens proficiency details without selecting the meaning`, async () => {
  const { unmount } = await render(
    <PortalProvider>
      <Theme theme="dark">
        <LibraryHanziProgressLozengeDisplay
          rank={1}
          progress={0.5}
          hanziWord="觉得:feel"
          skillSrsStates={new Map()}
          hasPinyin
          size="md"
        />
        <LibraryHanziProgressLozengeDisplay
          rank={2}
          progress={0.5}
          hanziWord="觉得:feel"
          skillSrsStates={new Map()}
          hasPinyin
          size="sm"
        />
        <PortalHost name="root" />
      </Theme>
    </PortalProvider>,
  );

  const mdTrigger = page.getByRole(`button`, {
    name: `Novice. Bookmark and proficiency details`,
  });
  const smTrigger = page.getByRole(`button`, {
    name: `Apprentice. Bookmark and proficiency details`,
  });
  await expect.element(mdTrigger).toBeVisible();
  await expect.element(smTrigger).toBeVisible();

  const mdHeight = mdTrigger.element().getBoundingClientRect().height;
  const smHeight = smTrigger.element().getBoundingClientRect().height;
  expect(smHeight).toBeLessThan(mdHeight);

  await unmount();

  const onSelect = vi.fn();
  await render(<Meaning onSelect={onSelect} size="sm" />);
  const smallTrigger = page.getByRole(`button`, {
    name: `Novice. Bookmark and proficiency details`,
  });
  await smallTrigger.click();
  await expect.element(page.getByRole(`dialog`)).toBeVisible();
  await userEvent.keyboard(`{Escape}`);
  expect(onSelect).not.toHaveBeenCalled();
});
