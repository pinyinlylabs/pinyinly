import { startOfDay } from "date-fns/startOfDay";
import type { CustomStudyListId, Dictionary, HanziWord } from "./model";

export const hskLevels = [`1`, `2`, `3`, `4`] as const;
export type HskLevel = (typeof hskLevels)[number];

export const hskStudyListIds = [`hsk-1`, `hsk-2`, `hsk-3`, `hsk-4`] as const;
export const studyListIds = [`study`, ...hskStudyListIds] as const;
export type StudyListId = (typeof studyListIds)[number];

export function hskListHanziWords(
  dictionary: Dictionary,
  level: HskLevel,
): HanziWord[] {
  return studyListHanziWords(dictionary, `hsk-${level}`);
}

export function parseStudyListId(
  value: string | undefined,
): StudyListId | null {
  return studyListIds.find((listId) => listId === value) ?? null;
}

export function studyListTitle(listId: StudyListId): string {
  return listId === `study` ? `Bookmarks` : `HSK ${listId.slice(4)}`;
}

export const studyListWordSortOrders = [
  `added-asc`,
  `added-desc`,
  `proficiency-desc`,
  `proficiency-asc`,
] as const;
export type StudyListWordSortOrder = (typeof studyListWordSortOrders)[number];

export type StudyListSortScope = `custom` | `bookmarks`;

export function parseStudyListWordSortOrder(
  value: string | null | undefined,
): StudyListWordSortOrder | null {
  return studyListWordSortOrders.find((order) => order === value) ?? null;
}

export function defaultStudyListWordSortOrder(
  scope: StudyListSortScope,
): StudyListWordSortOrder {
  return scope === `custom` ? `added-asc` : `added-desc`;
}

export function groupBookmarkedWordsByAddedDate(
  words: readonly { hanziWord: HanziWord; createdAt: Date }[],
  limit?: number,
  direction: `desc` | `asc` = `desc`,
): { date: Date; hanziWords: HanziWord[] }[] {
  const newestByWord = new Map<HanziWord, Date>();
  for (const { hanziWord, createdAt } of words) {
    const existing = newestByWord.get(hanziWord);
    if (existing == null || createdAt.getTime() > existing.getTime()) {
      newestByWord.set(hanziWord, createdAt);
    }
  }

  const visibleWords = [...newestByWord.entries()]
    .map(([hanziWord, createdAt]) => ({ hanziWord, createdAt }))
    .sort((first, second) => {
      const timeDiff =
        direction === `asc`
          ? first.createdAt.getTime() - second.createdAt.getTime()
          : second.createdAt.getTime() - first.createdAt.getTime();
      return timeDiff || first.hanziWord.localeCompare(second.hanziWord);
    })
    .slice(0, limit);

  const groups = new Map<number, { date: Date; hanziWords: HanziWord[] }>();
  for (const { hanziWord, createdAt } of visibleWords) {
    const date = startOfDay(createdAt);
    const key = date.getTime();
    const group = groups.get(key);
    if (group == null) {
      groups.set(key, { date, hanziWords: [hanziWord] });
    } else {
      group.hanziWords.push(hanziWord);
    }
  }
  return [...groups.values()];
}

export function studyListHanziWords(
  dictionary: Dictionary,
  listId: StudyListId,
  studyWords: readonly HanziWord[] = [],
): HanziWord[] {
  switch (listId) {
    case `study`: {
      return [...new Set(studyWords)];
    }
    case `hsk-1`: {
      return [...dictionary.hsk1HanziWords];
    }
    case `hsk-2`: {
      return [...dictionary.hsk2HanziWords];
    }
    case `hsk-3`: {
      return [...dictionary.hsk3HanziWords];
    }
    case `hsk-4`: {
      return [...dictionary.hsk4HanziWords];
    }
  }
}

export interface CustomStudyList {
  listId: CustomStudyListId;
  name: string;
  parentId: CustomStudyListId | null;
  createdAt: Date;
}

export interface CustomStudyListWord {
  listId: CustomStudyListId;
  hanziWord: HanziWord;
  createdAt: Date;
}

export interface StudyListTreeNode {
  list: CustomStudyList;
  depth: number;
  path: string;
  ancestors: CustomStudyList[];
  children: StudyListTreeNode[];
  directWordCount: number;
  recursiveWordCount: number;
}

export type SubtreeToggleState = `all` | `some` | `none`;

export function compareStudyLists(
  a: Pick<CustomStudyList, `listId` | `name` | `createdAt`>,
  b: Pick<CustomStudyList, `listId` | `name` | `createdAt`>,
): number {
  return (
    a.name.localeCompare(b.name, undefined, {
      numeric: true,
      sensitivity: `base`,
    }) ||
    a.createdAt.getTime() - b.createdAt.getTime() ||
    a.listId.localeCompare(b.listId)
  );
}

