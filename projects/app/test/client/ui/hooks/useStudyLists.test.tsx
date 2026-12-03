// @vitest-environment happy-dom

import { DbProvider } from "#client/ui/DbProvider.tsx";
import { RizzleProvider } from "#client/ui/RizzleProvider.tsx";
import { TrpcProvider } from "#client/ui/TrpcProvider.tsx";
import { useNewQueryClient } from "#client/ui/hooks/useNewQueryClient.ts";
import { useStudyLists } from "#client/ui/hooks/useStudyLists.ts";
import type { CustomStudyListId } from "#data/model.ts";
import { testWithDb } from "#test/util/rizzleHelpers.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { expect } from "vitest";

const test = testWithDb;

test(`creates, updates, cascades delete, toggles subtrees, and updates lastBookmarkListId`, async ({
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

  // Add word updates lastBookmarkListId
  act(() => {
    result.current.addWordToList(chapter1Id, `你好:hello`);
  });

  await waitFor(() => {
    expect(result.current.words).toHaveLength(1);
    expect(result.current.lastBookmarkListId).toBe(chapter1Id);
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

  // Enable all restores
  act(() => {
    result.current.enableAllStudySources();
  });

  await waitFor(() => {
    expect(result.current.enabledByListId.get(textbookId)).toBe(true);
    expect(result.current.enabledByListId.get(chapter1Id)).toBe(true);
  });

  // Cascade delete removes textbook, children, memberships, and resets lastBookmarkListId
  await act(async () => {
    await result.current.deleteList(textbookId);
  });

  await waitFor(() => {
    expect(result.current.lists).toEqual([]);
    expect(result.current.words).toEqual([]);
    expect(result.current.lastBookmarkListId).toBeNull();
  });

  unmount();
});
