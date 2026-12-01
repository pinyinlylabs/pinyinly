---
name: ship-pr
description:
  "Use when committing changes, pushing a branch, opening a GitHub pull request, and enabling
  auto-merge."
---

# Ship a Pull Request

When invoked, execute these steps in order:

1. **Inspect working tree and verify changes.** Run `git status` and `git diff` to verify only
   intended changes are present. Do not commit secrets, `.env` files, scratch files, or build
   artifacts. If code changes have not yet been verified, run the repository's verification checks
   (such as `moon run ':#ci'`) before committing.
2. **Ensure a feature branch.** Determine the default branch by stripping the `origin/` prefix from
   `git symbolic-ref --short refs/remotes/origin/HEAD` (falling back to `main` or `master`), and
   compare it to `git branch --show-current`. If currently on the default branch or a detached
   `HEAD`, create and switch to a descriptive feature branch
   (`git checkout -b <type>/<short-slug>`).
3. **Stage and commit.** Stage only the intended changes (use `git add -A` only when `git status`
   contains exclusively intended files; otherwise stage explicit paths). Create a clear commit
   message matching recent repository history (`git log -n 10 --oneline`).
4. **Push the branch.** Push upstream with tracking (`git push -u origin HEAD`).
5. **Open PR and enable auto-merge.** Target the default branch using a configured GitHub MCP server
   if available, or the `gh` CLI:
   - Check for an existing PR on the current branch (`gh pr view`). If none exists, create one with
     `gh pr create --fill --head "$(git branch --show-current)"` (or pass explicit `--title` and
     `--body` when multiple commits need a consolidated summary).
   - Inspect repository merge settings
     (`gh repo view --json mergeCommitAllowed,squashMergeAllowed,rebaseMergeAllowed`) and whether a
     merge queue is enabled on the target branch. Enable auto-merge with `gh pr merge --auto`
     (omitting the merge-method flag when a merge queue manages the method, or passing `--squash`,
     `--merge`, or `--rebase` per allowed repo settings, defaulting to `--squash` when multiple
     methods are allowed).
6. **Verify and report.** Confirm the PR and auto-merge state
   (`gh pr view --json url,headRefName,baseRefName,autoMergeRequest,mergeStateStatus`), then report
   the PR URL, branch name, target branch, and auto-merge status (or any blocker preventing
   auto-merge).
