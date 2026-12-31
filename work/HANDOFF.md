# Handoff

Written again at the end of every session, not added to, and at most 60 lines long.

## Start here

[Plan 03](plans/done/03-buying.md), buying, is done, and its release is `v0.4.0`. Next is
[plan 12](plans/active/12-many-shops.md), many shops. Home delivery comes first.

1. What there is now: a buyer in Tunisia orders, pays in cash, gets an e-mail and follows the order. Staff see it,
   act on it, write notes, look at customers, and find on Home what there is to do.
2. Plan 12 comes before plan 04: many shops in one program, all under one address at first. The owner approved it on
   2026-12-31. It gets a branch of its own, `12-many-shops`, and begins with two trials.
3. Before the API of `v0.4.0` starts on an older database: `pnpm --filter @ziwishop/api database:migrate`.

## Done in the last session

- Delivery and "few left" on a product, the page that follows an order, notes, customers and Home in the admin.
- The whole way in a real browser (`step-3.test.mjs`). A file with products says how many prices it changes.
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
