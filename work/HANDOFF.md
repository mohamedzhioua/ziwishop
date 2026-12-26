# Handoff

Written again at the end of every session, not added to, and at most 60 lines long.

## Start here

[Plan 01](plans/active/01-first-product.md) is approved and is being built on the branch `01-first-product`. Slice 8, the Arabic
typefaces, is done. **Slice 1 is next, and it needs Docker Desktop:** only the owner can start it. After it come 2, 3, 4, 5, 6
and 7, in this order. Slice 1 also needs the owner's yes, because it changes a file under `.github/`.

[Plan 11](plans/active/11-structure-and-releases.md) is built on `main`. It stays in `active/`, like
[plan 10](plans/active/10-devops-base.md), until GitHub was green once. On `main`, each only with the owner's word:

1. The push. It is the first run on GitHub and the first one on Linux. What is red there is corrected.
2. Plans 10 and 11 are closed, with the number of that run as their proof.
3. Two rules on GitHub: nothing on `main` without a green check, and a tag never moves.
4. The release `v0.1.0`: [the three lines](../docs/how-to/release.md).

Nothing of plan 01 goes to `main` before these four, and then only by a pull request.

## Done in the last session

- The owner took everything that Fable recommended: [owner decision 0007](../docs/client-decisions/0007-what-was-recommended.md).
- Fable reviewed plan 01, and its corrections are in the plan.
- Prisma 8.0.1 was tried on a copy, without a database. The log of plan 01 says what was seen.
- Arabic pages have their own typefaces.

## Waiting for the owner

- Docker Desktop, the yes to the file under `.github/`, and the push.
- Before plan 03: the first country (Q1). Nobody can recommend that one.
- Before the server of plan 07: a trademark check of the name (Q6), the two addresses (Q10), the number of visitors (Q11).

## Careful

- Nothing here is pushed since commit `32aafd7`.
- Not tried: GitHub, Linux, a real tag, and whether `main` takes a commit that was checked on the branch `release`.
- The Arabic and French texts are drafts. Nobody who reads them every day has checked them.
- Once, on 2026-12-26, the build of the shop front ended with `Assertion failed ... src\win\async.c, line 76`. The build itself was
  complete; Node fell over while closing. 26 more builds did not show it again. When it comes, run the check once more.
- `scripts/guard.mjs` has its own copy of the rule on unfilled forms, and it still knows only `*`. Only the owner opens that
  file.

## Suggested, not done

- Ask before the rarer forms as well: `pnpm dedupe`, `pnpm audit --fix`, `npm ci`, a merge through `gh api`.
- The lint also refuses a bare sentence in `aria-label`, `alt` and `placeholder`.
- A note when somebody takes an entry off the list `judges` in `package.json`.
