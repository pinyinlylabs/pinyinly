import { StudyListCheckboxTree } from "#client/ui/StudyListCheckboxTree.tsx";
import { Theme } from "#client/ui/Theme.tsx";
import { View } from "#client/ui/View.tsx";
import type { CustomStudyListId } from "#data/model.ts";
import { buildStudyListTree } from "#data/studyLists.ts";
import "#global.css";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: ({ icon, size = 24 }: { icon: string; size?: number }) => (
    <span
      data-icon={icon}
      style={{ display: `inline-block`, width: size, height: size }}
    />
  ),
}));

test.for([
  { variant: `menu`, expectedStep: 20 },
  { variant: `settings`, expectedStep: 24 },
] as const)(
  `$variant variant indents 3-level leaf rows uniformly past their parent`,
  async ({ variant, expectedStep }) => {
    const comprehensiveId = `comprehensive` as CustomStudyListId;
    const ch17Id = `ch17` as CustomStudyListId;
    const text1Id = `text1` as CustomStudyListId;
    const text2Id = `text2` as CustomStudyListId;
    const text3Id = `text3` as CustomStudyListId;
    const listeningId = `listening` as CustomStudyListId;
    const lesson1Id = `lesson1` as CustomStudyListId;

    const lists = [
      {
        listId: comprehensiveId,
        name: `Comprehensive`,
        parentId: null,
        createdAt: new Date(2026, 0, 1),
      },
      {
        listId: ch17Id,
        name: `Ch 17`,
        parentId: comprehensiveId,
        createdAt: new Date(2026, 0, 2),
      },
      {
        listId: text1Id,
        name: `Text 1`,
        parentId: ch17Id,
        createdAt: new Date(2026, 0, 3),
      },
      {
        listId: text2Id,
        name: `Text 2`,
        parentId: ch17Id,
        createdAt: new Date(2026, 0, 4),
      },
      {
        listId: text3Id,
        name: `Text 3`,
        parentId: ch17Id,
        createdAt: new Date(2026, 0, 5),
      },
      {
        listId: listeningId,
        name: `Listening`,
        parentId: null,
        createdAt: new Date(2026, 0, 6),
      },
      {
        listId: lesson1Id,
        name: `Lesson 1`,
        parentId: listeningId,
        createdAt: new Date(2026, 0, 7),
      },
    ];
    const tree = buildStudyListTree(lists, []);
    const enabledByListId = new Map(lists.map((list) => [list.listId, true]));

    await render(
      <Theme theme="default">
        <View className="w-80 bg-bg p-3">
          <StudyListCheckboxTree
            variant={variant}
            bookmarksEnabled
            bookmarksWordCount={12}
            lists={lists}
            tree={tree}
            enabledByListId={enabledByListId}
            onToggleBookmarks={() => {}}
            onToggleSubtree={() => {}}
          />
        </View>
      </Theme>,
    );

    await page.getByRole(`button`, { name: `Expand Comprehensive` }).click();
    await page.getByRole(`button`, { name: `Expand Ch 17` }).click();
    await page.getByRole(`button`, { name: `Expand Listening` }).click();

    const bookmarksLeft = page
      .getByRole(`checkbox`, { name: /^Bookmarks\b/u })
      .element()
      .getBoundingClientRect().left;
    const comprehensiveLeft = page
      .getByRole(`checkbox`, { name: /^Comprehensive\b/u })
      .element()
      .getBoundingClientRect().left;
    const ch17Left = page
      .getByRole(`checkbox`, { name: /^Ch 17\b/u })
      .element()
      .getBoundingClientRect().left;
    const text1Left = page
      .getByRole(`checkbox`, { name: /^Text 1\b/u })
      .element()
      .getBoundingClientRect().left;
    const text2Left = page
      .getByRole(`checkbox`, { name: /^Text 2\b/u })
      .element()
      .getBoundingClientRect().left;
    const text3Left = page
      .getByRole(`checkbox`, { name: /^Text 3\b/u })
      .element()
      .getBoundingClientRect().left;
    const listeningLeft = page
      .getByRole(`checkbox`, { name: /^Listening\b/u })
      .element()
      .getBoundingClientRect().left;
    const lesson1Left = page
      .getByRole(`checkbox`, { name: /^Lesson 1\b/u })
      .element()
      .getBoundingClientRect().left;

    expect(bookmarksLeft).toBeCloseTo(comprehensiveLeft, 1);
    expect(listeningLeft).toBeCloseTo(comprehensiveLeft, 1);
    expect(ch17Left - comprehensiveLeft).toBeCloseTo(expectedStep, 1);
    expect(text1Left - ch17Left).toBeCloseTo(expectedStep, 1);
    expect(text2Left).toBeCloseTo(text1Left, 1);
    expect(text3Left).toBeCloseTo(text1Left, 1);
    expect(lesson1Left - listeningLeft).toBeCloseTo(expectedStep, 1);
  },
);

test(`flat study lists align Bookmarks and root lists without extra chevron gutter`, async () => {
  const listAId = `listA` as CustomStudyListId;
  const listBId = `listB` as CustomStudyListId;
  const lists = [
    {
      listId: listAId,
      name: `List A`,
      parentId: null,
      createdAt: new Date(2026, 0, 1),
    },
    {
      listId: listBId,
      name: `List B`,
      parentId: null,
      createdAt: new Date(2026, 0, 2),
    },
  ];
  const tree = buildStudyListTree(lists, []);
  const enabledByListId = new Map(lists.map((list) => [list.listId, true]));

  await render(
    <Theme theme="default">
      <View className="w-80 bg-bg p-3">
        <StudyListCheckboxTree
          variant="settings"
          bookmarksEnabled
          lists={lists}
          tree={tree}
          enabledByListId={enabledByListId}
          onToggleBookmarks={() => {}}
          onToggleSubtree={() => {}}
        />
      </View>
    </Theme>,
  );

  const bookmarksCheckbox = page.getByRole(`checkbox`, {
    name: /^Bookmarks\b/u,
  });
  const listACheckbox = page.getByRole(`checkbox`, { name: /^List A\b/u });
  await expect.element(bookmarksCheckbox).toBeInTheDocument();
  await expect.element(listACheckbox).toBeInTheDocument();

  const bookmarksLeft = bookmarksCheckbox
    .element()
    .getBoundingClientRect().left;
  const listALeft = listACheckbox.element().getBoundingClientRect().left;

  expect(listALeft).toBeCloseTo(bookmarksLeft, 1);
  await expect
    .element(page.getByRole(`button`, { name: /Expand/u }))
    .not.toBeInTheDocument();
});
