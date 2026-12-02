The following commands should be used to test the code:

- Typechecking using TypeScript: `moon run app:typecheck`

- Generate PG DB migration: `moon run app:dbGenerate`

- Tests use vitest, so any vitest arguments can be passed after `--`:
  - Run all tests: `moon run app:test`
  - Run file tests: `moon run app:test -- <filename>`
  - Update snapshots: `moon run app:test -- -u`

- Evals use vitest-evals. Prefer focused eval runs first to avoid slow full-suite runs:
  - Run all evals (slow): `moon run app:evals`
  - Run focused evals by test title: `moon run app:evals -- -t '<title substring>'`
  - Example focused run: `moon run app:evals -- -t 'buildGuidedImaginationPrompt'`
  - Example focused run: `moon run app:evals -- -t 'evaluateGuidedImagination'`
  - Agent guidance: when iterating on a local change, run only the relevant eval target(s) first;
    run broad evals only when explicitly requested or for final verification.

- Lint uses oxlint:
  - Run all lint (and fix): `moon run app:lint`
  - Run file lint: `moon run app:oxlint -- <filename>`

- Formatting uses oxfmt: `moon run app:fmt`

These can be run from any directory, there's no need to `cd` to a particular directory.

# Environment variable types

Declare app environment variables in `NodeJS.ProcessEnv` in `projects/app/src/types/node.d.ts`,
alongside the existing variables. Include a comment for each new variable explaining its purpose and
defaults or expected values. Do not duplicate these declarations in inline environment-object types
to work around `noPropertyAccessFromIndexSignature`; use `NodeJS.ProcessEnv` for injected
environment parameters. Keep runtime validation and directly related environment documentation in
sync.

# UI Demos

A storybook-inspired "demo" system is used for developing and testing UI components in isolation.
Demos are located in `.demo.tsx` files next to the component they are demonstrating and are
accessible at `/dev/demo/<component>` (for example, `/dev/demo/Lozenge`). Register each demo in
`projects/app/src/app/dev/demo/index.tsx` so it appears in the demo list and route.

# Server Procedures

Keep tRPC procedures focused on transport concerns: Zod input/output validation, authentication,
calling server functions, and mapping results or errors. Put application and persistence logic in
functions under `src/server/lib/`, and call those functions from the router.

# Browser Tests

Browser tests are exceptional, not the default for app features or pages. Add or propose one only
for a reusable UI component used in many parts of the app, when the test is stable and catches an
easy-to-miss rendered UI issue (for example, a `:focus-visible` outline regression). Prefer tests
that assert visual or interaction behavior without depending on text or content.

# PostgreSQL DB Migrations

Don't manually create drizzle SQL migration files, instead use the `app:dbGenerate` command which
will automatically generate a migration file based on the current state of the drizzle schema.

# Tests directory structure

Test files are located in the `tests/` directory. The directory structure mirrors the `src/`
directory. For example a source file at `src/util/date.ts` would have its tests at
`tests/util/date.test.ts`.

# Library content structure

The Library content is stored in MDX files within the `src/client/wiki/` directory (retaining the
legacy `wiki` directory name on disk). There is a directory for each HanziWord, inside of which is a
`meaning.mdx` file and `character.json` for single-character hanzi.