export function buildStudyListTree(
  lists: readonly CustomStudyList[],
  memberships: readonly Pick<CustomStudyListWord, `listId` | `hanziWord`>[],
): StudyListTreeNode[] {
  const byId = new Map<CustomStudyListId, CustomStudyList>();
  for (const list of lists) {
    byId.set(list.listId, list);
  }

  const directWordsByListId = new Map<CustomStudyListId, Set<HanziWord>>();
  for (const membership of memberships) {
    if (!byId.has(membership.listId)) {
      continue;
    }
    let words = directWordsByListId.get(membership.listId);
    if (words == null) {
      words = new Set();
      directWordsByListId.set(membership.listId, words);
    }
    words.add(membership.hanziWord);
  }

  const childrenByParentId = new Map<
    CustomStudyListId | null,
    CustomStudyList[]
  >();
  for (const list of byId.values()) {
    const validParentId =
      list.parentId != null &&
      list.parentId !== list.listId &&
      byId.has(list.parentId)
        ? list.parentId
        : null;
    const siblings = childrenByParentId.get(validParentId);
    if (siblings == null) {
      childrenByParentId.set(validParentId, [list]);
    } else {
      siblings.push(list);
    }
  }

  for (const siblings of childrenByParentId.values()) {
    siblings.sort(compareStudyLists);
  }

  const visited = new Set<CustomStudyListId>();

  const buildSubtree = (
    list: CustomStudyList,
    ancestors: CustomStudyList[],
  ): { node: StudyListTreeNode; recursiveWords: Set<HanziWord> } => {
    visited.add(list.listId);
    const nextAncestors = [...ancestors, list];
    const directWords = directWordsByListId.get(list.listId) ?? new Set();
    const recursiveWords = new Set(directWords);
    const childNodes: StudyListTreeNode[] = [];

    for (const child of childrenByParentId.get(list.listId) ?? []) {
      if (visited.has(child.listId)) {
        continue;
      }
      const builtChild = buildSubtree(child, nextAncestors);
      childNodes.push(builtChild.node);
      for (const word of builtChild.recursiveWords) {
        recursiveWords.add(word);
      }
    }

    const path = nextAncestors.map((item) => item.name).join(` / `);

    return {
      node: {
        list,
        depth: ancestors.length,
        path,
        ancestors,
        children: childNodes,
        directWordCount: directWords.size,
        recursiveWordCount: recursiveWords.size,
      },
      recursiveWords,
    };
  };

  const roots: StudyListTreeNode[] = [];
  for (const rootList of childrenByParentId.get(null) ?? []) {
    if (!visited.has(rootList.listId)) {
      roots.push(buildSubtree(rootList, []).node);
    }
  }

  // Break any sync-induced cycles by promoting the first remaining unvisited
  // list (in deterministic order) to root.
  const remaining = [...byId.values()].sort(compareStudyLists);
  for (const list of remaining) {
    if (!visited.has(list.listId)) {
      roots.push(buildSubtree(list, []).node);
    }
  }

  roots.sort((a, b) => compareStudyLists(a.list, b.list));
  return roots;
}

export function flattenStudyListTree(
  roots: readonly StudyListTreeNode[],
): StudyListTreeNode[] {
  const result: StudyListTreeNode[] = [];
  const visit = (node: StudyListTreeNode) => {
    result.push(node);
    for (const child of node.children) {
      visit(child);
    }
  };
  for (const root of roots) {
    visit(root);
  }
  return result;
}

export function findStudyListNode(
  roots: readonly StudyListTreeNode[],
  listId: CustomStudyListId,
): StudyListTreeNode | null {
  for (const node of roots) {
    if (node.list.listId === listId) {
      return node;
    }
    const found = findStudyListNode(node.children, listId);
    if (found != null) {
      return found;
    }
  }
  return null;
}

export function getSubtreeListIds(
  listId: CustomStudyListId,
  lists: readonly Pick<CustomStudyList, `listId` | `parentId`>[],
): CustomStudyListId[] {
  const childrenByParentId = new Map<CustomStudyListId, CustomStudyListId[]>();
  for (const list of lists) {
    if (list.parentId == null || list.parentId === list.listId) {
      continue;
    }
    const siblings = childrenByParentId.get(list.parentId);
    if (siblings == null) {
      childrenByParentId.set(list.parentId, [list.listId]);
    } else {
      siblings.push(list.listId);
    }
  }

  const visited = new Set<CustomStudyListId>();
  const result: CustomStudyListId[] = [];
  const queue: CustomStudyListId[] = [listId];

  while (queue.length > 0) {
    const currentId = queue.shift();
    if (currentId == null || visited.has(currentId)) {
      continue;
    }
    visited.add(currentId);
    result.push(currentId);
    for (const childId of childrenByParentId.get(currentId) ?? []) {
      if (!visited.has(childId)) {
        queue.push(childId);
      }
    }
  }

  return result;
}

