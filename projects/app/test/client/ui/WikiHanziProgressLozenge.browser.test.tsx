import type { HanziWord } from "#data/model.ts";
import { WikiHanziProgressLozengeDisplay } from "#client/ui/WikiHanziProgressLozenge.tsx";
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
  isBookmarked = false,
  hanziWord = `觉得:feel`,
}: {
  onSelect: () => void;
  rank?: 0 | 1;
  isBookmarked?: boolean;
  hanziWord?: HanziWord;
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
          <WikiHanziProgressLozengeDisplay
            rank={rank}
            progress={0.5}
            hanziWord={hanziWord}
            skillSrsStates={new Map()}
            hasPinyin
            isBookmarked={isBookmarked}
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

test(`keyboard users can open and dismiss the combined menu without selecting the meaning`, async () => {
  const onSelect = vi.fn();
  await render(<Meaning onSelect={onSelect} />);
  const trigger = page.getByRole(`button`, {
    name: `Novice. Bookmark and proficiency details`,
  });
  await expect.element(trigger).toBeVisible();
  trigger.element().focus();
  await userEvent.keyboard(`{Enter}`);
  await expect.element(page.getByRole(`menu`)).toBeVisible();
  await userEvent.keyboard(`{Escape}`);
  await expect.element(trigger).toHaveFocus();
  expect(onSelect).not.toHaveBeenCalled();
});

test(`bookmarked rank-zero words are Queued while unbookmarked words are Not Started`, async () => {
  await render(<Meaning onSelect={vi.fn()} rank={0} />);
  await expect
    .element(
      page.getByRole(`button`, {
        name: `Not Started. Bookmark and proficiency details`,
      }),
    )
    .toBeVisible();

  await render(<Meaning onSelect={vi.fn()} rank={0} isBookmarked />);
  await expect
    .element(
      page.getByRole(`button`, {
        name: `Queued. Bookmark and proficiency details`,
      }),
    )
    .toBeVisible();
});

test(`proficiency details stay scrollable inside a narrow viewport`, async () => {
  const { innerWidth, innerHeight } = window;
  await page.viewport(320, 480);
  try {
    await render(<Meaning onSelect={vi.fn()} hanziWord="一:one" />);
    await page
      .getByRole(`button`, {
        name: `Novice. Bookmark and proficiency details`,
      })
      .click();
    const menu = page.getByRole(`menu`);
    await expect.element(menu).toBeVisible();
    await expect
      .poll(() => {
        const rect = menu.element().getBoundingClientRect();
        return (
          rect.left >= 0 &&
          rect.right <= 320 &&
          rect.top >= 0 &&
          rect.bottom <= 480
        );
      })
      .toBe(true);

    const lastSkill = page.getByText(`Pronunciation tone`, { exact: true });
    lastSkill.element().scrollIntoView({ block: `nearest` });
    await expect
      .poll(() => {
        const rect = lastSkill.element().getBoundingClientRect();
        const menuRect = menu.element().getBoundingClientRect();
        return rect.top >= menuRect.top && rect.bottom <= menuRect.bottom;
      })
      .toBe(true);
    await userEvent.keyboard(`{Escape}`);
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
});
