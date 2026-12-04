// @vitest-environment happy-dom

import { DbProvider } from "#client/ui/DbProvider.tsx";
import { RizzleProvider } from "#client/ui/RizzleProvider.tsx";
import { TrpcProvider } from "#client/ui/TrpcProvider.tsx";
import { useNewQueryClient } from "#client/ui/hooks/useNewQueryClient.ts";
import { useStudyLists } from "#client/ui/hooks/useStudyLists.ts";
import type { CustomStudyListId } from "#data/model.ts";
import {
  studyBookmarksUserToggleSetting,
  studyIncludeOtherDueReviewsUserToggleSetting,
} from "#data/userSettings.ts";
import { testWithDb } from "#test/util/rizzleHelpers.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { expect } from "vitest";

const test = testWithDb;

test(`creates, updates, cascades delete, and toggles subtrees`, async ({
  db,
  rizzle,
}) => {
  const Wrapper = ({ children }: PropsWithChildren) => {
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

  await db.dictionaryCollection.preload();

  const { result, unmount } = renderHook(() => useStudyLists(), {
    wrapper: Wrapper,
  });

  await waitFor(() => {
    expect(result.current.isLoading).toBe(false);
  });

  let textbookId!: CustomStudyListId;
  let chapter1Id!: CustomStudyListId;
  let chapter2Id!: CustomStudyListId;

  act(() => {
    textbookId = result.current.createList({ name: `Textbook` });
  });

  await waitFor(() => {
    expect(result.current.lists).toHaveLength(1);
  });

  act(() => {
    chapter1Id = result.current.createList({
      name: `Chapter 1`,
      parentId: textbookId,
    });
    chapter2Id = result.current.createList({
      name: `Chapter 2`,
      parentId: textbookId,
    });
  });

  await waitFor(() => {
    expect(result.current.lists).toHaveLength(3);
    expect(result.current.tree).toHaveLength(1);
    expect(result.current.tree[0]?.children).toHaveLength(2);
  });

  // Prevent reparenting a list into its own descendant
  act(() => {
    result.current.updateList({
      listId: textbookId,
      name: `Textbook Updated`,
      parentId: chapter1Id,
    });
  });
  expect(
    result.current.lists.find((l) => l.listId === textbookId)?.parentId,
  ).toBeNull();

  // Valid rename
  act(() => {
    result.current.updateList({
      listId: textbookId,
      name: `Integrated Chinese`,
      parentId: null,
    });
  });

  await waitFor(() => {
    expect(
      result.current.lists.find((l) => l.listId === textbookId)?.name,
    ).toBe(`Integrated Chinese`);
  });

  // Add word to list
  act(() => {
    result.current.addWordToList(chapter1Id, `你好:hello`);
  });

  await waitFor(() => {
    expect(result.current.words).toHaveLength(1);
  });

  // Subtree toggle disables parent and all children
  act(() => {
    result.current.setSubtreeStudyEnabled(textbookId, false);
  });

  await waitFor(() => {
    expect(result.current.enabledByListId.get(textbookId)).toBe(false);
    expect(result.current.enabledByListId.get(chapter1Id)).toBe(false);
    expect(result.current.enabledByListId.get(chapter2Id)).toBe(false);
  });

  // Commit batched list settings restores enabled state
  await act(async () => {
    await result.current.commitStudyListSettings({
      bookmarksEnabled: false,
      listEnabledChanges: new Map([
        [textbookId, true],
        [chapter1Id, true],
        [chapter2Id, true],
      ]),
      includeOtherDueReviews: true,
    });
  });

  await waitFor(() => {
    expect(result.current.enabledByListId.get(textbookId)).toBe(true);
    expect(result.current.enabledByListId.get(chapter1Id)).toBe(true);
    expect(result.current.enabledByListId.get(chapter2Id)).toBe(true);
  });

  const [bookmarksVal, includeOtherVal] = await rizzle.replicache.query(
    async (tx) =>
      Promise.all([
        rizzle.query.setting.get(tx, {
          key: studyBookmarksUserToggleSetting.entity.marshalKey({}),
        }),
        rizzle.query.setting.get(tx, {
          key: studyIncludeOtherDueReviewsUserToggleSetting.entity.marshalKey(
            {},
          ),
        }),
      ]),
  );
  expect(bookmarksVal?.value).toEqual({ e: false });
  expect(includeOtherVal?.value).toEqual({ e: true });

  // Import list preserves curriculum order and deduplicates words
  let importedId!: CustomStudyListId;
  await act(async () => {
    importedId = await result.current.importList({
      name: `HSK Sample`,
      hanziWords: [`人:person`, `好:good`, `人:person`],
    });
  });

  await waitFor(() => {
    const importedWords = result.current.words
      .filter((w) => w.listId === importedId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    expect(importedWords.map((w) => w.hanziWord)).toEqual([
      `人:person`,
      `好:good`,
    ]);
  });

  // Cascade delete removes textbook, children, and memberships
  await act(async () => {
    await result.current.deleteList(textbookId);
  });

  await waitFor(() => {
    expect(result.current.lists.map((l) => l.listId)).toEqual([importedId]);
    expect(result.current.words.every((w) => w.listId === importedId)).toBe(
      true,
    );
  });

  unmount();
});
