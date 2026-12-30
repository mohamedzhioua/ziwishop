# Handoff

Written again at the end of every session, not added to, and at most 60 lines long.

## Start here

`v0.2.0` is released: the first product, from the database to both fronts. [Plan 02](plans/active/02-products-and-stock.md),
products and stock, is approved and is built on the branch `02-products-and-stock`. Next:

1. The first slice of plan 02 that is not marked "Built" in it. The skill `build-next` says how, also several side by side.
   1 to 14, 6a, 6b, 19 to 21, 23 and 24 are there. A pull request comes when several are read and ready, and is merged when GitHub is
   green.
2. The pages in `docs/architecture/` already say what comes, marked "step 2". The slice that builds it writes "today".

## Done in the last session

- The shop: sizes with "sold out" (13), facts (19), a size guide (20), pictures (9), and lists cut by the database (7).
- The admin: the stock with its history (11), low stock (12), pictures (10), facts, size guides, and names of sizes.
- All products go out to a file for a spreadsheet, and come back in from it (23, 24). The facts for search engines (21).
- Fresh readers went through all of it, and repairs followed.
- One word from the owner, "go", builds the next slice ([ticket 004](tickets/done/004-build-next.md)). What can wait about the
  keyboard and the words stands in [ticket 003](tickets/backlog/003-keyboard-and-words.md).

## Waiting for the owner

- Before slice 25 of plan 02: a person who is not a developer and tries to add a product. One sitting.
- Before the server of plan 07: a trademark check of the name (Q6), the two addresses (Q10), the number of visitors (Q11).

## Careful

- Every size that was there before the stock came has 0 pieces: all is sold out until somebody types numbers in the admin.
- The database tests need PostgreSQL: `docker compose up --detach --wait`. Without it they do not run, and one line says so.
- A product is in the shop only when somebody has shown it. In a test `fillIn()` does that, `addProduct` does not.
- The version before, `v0.2.0`, runs on the new tables, but it shows a colour without an address, what is hidden, and what
  is no longer sold. So going back below this version is not safe. Plan 07 needs to know it.
- A page of the shop is kept for a minute and outlives a restart. A test asks for addresses that nobody has asked for before.
- The tests of the two fronts start the built API, and one opens the built admin and the shop in Chrome or Edge. Build first;
  `pnpm verify` does.
- The Arabic and French texts are drafts. Nobody who reads them every day has checked them.
- What the shop asks of a colour stands in two places, and a test compares them. A new condition goes into all three:
  [the catalogue](../apps/api/src/modules/catalogue/README.md) says where.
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
- A run of the tests drops the test databases that a stopped run left behind.
