# Handoff

Written again at the end of every session, not added to, and at most 60 lines long.

## Start here

[Plan 01](plans/active/01-first-product.md), the first product, is built on the branch `01-first-product`. Next:

1. A fresh reader goes through the whole difference to `main`. What is true of the findings is repaired.
2. The proof, the pull request, and the merge with a merge commit when the check on GitHub is green.
3. The release `v0.2.0`: [the three lines](../docs/how-to/release.md).
4. [Plan 02](plans/active/02-products-and-stock.md): read by a fresh reader against the code of today, corrected, approved, built.

## Done in the last session

- `v0.1.0` is released. On GitHub nothing comes to `main` without a green check, and a tag never moves.
- One product goes the whole way: the database, the API, its page in the shop, the list in the admin, in three languages.
- The list of pages for search engines, and the Arabic typefaces.

## Waiting for the owner

- Before plan 03: the first country (Q1). Nobody can recommend that one.
- Before the server of plan 07: a trademark check of the name (Q6), the two addresses (Q10), the number of visitors (Q11).

## Careful

- The database tests need PostgreSQL: `docker compose up --detach --wait`. Without it they do not run, and one line says so.
- A page of the shop is kept for a minute and outlives a restart. A test asks for addresses that nobody has asked for before.
- The tests of the two fronts start the built API. Build it first; `pnpm verify` does.
- The Arabic and French texts are drafts. Nobody who reads them every day has checked them.
- Each page of the shop's list reads the prices of all products: 0.9 seconds on a laptop with 2,000 products. The list for
  search engines asks for all pages, one after the other. Plan 02 builds its list pages on it, so look at it there.
- `scripts/guard.mjs` has its own copy of the rule on unfilled forms, and it still knows only `*`. Only the owner opens that
  file.

## Suggested, not done

- The database itself refuses a price below zero, a language that is not one of the three, and an empty text.
- A database that takes a question and then says nothing holds a page of the shop for some seconds and a connection of the API
  for longer. A time limit alone did not help: the same dead connection was used again (tried). For the server of plan 07.
- `/api/health/ready` also says no when the tables are missing. For the server of plan 07.
- The API ends its open questions when it is told to stop (`enableShutdownHooks`), before the server of plan 07.
- A `robots.txt` that leads to `/sitemap.xml`.
- "Try again" on Home of the admin keeps the place of the keyboard, as the list does.
- Each page of the admin has a title of its own in the browser.
- A test that `compose.yaml` and the workflow name the same image of PostgreSQL.
- Ask before the rarer forms as well: `pnpm dedupe`, `pnpm audit --fix`, `npm ci`, a merge through `gh api`.
- The lint also refuses a bare sentence in `aria-label`, `alt` and `placeholder`.
- A note when somebody takes an entry off the list `judges` in `package.json`.
