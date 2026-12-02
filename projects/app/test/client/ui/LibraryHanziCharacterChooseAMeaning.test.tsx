// @vitest-environment happy-dom

import { SrsKind } from "#data/model.ts";
import type {
  HanziCharacter,
  HanziWord,
  PinyinText,
  Skill,
  SrsStateType,
} from "#data/model.ts";
import type { Rizzle } from "#data/rizzleSchema.ts";
import { DbProvider } from "#client/ui/DbProvider.tsx";
import { TrpcProvider } from "#client/ui/TrpcProvider.tsx";
import { RizzleProvider } from "#client/ui/RizzleProvider.tsx";
import { useNewQueryClient } from "#client/ui/hooks/useNewQueryClient.ts";
import { testWithRizzle } from "#test/util/rizzleHelpers.ts";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { useState } from "react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { LibraryHanziCharacterChooseAMeaning } from "#client/ui/LibraryHanziCharacterChooseAMeaning.tsx";
import { LibraryHanziMeaningsPanel } from "#client/ui/LibraryHanziMeaningsPanel.tsx";
import { LibraryHanziProgressLozenge } from "#client/ui/LibraryHanziProgressLozenge.tsx";
import { hanziCharacterToWriting } from "#data/skills.ts";
import { getHanziWordsProgress } from "#client/ui/libraryHanziProgress.ts";
import { LibraryHanziBookmarkMenu } from "#client/ui/LibraryHanziBookmarkMenu.tsx";
import { DropdownMenu2 } from "#client/ui/DropdownMenu2.tsx";
import { SkillQueueContext } from "#client/ui/contexts.ts";
import type { UseUserHanziMeaningOptions } from "#client/ui/hooks/useUserHanziMeaning.ts";

const { useLiveQueryMock, useBookmarkToggleMock } = vi.hoisted(() => ({
  useLiveQueryMock: vi.fn(),
  useBookmarkToggleMock: vi.fn(),
}));

vi.mock(import(`@tanstack/react-db`), async (importOriginal) => ({
  ...(await importOriginal()),
  useLiveQuery: useLiveQueryMock,
}));

vi.mock(`react-native-screens`, () => ({
  FullWindowOverlay: ({ children }: PropsWithChildren) => <>{children}</>,
}));

vi.mock(import(`#client/ui/hooks/useBookmarkToggle.ts`), () => ({
  useBookmarkToggle: useBookmarkToggleMock,
}));

vi.mock(import(`#client/ui/hooks/useUserHanziMeaning.ts`), () => ({
  useUserHanziMeaning: ({ hanzi, meaningKey }: UseUserHanziMeaningOptions) => ({
    value: {
      hanzi,
      meaningKey,
      gloss: `my custom meaning`,
      pinyin: `jǐ` as PinyinText,
    },
    isLoading: false,
    set: vi.fn(),
    remove: vi.fn(),
    meaningKey,
  }),
}));

vi.mock(
  import(`#client/ui/LibraryHanziBookmarkMenu.tsx`),
  async (importOriginal) => ({
    ...(await importOriginal()),
    LibraryHanziBookmarkMenu: () => (
      <button type="button" aria-label="More page options">
        More page options
      </button>
    ),
  }),
);

const test = testWithRizzle;

