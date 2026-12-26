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
5. [Plan 01](plans/active/01-first-product.md), the first product, once its `Approved:` line is filled.

## Done in the last session

- The names, the merges, a "Context" in each record, and five new records, 0022 to 0026. They are proposed.
- Three pages that explain how the shop is built: [the C4 model](../docs/architecture/c4-model.md),
  [the API](../docs/architecture/backend-design.md), [the data](../docs/architecture/data-model.md).
- Plans 01 to 07 follow the review. Each names its risks and the pages it changes. Questions Q11 to Q17 have a card.
- Claude Code asks before every way to change a package. The checks refuse more than before.
- A product that is added after the build opens now. Before, it answered 404.

## Waiting for the owner

- A yes to the five new records. A second reader recommends all five, and its corrections are in them.
- A yes to the checks that changed after plans 09 and 10 were approved: the line "Changed" in plan 10 names them. The same
  reader recommends that they stay.
- The push, and the `Approved:` lines of plans 01 to 07.
- Before plan 02: questions Q3, Q4 and Q12. Before plan 03: Q1, Q2, Q14 and Q15. The Arabic typeface is Q9.
  [The open questions](../docs/open-questions.md) have them all.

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
