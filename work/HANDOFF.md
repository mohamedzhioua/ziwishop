# Handoff

Written again at the end of every session, not added to, and at most 60 lines long.

## Start here

`v0.3.0` is released: [products and stock](plans/done/02-products-and-stock.md). Next is
[plan 03](plans/active/03-buying.md), buying, on the branch `03-buying`. Home delivery comes first.

1. Slices 1 to 9, 11 and 13 to 16 are built: a buyer in Tunisia orders and pays in cash, gets an e-mail, and staff see the
   order and act on it. Of 10 and 12 the API's part is there.
2. Next: the pages of 10 (delivery and "few left" on a product) and 12 (following an order), then notes, customers and Home
   of the admin (17 to 19), and the whole way in a real browser (20). Then `v0.4.0`.
3. After it, before plan 04, comes a plan that is not written yet: many shops in one program, all under one address at
   first (the owner, 2026-12-31).

## Done in the last session

- The checkout, the e-mail of an order, the orders for staff, the size on a card, and the list of work.
- Fresh readers went through each slice. What they saw coming stands in [ticket 012](tickets/backlog/012-before-buyers-come.md).
- One word from the owner, "go", builds the next slice ([ticket 004](tickets/done/004-build-next.md)). What can wait about the
  keyboard and the words stands in [ticket 003](tickets/backlog/003-keyboard-and-words.md).

## Waiting for the owner

- The facts of the business for the e-mail (`apps/api/src/business.ts`), and tax rates that an accountant confirms.
- Which of [the twenty places](tickets/backlog/007-first-hour-in-the-admin.md) in the admin are
  made easier.
- The picture for a shared link of the repository: only the owner can upload it (Settings, Social preview).
- `docs/` links to pages that only the owner can open. Do these links stay?
- Before the server of plan 07: a trademark check of the name (Q6), the two addresses (Q10), the number of visitors (Q11),
  and which brake on cash orders that nobody means ([ticket 012](tickets/backlog/012-before-buyers-come.md)).

## Careful

- `pnpm --filter @ziwishop/api database:migrate` runs before the API starts: it also makes the tables of the list of work.
- Every size that was there before the stock came has 0 pieces: all is sold out until somebody types numbers in the admin.
- The database tests need PostgreSQL: `docker compose up --detach --wait`. Without it they do not run, and one line says so.
- A product is in the shop only when somebody has shown it. In a test `fillIn()` does that, `addProduct` does not.
- Going back to `v0.2.0` is not safe: on the new tables it shows what is hidden or no longer sold. Plan 07 needs to know it.
- A page of the shop is kept for a minute and outlives a restart. A test asks for addresses that nobody has asked for before.
- The tests of the two fronts start the built API, and some open the built pages in Chrome or Edge. Build first;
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
- "Try again" on Home of the admin keeps the place of the keyboard, as the list does.
- Each page of the admin has a title of its own, and a `robots.txt` leads to `/sitemap.xml`.
- A test that `compose.yaml` and the workflow name the same image. Ask also before `pnpm dedupe`, `pnpm audit --fix` and `npm ci`.
- The lint also refuses a bare sentence in `aria-label`, `alt` and `placeholder`. A note when an entry leaves `judges`.
- A run of the tests drops the test databases that a stopped run left behind.
