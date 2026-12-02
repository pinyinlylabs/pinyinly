// @vitest-environment happy-dom

import { LibraryHanziSkillLevelBreakdownContent } from "#client/ui/LibraryHanziSkillLevelBreakdown.tsx";
import type { Skill, SrsStateType } from "#data/model.ts";
import { SkillKind, SrsKind } from "#data/model.ts";
import { hanziWordSkill } from "#data/skills.ts";
import { fireEvent, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: ({ icon }: { icon: string }) => <span data-testid={icon} />,
}));

function fsrsState(stability: number): SrsStateType {
  return {
    kind: SrsKind.FsrsFourPointFive,
    prevReviewAt: new Date(0),
    nextReviewAt: new Date(0),
    stability,
    difficulty: 0,
  };
}

test(`renders X-axis threshold labels and core skills without stage suffixes or per-row rank labels for multi-character words`, () => {
  const hanziWord = `考试:exam`;
  const skillSrsStates = new Map<Skill, SrsStateType>([
    [hanziWordSkill(SkillKind.HanziWordToGloss, hanziWord), fsrsState(7)],
    [
      hanziWordSkill(SkillKind.HanziWordToPinyinTyped, hanziWord),
      fsrsState(90),
    ],
  ]);

  const rendered = render(
    <LibraryHanziSkillLevelBreakdownContent
      hanziWord={hanziWord}
      skillSrsStates={skillSrsStates}
      hasPinyin
    />,
  );

  expect(rendered.getByText(`Meaning`)).toBeTruthy();
  expect(rendered.getByText(`Pronunciation`)).toBeTruthy();
  expect(rendered.getAllByText(`Novice`)).toHaveLength(1);
  expect(rendered.getAllByText(`Apprentice`)).toHaveLength(1);
  expect(rendered.getAllByText(`Expert`)).toHaveLength(1);
  expect(rendered.getAllByText(`Master`)).toHaveLength(1);

  expect(rendered.queryByText(`· Recognize`)).toBeNull();
  expect(rendered.queryByText(`· Type`)).toBeNull();
  expect(rendered.queryByText(`· Type next`)).toBeNull();
  expect(rendered.queryByText(`Not Started`)).toBeNull();
  expect(rendered.queryByText(`Writing`)).toBeNull();
  expect(rendered.queryByText(`Tracked separately`)).toBeNull();
  expect(rendered.queryByRole(`button`)).toBeNull();

  rendered.unmount();
});

test(`renders Writing as a core skill and expands Initial, Final, and Tone when tapping Pronunciation on single-character words`, () => {
  const hanziWord = `一:one`;
  const rendered = render(
    <LibraryHanziSkillLevelBreakdownContent
      hanziWord={hanziWord}
      skillSrsStates={new Map()}
      hasPinyin
    />,
  );

  expect(rendered.getByText(`Meaning`)).toBeTruthy();
  expect(rendered.getByText(`Pronunciation`)).toBeTruthy();
  expect(rendered.getByText(`Writing`)).toBeTruthy();
  expect(rendered.queryByText(`Tracked separately`)).toBeNull();
  expect(rendered.queryByText(`Initial`)).toBeNull();
  expect(rendered.queryByText(`Final`)).toBeNull();
  expect(rendered.queryByText(`Tone`)).toBeNull();
  expect(rendered.queryByText(`Does not affect overall level`)).toBeNull();

  const pronunciationButton = rendered.getByRole(`button`);
  expect(pronunciationButton.getAttribute(`aria-expanded`)).toBe(`false`);

  fireEvent.click(pronunciationButton);

  expect(pronunciationButton.getAttribute(`aria-expanded`)).toBe(`true`);
  expect(rendered.getByText(`Does not affect overall level`)).toBeTruthy();
  expect(rendered.getByText(`Initial`)).toBeTruthy();
  expect(rendered.getByText(`Final`)).toBeTruthy();
  expect(rendered.getByText(`Tone`)).toBeTruthy();

  fireEvent.click(pronunciationButton);

  expect(pronunciationButton.getAttribute(`aria-expanded`)).toBe(`false`);
  expect(rendered.queryByText(`Initial`)).toBeNull();
  expect(rendered.queryByText(`Final`)).toBeNull();
  expect(rendered.queryByText(`Tone`)).toBeNull();

  rendered.unmount();
});
