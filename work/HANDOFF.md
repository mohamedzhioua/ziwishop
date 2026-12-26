# Handoff

Written again at the end of every session, not added to, and at most 60 lines long.

## Start here

[Plan 11](plans/active/11-structure-and-releases.md) is built: one structure, the missing pages, new checks and a way to
release. It stays in `active/`, like [plan 10](plans/active/10-devops-base.md), until GitHub was green once.

Next, in this order, each only with the owner's word:

1. The push of `main`. It is the first run on GitHub and the first one on Linux. What is red there is corrected.
2. Plans 10 and 11 are closed, with the number of that run as their proof.
3. Two rules on GitHub: nothing on `main` without a green check, and a tag never moves.
4. The release `v0.1.0`: [the three lines](../docs/how-to/release.md).
5. [Plan 01](plans/active/01-first-product.md), the first product, once Fable has reviewed it.

## Done in the last session

- The names, the merges, a "Context" in each record, and five new records, 0022 to 0026. The owner accepted them.
- Three pages that explain how the shop is built: [the C4 model](../docs/architecture/c4-model.md),
  [the API](../docs/architecture/backend-design.md), [the data](../docs/architecture/data-model.md).
- Plans 01 to 07 follow the review. Each names its risks and the pages it changes. The answers of 2026-12-26 are in them.
- Claude Code asks before every way to change a package. The checks refuse more than before.
- A product that is added after the build opens now. Before, it answered 404.

## Waiting for the owner

- The push.
- Before plan 03: the first country (Q1). Nobody can recommend that one.
- Before the server of plan 07: a trademark check of the name (Q6), the two addresses (Q10), the number of visitors (Q11).
- Everything else was answered on 2026-12-26 with "do everyhting recomended by fable":
  [owner decision 0007](../docs/client-decisions/0007-what-was-recommended.md). It lets plans 01 to 07 be built one by one,
  each after Fable has reviewed it. Then that plan's `Approved:` line is filled.

## Careful

- Nothing here is pushed since commit `32aafd7`.
- Not tried: GitHub, Linux, a real tag, and whether `main` takes a commit that was checked on the branch `release`.
- The Arabic and French texts are drafts. Nobody who reads them every day has checked them.
- `scripts/guard.mjs` has its own copy of the rule on unfilled forms, and it still knows only `*`. Only the owner opens that
  file.
- Plan 01 changes `apps/api/vitest.config.ts`. A plain list `test: { include: [...] }` must stay there, or the checks say that
  the tests of its needs do not run.

## Suggested, not done

- Ask before the rarer forms as well: `pnpm dedupe`, `pnpm audit --fix`, `npm ci`, a merge through `gh api`.
- The lint also refuses a bare sentence in `aria-label`, `alt` and `placeholder`.
- A note when somebody takes an entry off the list `judges` in `package.json`.
