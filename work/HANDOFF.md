# Handoff

Written again at the end of every session, not added to, and at most 60 lines long.

## Start here

The foundation is finished: plans 00 and 08 to 11 are done, and GitHub is green. The owner gave the word on 2026-12-26. Next:

1. Two rules on GitHub: nothing on `main` without a green check, and a tag never moves.
2. The release `v0.1.0`: [the three lines](../docs/how-to/release.md).
3. [Plan 01](plans/active/01-first-product.md), the first product, on the branch `01-first-product`. It comes to `main` by a
   pull request with a green check.

## Done in the last session

- The first push since the foundation. GitHub's first run was red on Linux in one check; it is corrected, with a test.
- Plan 01 is reviewed, corrected and approved.

## Waiting for the owner

- Before plan 03: the first country (Q1). Nobody can recommend that one.
- Before the server of plan 07: a trademark check of the name (Q6), the two addresses (Q10), the number of visitors (Q11).

## Careful

- Not tried: a real tag, and whether `main` takes a commit that was checked on the branch `release`.
- The Arabic and French texts are drafts. Nobody who reads them every day has checked them.
- `scripts/guard.mjs` has its own copy of the rule on unfilled forms, and it still knows only `*`. Only the owner opens that
  file.
- Plan 01 changes `apps/api/vitest.config.ts`. A plain list `test: { include: [...] }` must stay there, or the checks say that
  the tests of its needs do not run.

## Suggested, not done

- Ask before the rarer forms as well: `pnpm dedupe`, `pnpm audit --fix`, `npm ci`, a merge through `gh api`.
- The lint also refuses a bare sentence in `aria-label`, `alt` and `placeholder`.
- A note when somebody takes an entry off the list `judges` in `package.json`.
