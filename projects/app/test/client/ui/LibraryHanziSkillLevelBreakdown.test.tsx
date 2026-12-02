// @vitest-environment happy-dom

import { DbProvider } from "#client/ui/DbProvider.tsx";
import { RizzleProvider } from "#client/ui/RizzleProvider.tsx";
import { TrpcProvider } from "#client/ui/TrpcProvider.tsx";
import { LibraryHanziSkillLevelBreakdownBox } from "#client/ui/LibraryHanziSkillLevelBreakdown.tsx";
import { useNewQueryClient } from "#client/ui/hooks/useNewQueryClient.ts";
import type { Skill, SrsStateType } from "#data/model.ts";
import { SkillKind, SrsKind } from "#data/model.ts";
import type { Rizzle } from "#data/rizzleSchema.ts";
import { hanziWordSkill } from "#data/skills.ts";
import { testWithRizzle } from "#test/util/rizzleHelpers.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { expect } from "vitest";

const test = testWithRizzle;

function providers(rizzle: Rizzle) {
  return function Wrapper({ children }: PropsWithChildren) {
    const queryClient = useNewQueryClient();
    return (
      <TrpcProvider
        queryClient={queryClient}
        getServerSessionId={async () => null}
      >
        <QueryClientProvider client={queryClient}>
          <RizzleProvider.Context.Provider value={rizzle}>
            <DbProvider>{children}</DbProvider>
          </RizzleProvider.Context.Provider>
        </QueryClientProvider>
      </TrpcProvider>
    );
  };
}

function fsrsState(stability: number): SrsStateType {
  return {
    kind: SrsKind.FsrsFourPointFive,
    prevReviewAt: new Date(0),
    nextReviewAt: new Date(0),
    stability,
    difficulty: 0,
  };
}

test(`renders Proficiency box with X-axis threshold labels and core skills only for multi-character words`, async ({
  rizzle,
}) => {
  const hanziWord = `考试:exam`;
  const skillSrsStates = new Map<Skill, SrsStateType>([
    [hanziWordSkill(SkillKind.HanziWordToGloss, hanziWord), fsrsState(7)],
    [
      hanziWordSkill(SkillKind.HanziWordToPinyinTyped, hanziWord),
      fsrsState(90),
    ],
  ]);

  const rendered = render(
    <LibraryHanziSkillLevelBreakdownBox
      hanziWord={hanziWord}
      skillSrsStates={skillSrsStates}
    />,
    { wrapper: providers(rizzle) },
  );

  await waitFor(() => {
    expect(rendered.getByText(`Proficiency`)).toBeTruthy();
    expect(rendered.getByText(`Meaning`)).toBeTruthy();
    expect(rendered.getByText(`Pronunciation`)).toBeTruthy();
  });

  expect(rendered.getByText(`Overall`)).toBeTruthy();
  expect(rendered.getByText(`Next: Apprentice`)).toBeTruthy();
  expect(rendered.getAllByText(`Novice`).length).toBeGreaterThanOrEqual(2);
  expect(rendered.getByText(`Apprentice`)).toBeTruthy();
  expect(rendered.getByText(`Expert`)).toBeTruthy();
  expect(rendered.getAllByText(`Master`).length).toBeGreaterThanOrEqual(2);
  expect(rendered.getByText(`· Recognize`)).toBeTruthy();

  expect(rendered.queryByText(`Pronunciation initial`)).toBeNull();
  expect(rendered.queryByText(`Pronunciation final`)).toBeNull();
  expect(rendered.queryByText(`Pronunciation tone`)).toBeNull();
  expect(rendered.queryByText(`Recognize meaning`)).toBeNull();
  expect(rendered.queryByText(`Type meaning`)).toBeNull();
  expect(rendered.queryByText(`Writing`)).toBeNull();
  expect(rendered.queryByText(`Tracked separately`)).toBeNull();

  rendered.unmount();
});

test(`renders Writing as a core skill and Tracked separately section for single-character words`, async ({
  rizzle,
}) => {
  const hanziWord = `一:one`;
  const rendered = render(
    <LibraryHanziSkillLevelBreakdownBox
      hanziWord={hanziWord}
      skillSrsStates={new Map()}
    />,
    { wrapper: providers(rizzle) },
  );

  await waitFor(() => {
    expect(rendered.getByText(`Writing`)).toBeTruthy();
    expect(rendered.getByText(`Tracked separately`)).toBeTruthy();
    expect(rendered.getByText(`Pronunciation initial`)).toBeTruthy();
    expect(rendered.getByText(`Pronunciation final`)).toBeTruthy();
    expect(rendered.getByText(`Pronunciation tone`)).toBeTruthy();
  });

  rendered.unmount();
});