beforeEach(() => {
  useBookmarkToggleMock.mockReturnValue({
    isBookmarked: false,
    isLoading: false,
    toggle: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
  });
  vi.stubGlobal(
    `fetch`,
    vi.fn().mockResolvedValue(new Response(null, { status: 404 })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const hanzi = `几` as HanziCharacter;
const meanings = [
  {
    hanzi,
    hanziWord: `几:howMany` as HanziWord,
    gloss: [`how many, a few`],
    pinyin: [`jǐ`],
  },
  {
    hanzi,
    hanziWord: `几:smallTable` as HanziWord,
    gloss: [`small table`],
    pinyin: [`jī`],
  },
];

function TestChooser() {
  const [hanziWord, setHanziWord] = useState<HanziWord | null>(null);

  return (
    <>
      <LibraryHanziCharacterChooseAMeaning
        hanzi={hanzi}
        hanziWord={hanziWord}
        onHanziWordChanged={setHanziWord}
        skillSrsStates={new Map()}
      />
      <LibraryHanziBookmarkMenu hanzi={hanzi} />
    </>
  );
}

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

test(`hides a dropdown menu with no items by default`, () => {
  render(
    <DropdownMenu2>
      <DropdownMenu2.Trigger asChild>
        <button type="button">More options</button>
      </DropdownMenu2.Trigger>
      <DropdownMenu2.Content>
        <span>Empty menu</span>
      </DropdownMenu2.Content>
    </DropdownMenu2>,
  );

  expect(
    screen.queryByRole(`button`, { name: `More options` }),
  ).not.toBeInTheDocument();
});

test(`keeps a dropdown menu with a custom item wrapper`, () => {
  function CustomItem() {
    return <DropdownMenu2.Item>Bookmark</DropdownMenu2.Item>;
  }

  render(
    <DropdownMenu2>
      <DropdownMenu2.Trigger asChild>
        <button type="button">More options</button>
      </DropdownMenu2.Trigger>
      <DropdownMenu2.Content>
        <CustomItem />
      </DropdownMenu2.Content>
    </DropdownMenu2>,
  );

  expect(
    screen.getByRole(`button`, { name: `More options` }),
  ).toBeInTheDocument();
});

test(`selects individual meanings`, ({ rizzle }) => {
  useLiveQueryMock.mockReturnValue({ data: meanings });

  render(<TestChooser />, { wrapper: providers(rizzle) });

  fireEvent.click(screen.getByText(`how many, a few`));

  expect(screen.getByRole(`radio`, { name: `how many, a few` })).toBeChecked();
  expect(screen.getByRole(`radio`, { name: `small table` })).not.toBeChecked();

  fireEvent.click(screen.getByText(`small table`));

  expect(screen.getByRole(`radio`, { name: `small table` })).toBeChecked();
});

test(`shows the example sentence for its character meaning`, async ({
  rizzle,
}) => {
  useLiveQueryMock.mockReturnValue({ data: meanings });
  vi.mocked(globalThis.fetch).mockResolvedValue(
    new Response(
      JSON.stringify({
        curriculumMeaningExamples: [
          {
            id: meanings[0]!.hanziWord,
            exampleSentence: {
              hanzi: `这张桌子很小。`,
              pinyin: `zhè zhāng zhuōzi hěn xiǎo`,
              translation: `This table is small.`,
            },
          },
        ],
      }),
    ),
  );

  render(<TestChooser />, { wrapper: providers(rizzle) });

  expect(await screen.findByText(`This table is small.`)).toBeInTheDocument();
  expect(screen.getByText(`这张桌子很小。`)).toBeInTheDocument();
});

test(`shows descriptions beside their character meanings`, async ({
  rizzle,
}) => {
  const builtInMeanings = meanings.map((meaning) => ({
    sourceKind: `builtIn`,
    id: meaning.hanziWord,
    hanzi: meaning.hanzi,
    hanziWord: meaning.hanziWord,
    gloss: meaning.gloss,
    pinyin: meaning.pinyin,
    note: null,
  }));
  let queryCount = 0;
  useLiveQueryMock.mockReset();
  useLiveQueryMock.mockImplementation(() => ({
    data: queryCount++ % 2 === 0 ? builtInMeanings : [],
  }));
  vi.mocked(globalThis.fetch).mockResolvedValue(
    new Response(
      JSON.stringify({
        curriculumMeanings: [
          {
            id: meanings[0]!.hanziWord,
            gloss: `how many`,
            pinyin: `jǐ`,
            description: `Used to ask about a small number.`,
          },
          {
            id: meanings[1]!.hanziWord,
            gloss: `small table`,
            pinyin: `jī`,
            description: `A low table used indoors.`,
          },
        ],
      }),
    ),
  );

  render(
    <LibraryHanziMeaningsPanel hanzi={hanzi} skillSrsStates={new Map()} />,
    {
      wrapper: providers(rizzle),
    },
  );

  expect(
    await screen.findByText(`Used to ask about a small number.`),
  ).toBeInTheDocument();
  expect(screen.getByText(`A low table used indoors.`)).toBeInTheDocument();
});

test(`selects a sole word meaning for the page study action by default`, ({
  rizzle,
}) => {
  useLiveQueryMock
    .mockReturnValueOnce({
      data: [
        {
          sourceKind: `builtIn`,
          id: `几:howMany`,
          hanzi,
          hanziWord: meanings[0]!.hanziWord,
          gloss: meanings[0]!.gloss,
          pinyin: meanings[0]!.pinyin,
          note: null,
        },
      ],
    })
    .mockReturnValueOnce({ data: [] });
  const onHanziWordSelected = vi.fn();

  render(
    <LibraryHanziMeaningsPanel
      hanzi={hanzi}
      selectedHanziWord={null}
      onHanziWordSelected={onHanziWordSelected}
      skillSrsStates={new Map()}
    />,
    { wrapper: providers(rizzle) },
  );

  expect(onHanziWordSelected).toHaveBeenCalledExactlyOnceWith(
    meanings[0]!.hanziWord,
  );
  expect(screen.queryByRole(`radio`)).not.toBeInTheDocument();
});

test(`requires a choice when a word has multiple meanings`, ({ rizzle }) => {
  useLiveQueryMock
    .mockReturnValueOnce({
      data: meanings.map((meaning) => ({
        sourceKind: `builtIn`,
        id: meaning.hanziWord,
        hanzi,
        hanziWord: meaning.hanziWord,
        gloss: meaning.gloss,
        pinyin: meaning.pinyin,
        note: null,
      })),
    })
    .mockReturnValueOnce({ data: [] });
  const onHanziWordSelected = vi.fn();

  render(
    <LibraryHanziMeaningsPanel
      hanzi={hanzi}
      selectedHanziWord={null}
      onHanziWordSelected={onHanziWordSelected}
      skillSrsStates={new Map()}
    />,
    { wrapper: providers(rizzle) },
  );

  expect(onHanziWordSelected).not.toHaveBeenCalled();
  expect(screen.getAllByRole(`radio`)).toHaveLength(2);
  expect(
    screen.getAllByRole(`button`, {
      name: `Not Started. Bookmark and proficiency details`,
    }),
  ).toHaveLength(2);
  for (const gloss of [`how many, a few`, `small table`]) {
    const glossRow = screen.getByRole(`radio`, { name: gloss }).parentElement;
    expect(glossRow).not.toBeNull();
    expect(
      within(glossRow!).getByRole(`button`, {
        name: `Not Started. Bookmark and proficiency details`,
      }),
    ).toBeInTheDocument();
  }

  fireEvent.click(screen.getByText(`how many, a few`));

  expect(onHanziWordSelected).toHaveBeenCalledExactlyOnceWith(
    meanings[0]!.hanziWord,
  );
});

test(`shows a meaning-local lozenge for every character choice`, ({
  rizzle,
}) => {
  useLiveQueryMock.mockReturnValue({ data: meanings });
  render(<TestChooser />, { wrapper: providers(rizzle) });
  expect(
    screen.getAllByRole(`button`, {
      name: `Not Started. Bookmark and proficiency details`,
    })[0],
  ).toBeInTheDocument();
});

test(`shows Queued instead of Not Started only for meanings in the learning queue`, ({
  rizzle,
}) => {
  useLiveQueryMock.mockReturnValue({ data: meanings });
  useBookmarkToggleMock.mockReturnValue({
    isBookmarked: true,
    isLoading: false,
    toggle: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
  });
  const Wrapper = providers(rizzle);
  render(
    <SkillQueueContext.Provider
      value={{
        loading: false,
        reviewQueue: {
          items: [],
          blockedCount: 0,
          retryCount: 0,
          dueCount: 0,
          newContentCount: 0,
          newDifficultyCount: 0,
          newDueAt: null,
          newOverDueAt: null,
          overDueCount: 0,
        },
        queuedHanziWords: new Set([meanings[0]!.hanziWord]),
      }}
    >
      <TestChooser />
    </SkillQueueContext.Provider>,
    { wrapper: Wrapper },
  );
  expect(
    screen.getAllByRole(`button`, {
      name: `Queued. Bookmark and proficiency details`,
    }),
  ).toHaveLength(1);
  expect(
    screen.getAllByRole(`button`, {
      name: `Not Started. Bookmark and proficiency details`,
    }),
  ).toHaveLength(1);
});

test(`tapping the inline bookmark button in LibraryHanziMeaningsPanel bookmarks without selecting the meaning`, ({
  rizzle,
}) => {
  const add = vi.fn();
  useBookmarkToggleMock.mockReturnValue({
    isBookmarked: false,
    isLoading: false,
    toggle: vi.fn(),
    add,
    remove: vi.fn(),
  });
  useLiveQueryMock
    .mockReturnValueOnce({
      data: meanings.map((meaning) => ({
        sourceKind: `builtIn`,
        id: meaning.hanziWord,
        hanzi,
        hanziWord: meaning.hanziWord,
        gloss: meaning.gloss,
        pinyin: meaning.pinyin,
        note: null,
      })),
    })
    .mockReturnValueOnce({ data: [] });
  const onHanziWordSelected = vi.fn();

  render(
    <LibraryHanziMeaningsPanel
      hanzi={hanzi}
      selectedHanziWord={null}
      onHanziWordSelected={onHanziWordSelected}
      skillSrsStates={new Map()}
    />,
    { wrapper: providers(rizzle) },
  );

  expect(
    screen.queryByRole(`button`, { name: `More options` }),
  ).not.toBeInTheDocument();
  const bookmarkButtons = screen.getAllByRole(`button`, { name: `Bookmark` });
  expect(bookmarkButtons).toHaveLength(2);

  fireEvent.click(bookmarkButtons[0]!);

  expect(add).toHaveBeenCalledOnce();
  expect(onHanziWordSelected).not.toHaveBeenCalled();
});

test(`shows no status lozenge when there are no meanings`, ({ rizzle }) => {
  useLiveQueryMock.mockReturnValue({ data: [] });
  render(
    <LibraryHanziMeaningsPanel hanzi={hanzi} skillSrsStates={new Map()} />,
    {
      wrapper: providers(rizzle),
    },
  );
  expect(screen.getByText(`No definitions at the moment.`)).toBeInTheDocument();
  expect(screen.queryByRole(`button`)).not.toBeInTheDocument();
});

test(`shows a meaning-local lozenge beside a custom meaning`, ({ rizzle }) => {
  useLiveQueryMock.mockReturnValueOnce({ data: [] }).mockReturnValueOnce({
    data: [{ hanzi, meaningKey: `custom` }],
  });
  render(
    <LibraryHanziMeaningsPanel hanzi={hanzi} skillSrsStates={new Map()} />,
    {
      wrapper: providers(rizzle),
    },
  );
  const glossRow =
    screen.getByText(`my custom meaning`).parentElement?.parentElement;
  expect(glossRow).not.toBeNull();
  expect(
    within(glossRow!).getByRole(`button`, {
      name: `Not Started. Bookmark and proficiency details`,
    }),
  ).toBeInTheDocument();
  expect(screen.getByText(`Custom`)).toBeInTheDocument();
});

test(`shows progress lozenge when the word has no progress`, ({ rizzle }) => {
  useLiveQueryMock
    .mockReturnValueOnce({ data: [] })
    .mockReturnValueOnce({ data: [] });

  render(
    <LibraryHanziProgressLozenge
      hanziWord={meanings[0]!.hanziWord}
      hasPinyin
      skillSrsStates={new Map<Skill, SrsStateType>()}
    />,
    { wrapper: providers(rizzle) },
  );

  expect(screen.getByText(`Not Started`)).toBeInTheDocument();
});

test(`keeps each meaning's proficiency independent`, ({ rizzle }) => {
  const skillSrsStates = new Map<Skill, SrsStateType>(
    [`he:几:howMany`, `het:几:howMany`, `hp:几:howMany`, `hwr:几`].map(
      (skill) => [
        skill as Skill,
        {
          kind: SrsKind.FsrsFourPointFive,
          prevReviewAt: new Date(),
          nextReviewAt: new Date(),
          stability: 1000,
          difficulty: 0,
        },
      ],
    ),
  );
  render(
    <>
      {meanings.map((meaning) => (
        <LibraryHanziProgressLozenge
          key={meaning.hanziWord}
          hanziWord={meaning.hanziWord}
          skillSrsStates={skillSrsStates}
          hasPinyin
        />
      ))}
    </>,
    { wrapper: providers(rizzle) },
  );
  expect(
    screen.getByRole(`button`, {
      name: `Master. Bookmark and proficiency details`,
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole(`button`, {
      name: `Novice. Bookmark and proficiency details`,
    }),
  ).toBeInTheDocument();
});

test(`averages meaning progress until a meaning is selected`, () => {
  const fullyLearnedSkills = [
    `he:几:howMany`,
    `het:几:howMany`,
    `hp:几:howMany`,
    `hwr:几`,
  ] as Skill[];
  const skillSrsStates = new Map<Skill, SrsStateType>(
    fullyLearnedSkills.map((skill) => [
      skill,
      {
        kind: SrsKind.FsrsFourPointFive,
        prevReviewAt: new Date(),
        nextReviewAt: new Date(),
        stability: 1000,
        difficulty: 0,
      },
    ]),
  );

  expect(
    getHanziWordsProgress({
      hanziWords: [meanings[0]!.hanziWord, meanings[1]!.hanziWord],
      skillSrsStates,
    }),
  ).toEqual({ progress: 2 / 3, rank: 3 });
  expect(
    getHanziWordsProgress({
      hanziWords: [meanings[0]!.hanziWord],
      skillSrsStates,
    }),
  ).toEqual({ progress: 1, rank: 4 });
});

test(`shows progress within the current rank`, () => {
  const rankTwoGoalsMet = new Map<Skill, SrsStateType>([
    [
      `he:几:howMany`,
      {
        kind: SrsKind.FsrsFourPointFive,
        prevReviewAt: new Date(),
        nextReviewAt: new Date(),
        stability: 30,
        difficulty: 0,
      },
    ],
    [
      `hp:几:howMany`,
      {
        kind: SrsKind.FsrsFourPointFive,
        prevReviewAt: new Date(),
        nextReviewAt: new Date(),
        stability: 7,
        difficulty: 0,
      },
    ],
    [
      hanziCharacterToWriting(hanzi),
      {
        kind: SrsKind.FsrsFourPointFive,
        prevReviewAt: new Date(),
        nextReviewAt: new Date(),
        stability: 7,
        difficulty: 0,
      },
    ],
  ]);

  expect(
    getHanziWordsProgress({
      hanziWords: [meanings[0]!.hanziWord],
      skillSrsStates: rankTwoGoalsMet,
    }),
  ).toEqual({ progress: 0, rank: 2 });

  rankTwoGoalsMet.set(`het:几:howMany`, {
    kind: SrsKind.FsrsFourPointFive,
    prevReviewAt: new Date(),
    nextReviewAt: new Date(),
    stability: 30,
    difficulty: 0,
  });

  expect(
    getHanziWordsProgress({
      hanziWords: [meanings[0]!.hanziWord],
      skillSrsStates: rankTwoGoalsMet,
    }),
  ).toEqual({ progress: 1 / 3, rank: 2 });
});

test(`averages current-rank progress across meanings and completes the final rank`, () => {
  const skillSrsStates = new Map<Skill, SrsStateType>(
    [`het:几:howMany`, `hp:几:howMany`, `hwr:几`].map((skill) => [
      skill as Skill,
      {
        kind: SrsKind.FsrsFourPointFive,
        prevReviewAt: new Date(),
        nextReviewAt: new Date(),
        stability: 90,
        difficulty: 0,
      },
    ]),
  );
  for (const skill of [`he:几:smallTable`, `hp:几:smallTable`] as Skill[]) {
    skillSrsStates.set(skill, {
      kind: SrsKind.FsrsFourPointFive,
      prevReviewAt: new Date(),
      nextReviewAt: new Date(),
      stability: 30,
      difficulty: 0,
    });
  }

  const progress = getHanziWordsProgress({
    hanziWords: meanings.map((meaning) => meaning.hanziWord),
    skillSrsStates,
  });
  expect(progress.rank).toBe(3);
  expect(progress.progress).toBeCloseTo(5 / 6);
});
