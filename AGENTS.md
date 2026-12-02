# Pinyinly AI Agent Instructions

> This document summarizes essential project knowledge, architecture, and conventions for AI coding
> agents working in the Pinyinly monorepo. Focus on actionable, project-specific guidance.

## Architecture & Major Components

- **Monorepo** managed with [moonrepo](https://moonrepo.dev/), using workspaces for `app`, `lib`,
  `expo-audio-sprites`, `emails`, and more.
- **App** (`projects/app/`): Expo, with TypeScript throughout. Key subdirs:
  - `src/`: Application source code
  - `src/client/wiki/`: MDX-based Library content (legacy `wiki` directory name)
  - `bin/`: Build and data scripts
  - `drizzle/`: SQL migrations for Drizzle ORM
- **Audio Sprites Metro Plugin** (`projects/expo-audio-sprites/`): Rule-based audio sprite
  generator, with Babel plugin and manifest-driven config.
- **Emails** (`projects/emails/`): React Email templates, previewable via local dev server.
- **Oxlint Rules** (`projects/oxlint-rules/`): Custom oxlint JS plugins (`@pinyinly/oxlint-rules`)
  plus the shared base config extended by every project's `oxlint.config.ts`.

## CRITICAL: Verify code changes

After making code changes, automatically verify the changes by running `moon run ':#ci'`.

## Formatting

Format files through the relevant Moon `fmt` task; do not invoke `yarn oxfmt` directly. For example,
format app files with `moon run app:fmt`.

## Large data files and ripgrep

Avoid broad `rg` searches that include the many per-character `character.json` files under
`projects/app/src/client/wiki/` or large `*.asset.json` datasets such as
`projects/app/src/data/dictionary.asset.json` and `projects/app/src/data/characters.asset.json`. The
raw public data under `projects/app/public/raw/` is excluded by `.rgignore`. When inspecting data,
target the specific file or narrow path needed rather than searching across all of these files.

## Project-Specific Patterns & Conventions

- **TypeScript Discriminated Unions:** Always use `kind` as the discriminator property (not `type`).
  Discriminator types are suffixed with `Kind`. See
  [code-conventions.md](./docs/guides/code-conventions.md).
- **No useCallback/useMemo:** Avoid these in React code; rely on React Compiler optimizations.
- **Skill Graph:** Learning skills are nodes in a directed graph, supporting dynamic, personalized
  learning paths.
- **Word Representation:** Each Hanzi word is mapped to a set of distinct meanings, each with a
  stable `meaning-key` (see [word-representation.md](./docs/domains/word-representation.md)).
- **Skill Kinds:** See [skill-kinds.md](./docs/domains/skill-kinds.md) for all supported skill types
  and Hanzi ID format.
- **Library Content:** Add/modify MDX files in `src/client/wiki/[hanzi]/meaning.mdx` (note the
  legacy `wiki` directory name). Content is auto-loaded.
- **Tests:** Mirror `src/` structure in `test/` (e.g., `src/util/date.ts` →
  `test/util/date.test.ts`). New utility functions should have tests.
- **Inngest functions:** Follow [inngest.md](./docs/domains/inngest.md) for registration,
  checkpointed steps, and scheduled garbage collection.

## Documentation Index

Read the relevant reference doc before making changes in that area. Task-specific runbooks (`auth`,
`fonts`, `sentry-handwriting-fixtures`, `ship-pr`, `updating-cedict`, `vendor-data`) live as skills
in `.agents/skills/`.

| Scope / Topic                                                                      | Document                                                                     |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| App test, typecheck, lint, eval, and DB commands (`projects/app/**`)               | [docs/domains/app.md](./docs/domains/app.md)                                 |
| Asset upload flow and local Minio setup (`projects/app/**`)                        | [docs/domains/asset-upload.md](./docs/domains/asset-upload.md)               |
| Curriculum design and multiple word meanings (`projects/app/**`)                   | [docs/domains/curriculum.md](./docs/domains/curriculum.md)                   |
| Audio sprites plugin commands (`projects/expo-audio-sprites/**`)                   | [docs/domains/expo-audio-sprites.md](./docs/domains/expo-audio-sprites.md)   |
| Inngest functions and scheduled cleanup (`projects/app/src/server/lib/inngest/**`) | [docs/domains/inngest.md](./docs/domains/inngest.md)                         |
| Skill dependency graph (`projects/app/**`)                                         | [docs/domains/learning-graph.md](./docs/domains/learning-graph.md)           |
| Supported skill types and Hanzi ID format (`projects/app/**`)                      | [docs/domains/skill-kinds.md](./docs/domains/skill-kinds.md)                 |
| Spaced repetition algorithm and trickle-down reinforcement (`projects/app/**`)     | [docs/domains/srs-algorithm.md](./docs/domains/srs-algorithm.md)             |
| Library MDX content, character SVGs, and `public/raw` payloads (`projects/app/**`) | [docs/domains/wiki.md](./docs/domains/wiki.md)                               |
| Hanzi word representation and `meaning-key` (`projects/app/**`)                    | [docs/domains/word-representation.md](./docs/domains/word-representation.md) |
| TypeScript & React coding conventions (`**/*.ts,**/*.tsx`)                         | [docs/guides/code-conventions.md](./docs/guides/code-conventions.md)         |
| Major architecture and design decisions (`projects/app/**`)                        | [docs/guides/design-decisions.md](./docs/guides/design-decisions.md)         |
| Repository setup, dev workflows, and contribution guide                            | [docs/guides/getting-started.md](./docs/guides/getting-started.md)           |
| Custom oxlint rules package commands (`projects/oxlint-rules/**`)                  | [docs/guides/oxlint-rules.md](./docs/guides/oxlint-rules.md)                 |
