// @vitest-environment happy-dom

import { PartOfSpeech, SrsKind } from "#data/model.ts";
import type {
  HanziCharacter,
  HanziWord,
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
import { DropdownMenu } from "#client/ui/DropdownMenu.tsx";
import { SkillQueueContext } from "#client/ui/contexts.ts";

const { useLiveQueryMock, useWordStudyListsMock } = vi.hoisted(() => ({
  useLiveQueryMock: vi.fn(),
  useWordStudyListsMock: vi.fn(),
}));

vi.mock(import(`@tanstack/react-db`), async (importOriginal) => ({
  ...(await importOriginal()),
  useLiveQuery: useLiveQueryMock,
}));

vi.mock(`react-native-screens`, () => ({
  FullWindowOverlay: ({ children }: PropsWithChildren) => <>{children}</>,
}));

vi.mock(import(`#client/ui/hooks/useWordStudyLists.ts`), () => ({
  useWordStudyLists: useWordStudyListsMock,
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
  useWordStudyListsMock.mockReturnValue({
    isInGlobalBookmarks: false,
    memberListIds: new Set(),
    listCount: 0,
    isBookmarked: false,
    hasCustomLists: false,
    flatTree: [],
    quickAddTarget: { kind: `bookmarks` },
    isLoading: false,
    quickAdd: vi.fn(),
    toggleGlobalBookmark: vi.fn(),
    toggleCustomList: vi.fn(),
    addToNewList: vi.fn(),
    removeFromAllLists: vi.fn(),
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

function TestChooser({
  skillSrsStates = new Map(),
}: {
  skillSrsStates?: ReadonlyMap<Skill, SrsStateType>;
}) {
  const [hanziWord, setHanziWord] = useState<HanziWord | null>(null);

  return (
    <>
      <LibraryHanziCharacterChooseAMeaning
        hanzi={hanzi}
        hanziWord={hanziWord}
        onHanziWordChanged={setHanziWord}
        skillSrsStates={skillSrsStates}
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
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <button type="button">More options</button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <span>Empty menu</span>
      </DropdownMenu.Content>
    </DropdownMenu>,
  );

  expect(
    screen.queryByRole(`button`, { name: `More options` }),
  ).not.toBeInTheDocument();
});

test(`keeps a dropdown menu with a custom item wrapper`, () => {
  function CustomItem() {
    return <DropdownMenu.Item>Bookmark</DropdownMenu.Item>;
  }

  render(
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <button type="button">More options</button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <CustomItem />
      </DropdownMenu.Content>
    </DropdownMenu>,
  );

  expect(
    screen.getByRole(`button`, { name: `More options` }),
  ).toBeInTheDocument();
});

test(`keeps a dropdown menu with a custom content wrapper`, () => {
  function CustomMenuContent() {
    return (
      <DropdownMenu.Content>
        <DropdownMenu.Item>Option</DropdownMenu.Item>
      </DropdownMenu.Content>
    );
  }

  render(
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <button type="button">Menu options</button>
      </DropdownMenu.Trigger>
      <CustomMenuContent />
    </DropdownMenu>,
  );

  expect(
    screen.getByRole(`button`, { name: `Menu options` }),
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
    id: meaning.hanziWord,
    hanzi: meaning.hanzi,
    hanziWord: meaning.hanziWord,
    gloss: meaning.gloss,
    pinyin: meaning.pinyin,
  }));
  useLiveQueryMock.mockReturnValue({ data: builtInMeanings });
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
  useLiveQueryMock.mockReturnValue({
    data: [
      {
        id: `几:howMany`,
        hanzi,
        hanziWord: meanings[0]!.hanziWord,
        gloss: meanings[0]!.gloss,
        pinyin: meanings[0]!.pinyin,
      },
    ],
  });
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
  useLiveQueryMock.mockReturnValue({
    data: meanings.map((meaning) => ({
      id: meaning.hanziWord,
      hanzi,
      hanziWord: meaning.hanziWord,
      gloss: meaning.gloss,
      pinyin: meaning.pinyin,
    })),
  });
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
    screen.queryByRole(`button`, {
      name: `Not Started. Bookmark and proficiency details`,
    }),
  ).not.toBeInTheDocument();

  fireEvent.click(screen.getByText(`how many, a few`));

  expect(onHanziWordSelected).toHaveBeenCalledExactlyOnceWith(
    meanings[0]!.hanziWord,
  );
});

test(`shows a meaning-local lozenge for every started character choice`, ({
  rizzle,
}) => {
  useLiveQueryMock.mockReturnValue({ data: meanings });
  const skillSrsStates = new Map<Skill, SrsStateType>(
    [`he:几:howMany`, `he:几:smallTable`].map((skill) => [
      skill as Skill,
      {
        kind: SrsKind.FsrsFourPointFive,
        prevReviewAt: new Date(),
        nextReviewAt: new Date(),
        stability: 1000,
        difficulty: 0,
      },
    ]),
  );
  render(<TestChooser skillSrsStates={skillSrsStates} />, {
    wrapper: providers(rizzle),
  });
  expect(
    screen.getAllByRole(`button`, {
      name: `Novice. Bookmark and proficiency details`,
    }),
  ).toHaveLength(2);
  for (const gloss of [`how many, a few`, `small table`]) {
    const glossRow = screen.getByRole(`radio`, { name: gloss }).parentElement;
    expect(glossRow).not.toBeNull();
    expect(
      within(glossRow!).getByRole(`button`, {
        name: `Novice. Bookmark and proficiency details`,
      }),
    ).toBeInTheDocument();
  }
});

test(`shows Queued only for queued unstarted meanings and hides Not Started`, ({
  rizzle,
}) => {
  useLiveQueryMock.mockReturnValue({ data: meanings });
  useWordStudyListsMock.mockReturnValue({
    isInGlobalBookmarks: true,
    memberListIds: new Set(),
    listCount: 1,
    isBookmarked: true,
    hasCustomLists: false,
    flatTree: [],
    quickAddTarget: { kind: `bookmarks` },
    isLoading: false,
    quickAdd: vi.fn(),
    toggleGlobalBookmark: vi.fn(),
    toggleCustomList: vi.fn(),
    addToNewList: vi.fn(),
    removeFromAllLists: vi.fn(),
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
    screen.queryAllByRole(`button`, {
      name: `Not Started. Bookmark and proficiency details`,
    }),
  ).toHaveLength(0);
});

test(`tapping the inline bookmark button in LibraryHanziMeaningsPanel bookmarks without selecting the meaning`, ({
  rizzle,
}) => {
  const quickAdd = vi.fn();
  useWordStudyListsMock.mockReturnValue({
    isInGlobalBookmarks: false,
    memberListIds: new Set(),
    listCount: 0,
    isBookmarked: false,
    hasCustomLists: false,
    flatTree: [],
    quickAddTarget: { kind: `bookmarks` },
    isLoading: false,
    quickAdd,
    toggleGlobalBookmark: vi.fn(),
    toggleCustomList: vi.fn(),
    addToNewList: vi.fn(),
    removeFromAllLists: vi.fn(),
  });
  useLiveQueryMock.mockReturnValue({
    data: meanings.map((meaning) => ({
      id: meaning.hanziWord,
      hanzi,
      hanziWord: meaning.hanziWord,
      gloss: meaning.gloss,
      pinyin: meaning.pinyin,
    })),
  });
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

  expect(quickAdd).toHaveBeenCalledOnce();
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

test(`hides progress lozenge when the word has no progress`, ({ rizzle }) => {
  useLiveQueryMock.mockReturnValue({ data: [] });

  render(
    <LibraryHanziProgressLozenge
      hanziWord={meanings[0]!.hanziWord}
      hasPinyin
      skillSrsStates={new Map<Skill, SrsStateType>()}
    />,
    { wrapper: providers(rizzle) },
  );

  expect(screen.queryByText(`Not Started`)).not.toBeInTheDocument();
  expect(screen.queryByRole(`button`)).not.toBeInTheDocument();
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

test(`renders part of speech lozenge only when meaning.pos is set`, ({
  rizzle,
}) => {
  useLiveQueryMock.mockReturnValue({
    data: [
      {
        id: `几:howMany`,
        hanzi,
        hanziWord: `几:howMany` as HanziWord,
        gloss: [`how many`],
        pinyin: [`jǐ`],
        pos: PartOfSpeech.Pronoun,
      },
      {
        id: `几:smallTable`,
        hanzi,
        hanziWord: `几:smallTable` as HanziWord,
        gloss: [`small table`],
        pinyin: [`jī`],
      },
    ],
  });

  render(
    <LibraryHanziMeaningsPanel hanzi={hanzi} skillSrsStates={new Map()} />,
    { wrapper: providers(rizzle) },
  );

  expect(screen.getByText(`pron.`)).toBeInTheDocument();
  expect(
    screen.getByRole(`button`, { name: `Part of speech: pronoun` }),
  ).toBeInTheDocument();
  expect(screen.queryByText(`n.`)).not.toBeInTheDocument();
});