export function getRecursiveListWords(
  listId: CustomStudyListId,
  lists: readonly Pick<CustomStudyList, `listId` | `parentId`>[],
  memberships: readonly CustomStudyListWord[],
): { hanziWord: HanziWord; createdAt: Date }[] {
  const subtreeIds = new Set(getSubtreeListIds(listId, lists));
  const newestByWord = new Map<HanziWord, Date>();

  for (const membership of memberships) {
    if (!subtreeIds.has(membership.listId)) {
      continue;
    }
    const existing = newestByWord.get(membership.hanziWord);
    if (existing == null || membership.createdAt > existing) {
      newestByWord.set(membership.hanziWord, membership.createdAt);
    }
  }

  return [...newestByWord.entries()].map(([hanziWord, createdAt]) => ({
    hanziWord,
    createdAt,
  }));
}

export function getSubtreeToggleState(
  listId: CustomStudyListId,
  lists: readonly Pick<CustomStudyList, `listId` | `parentId`>[],
  enabledByListId: ReadonlyMap<CustomStudyListId, boolean>,
): {
  state: SubtreeToggleState;
  enabledCount: number;
  totalCount: number;
} {
  const subtreeIds = getSubtreeListIds(listId, lists);
  let enabledCount = 0;

  for (const id of subtreeIds) {
    if (enabledByListId.get(id) ?? true) {
      enabledCount += 1;
    }
  }

  const totalCount = subtreeIds.length;
  const state: SubtreeToggleState =
    enabledCount === 0 ? `none` : enabledCount === totalCount ? `all` : `some`;

  return { state, enabledCount, totalCount };
}

export function getNextSubtreeToggleEnabled(
  state: SubtreeToggleState,
): boolean {
  return state !== `all`;
}

export function hasNestedStudyLists(
  lists: readonly Pick<CustomStudyList, `listId` | `parentId`>[],
): boolean {
  const byId = new Set(lists.map((list) => list.listId));
  return lists.some(
    (list) =>
      list.parentId != null &&
      list.parentId !== list.listId &&
      byId.has(list.parentId),
  );
}

export function getUniqueImportedListName(
  baseName: string,
  existingLists: readonly Pick<CustomStudyList, `name`>[],
): string {
  const trimmedBase = baseName.trim();
  const usedNames = new Set(
    existingLists.map((list) => list.name.trim().toLowerCase()),
  );
  if (!usedNames.has(trimmedBase.toLowerCase())) {
    return trimmedBase;
  }
  let suffix = 2;
  while (usedNames.has(`${trimmedBase} (${suffix})`.toLowerCase())) {
    suffix += 1;
  }
  return `${trimmedBase} (${suffix})`;
}

export function summarizeActiveStudyLists({
  bookmarksEnabled,
  tree,
  lists,
  enabledByListId,
}: {
  bookmarksEnabled: boolean;
  tree: readonly StudyListTreeNode[];
  lists: readonly CustomStudyList[];
  enabledByListId: ReadonlyMap<CustomStudyListId, boolean>;
}): string {
  const enabledCustomCount = lists.filter(
    (list) => enabledByListId.get(list.listId) ?? true,
  ).length;

  const allCustomEnabled = enabledCustomCount === lists.length;

  if (bookmarksEnabled && allCustomEnabled) {
    return `All`;
  }

  if (!bookmarksEnabled && enabledCustomCount === 0) {
    return `None`;
  }

  if (bookmarksEnabled && enabledCustomCount === 0) {
    return `Bookmarks`;
  }

  if (!bookmarksEnabled) {
    const units: { label: string; exact: boolean }[] = [];
    const visit = (node: StudyListTreeNode) => {
      const { state } = getSubtreeToggleState(
        node.list.listId,
        lists,
        enabledByListId,
      );
      if (state === `none`) {
        return;
      }
      if (state === `all`) {
        units.push({ label: node.list.name, exact: true });
        return;
      }
      if (enabledByListId.get(node.list.listId) ?? true) {
        units.push({ label: node.list.name, exact: false });
      }
      for (const child of node.children) {
        visit(child);
      }
    };
    for (const root of tree) {
      visit(root);
    }

    if (units.length === 1 && units[0]?.exact) {
      return units[0].label;
    }
  }

  const totalEnabled = (bookmarksEnabled ? 1 : 0) + enabledCustomCount;
  return totalEnabled === 1 ? `1 list` : `${totalEnabled} lists`;
}

export function formatStudyListSummary(
  sublistCount: number,
  wordCount: number,
): string {
  const wordsLabel = wordCount === 1 ? `1 word` : `${wordCount} words`;
  if (sublistCount === 0) {
    return wordsLabel;
  }
  const sublistsLabel =
    sublistCount === 1 ? `1 sublist` : `${sublistCount} sublists`;
  return `${sublistsLabel} · ${wordsLabel}`;
}

export function formatWordsSectionHeading(
  sublistCount: number,
  directWordCount: number,
  recursiveWordCount: number,
): string {
  if (sublistCount > 0 && directWordCount !== recursiveWordCount) {
    return `Words (${directWordCount})`;
  }
  return `Words`;
}
