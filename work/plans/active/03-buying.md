# 03: Buying

Approved: the owner, 2026-12-26, in the chat: "do everyhting recomended by fable at max effort". This was the answer to the question whether plans 01 to 07 may be built, each after a review. A fresh reader went through this plan on 2026-12-30, and its findings are settled in it. The owner added that day: "yeah delivery home first" (owner decision 0009).

Needs: S9, S16, S19, S22, B1, B2, B4, B5, B8, B9, D5, D6, D7, D8, D9, D14, D17, R2, R3, R5, R6, A1

Branch: 03-buying

- **Step:** 3 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 02, in `main`, and points 1 and 2 of ticket 006, built as that ticket: a limit on waiting for a
  lock, and a time limit in the import
- **Builds from:** [orders and stock](../../../docs/architecture/order-and-stock.md), part 7, [from the bag to the
  order](../../../docs/architecture/bag-and-order.md), [who may do what](../../../docs/architecture/auth-flows.md), and
  [what the database keeps](../../../docs/architecture/data-model.md)
- **Rests on:** decisions 0001, 0009, 0011, 0012, 0022, 0024, 0025, 0029, 0031 and 0032, and three new ones: 0034 to 0036

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

A buyer puts pieces in the bag and buys them without an account, with cash on delivery in Tunisia, the first way to pay.
Cards for France and the United Kingdom come with plan 04. Staff see the order and act on it. A piece is never sold twice.

## Done means

- [x] **The step's test:** 50 buyers try to buy 5 pieces at the same moment. Exactly 5 orders exist, no free piece is left,
      nothing is promised twice, and each of the 45 others hears that no piece is left. It runs on a real PostgreSQL. (R3)
- [ ] The bag shows size, colour, quantity and the full cost (pieces, delivery, total) before the checkout. (B1) An empty
      bag offers a next step. (B8)
- [ ] A bag belongs to one country: its prices, delivery and ways to pay are that country's. After a change of country, the
      buyer has the bag of that country. Nothing moves between bags, and nothing is lost. (B1)
- [ ] A buyer finishes a purchase without an account: contact, address, delivery, way to pay, and a page with the order
      number. (B2, B4) What the API refuses is said at its field, in the buyer's language.
- [ ] The size can be chosen on the card. (S9) The cost of delivery and the return rule of the page's country are on the
      product page. (S16)
- [ ] The cost of delivery, the amount from which it is free, and the days and the fee of a return are set in the admin for
      each country, in its currency. The product page reads them there. (B5, S16)
- [ ] Pieces in a checkout are promised for 15 minutes, and are free again when it is left. (R2, D5)
- [ ] The order keeps its own copy of names, prices, tax, address, country, currency and return rule. Changing the product
      later does not change it. (R5) Each line also has a discount, which is zero until plan 06.
- [ ] Each country has one tax rate, in the list of countries, included in its prices. Each line copies the rate and the
      amount, in whole coins. To start, for the accountant to confirm: 19% in Tunisia, 20% in France and the United Kingdom.
      A rate of 0 is allowed, for a business that charges no tax in a country. (R5)
- [ ] Staff can cancel an order as long as its parcel is not sent, and its pieces are free again. An order in cash that
      nobody confirms by phone is cancelled too. (owner decision 0007)
- [ ] Payment state and delivery state are separate, and each change is in the order's history. (R6, D6)
- [ ] The buyer gets an e-mail in the language of the purchase. It names the business with its facts. The job that sends it
      is made in the same transaction as the order.
- [ ] A buyer without an account follows an order with their e-mail address and the order number. The API limits wrong
      tries. (owner decision 0007) (A1) Plan 05 adds the parcel to that page.
- [ ] The facts for search engines hold price and "in stock", the same as the page shows. (S22, last part)
- [ ] The "few left" sign shows only when the free pieces are under the low level. (S19)
- [ ] Admin: the order list with tabs and counts and actions on many orders (D7), the order page with one next action and
      the history (D8), private and customer notes (D9), a customer page with past orders (D14), Home with tasks and four
      numbers (D17).
- [ ] In Tunisia: cash on delivery, with a list of orders to confirm by phone. (B9)

## Slices

**In every slice:** the test is seen failing first. The database tests run. `pnpm verify` is green. A screen that changes is
opened in three languages, at 390 and at 1440 pixels, and gets its picture. The builder compares
`git diff --name-only main...HEAD` with the last list. A page that says "step 3" about what was built says "today". A new
screen of the shop names the real shop whose page it follows, seen that day (rule 9 of `AGENTS.md`). Texts of the shop and
the admin stand in one file for each language: a slice adds its own block and touches no other. **Until plan 07 nobody signs
in: only orders that somebody made up, on one machine, also in tests and pictures.**

| Round | Side by side | Why not more                                                                         |
| ----- | ------------ | ------------------------------------------------------------------------------------ |
| 1     | 1            | 1 to 5 change tables, so they come one after the other                               |
| 2     | 2            |                                                                                      |
| 3     | 3a           |                                                                                      |
| 4     | 3b           | **The step's test.** Nothing else starts before it is green. Then pull request       |
| 5     | 4            |                                                                                      |
| 6     | 5, 8, 13     | API, shop front, admin. Then pull request                                            |
| 7     | 6, 9, 14     | The routes of 9 and 14 go in first, by one hand. 6 alone brings a package and tables |
| 8     | 7, 11, 15    | Then pull request                                                                    |
| 9     | 10, 12, 16   | The routes of 10 and 12 go in first, by one hand                                     |
| 10    | 17, 18, 19   | Their routes go in first, by one hand. 17 alone changes tables                       |
| 11    | 20           | The whole way. Then the last pull request                                            |

Who needs whom: 3a needs 1 and 2, 3b needs 3a. 4 needs 3b, and 5 needs 4. 6 needs 3b. 7 needs 5 and 6. 8 and 13 need 4. 9
needs 8. 10 needs 1, 4 and 8. 11 needs 5 and 8. 12 needs 11. 14 needs 5. 15, 16, 18 and 19 need 14. 17 needs 7 and 16. 20
needs all.

"First, by one hand": tables, routes, the contract and its client are committed before the lanes start.

1. **Promised pieces.** The third number of a stock line, the table of promises, and four acts of the module `stock`:
   promise, hand over, free, and free what ran out. The clock for the last one comes with 6. Sold out, `damaged`, the low
   level, a count and a file go by the free pieces. No route yet; the admin shows "promised" beside the pieces, also on the
   list of low stock. A count and a file need two answers, `changed` and `promised`; today `setEach` gives one. Done: 50 at
   once want 5 and 5 have one; two holders with the same variants in another order never lock each other; the rows add up to
   the number; what was handed over survives its old end and the job. Test: `D5-R2-promised-pieces`.
2. **The bag, in the API.** The module `bag` and its cookie; add, set a number, take out, read. It takes the variant of a
   new line without waiting (part 7). Not here: any promise, any page. Done: another browser gets an empty bag; the bags of
   two countries stay apart; a size that is sold out or hidden since then is named and not counted; 11 pieces of a variant
   are refused, and 31 in a bag; an add while a file holds that variant is told so at once, and the shop still answers.
   Test: `apps/api/test/bag.test.ts`.
3. **The order,** in two sittings.
   - **3a. The checkout.** It promises, keeps the first end, and gives out key, mark and end; a change of the bag gives the
     promise up. The tax rates come into the list of countries. Done: 50 open it at once for 5 pieces, 5 may and 45 hear
     `not-enough`; whoever holds the last piece still sees it in their bag and can open the checkout again; 20 reloads bring
     no second more. Test: `apps/api/test/checkout.test.ts`.
   - **3b. The purchase, and the step's test.** The five steps of "from the bag to the order", with order, lines, history
     and the payment in cash. Delivery costs nothing yet. The step's test goes through the routes, each buyer with a bag of
     their own, in two rounds: first all open the checkout at once, and those who may buy; then 50 whose promises ran out,
     with key and mark in hand, all press at once (before that, five at a time open the checkout, and the test ends and
     frees their promises). Each round: 5 orders, 45 times 409 with `not-enough`, not one 500. Done: the same key twice
     makes one order, also at the same moment, and tells another browser nothing; M swapped for L at the same price is
     refused; a purchase while a file changes that variant is told so at once and takes no connection; an order that fails
     in its last step leaves nothing. A trap: ten pieces at the highest price do not fit the number column of a price, so
     sums get a larger one. The time of the 50 stands in the log. One helper in `apps/api/test/support/` makes a whole
     purchase: slices 4 and 5 teach it what is new, and no test of a need changes. Tests: `R3-fifty-buyers-five-pieces`,
     `R5-order-keeps-its-copy`.
4. **What a country asks for.** One row for each country in `pricing`: delivery, free from, days and fee of a return, with a
   version. A route for staff; the bag, the checkout and the order count the delivery. A country without this row, or
   without a way to pay, has no checkout: the API says why. Done: one coin below the amount costs, the amount itself does
   not; an old order keeps the old rule; a delivery or a return rule that changed after the checkout opened is refused at
   the purchase. Test: `B5-free-delivery`.
5. **Who buys, and where to.** Contact and address in the purchase and in the order: e-mail, name, phone, two lines,
   postcode, town. A country says what it must have: the phone in Tunisia, the postcode in the other two. We check that a
   value is there and not too long, never whether the place exists. Done: each missing value is named at once, at its field;
   the log is read after a row that the database refuses, forced in the test, and holds nothing typed. **First read
   [ticket 012](../../tickets/backlog/012-before-buyers-come.md),** also in 7, 11, 12. Test: `apps/api/test/purchase.test.ts`.
6. **The list of work** (decision 0035). First a try: does Prisma leave a schema alone that it does not know, and who makes
   a queue when a start changes no table? Then pg-boss, its tables in `database:migrate` and in the database that the tests
   copy, and two jobs: free what ran out, each minute; delete bags after 30 days and empty the fingerprint of orders as old,
   each night. Done: the API starts without a database and works once it is there; a job of an undone transaction never
   runs; what ran out while the API stood still is freed; **an order whose 15 minutes are long over still holds its pieces
   after the job ran.** Test: `apps/api/test/work.test.ts`.
7. **The e-mail of an order** (decision 0036). The sender, the words in three languages, and `src/business.ts` with the
   facts of the business, empty until the owner gives them: an empty one is left out. The link to the order comes with 12.
   Done: a small receiver in the test gets one e-mail for each order, right to left in Arabic; a name with HTML in it stays
   a name; a server that is down delays it, and the history says when it was sent or given up; an error of the mail server
   that names the address reaches neither the log nor the list of work. Test: `apps/api/test/order-email.test.ts`.
8. **The bag, in the shop.** "Add to bag" on the product page, the number in the header, and the page of the bag. The
   browser gets a small connection of its own, to `/api/shop/` at the address of the shop: the one in `src/lib/api.ts` is
   for the server, and would ask the buyer's own machine without the cookie. A trap: on the product page `S11-sizes` takes
   every label for a size, so the quantity is chosen in the bag. Done: a kept page never holds a number of somebody's bag;
   without a size the button says what is missing; where there is no checkout yet, the bag says so; it can be used in a
   browser and not only read (the cookie comes back). Test: `B1-B8-bag`.
9. **The size on a card.** The list answers with the sizes of the colour it shows. They stand beside the link, not in it, so
   `S8-product-card` stays as it is. Done: one tap on a phone puts the size in the bag; a sold-out one cannot be tapped.
   Test: `S9-size-on-card`.
10. **What a buyer wants to know first.** Delivery and return rule on the product page, "few left", and price with "in
    stock" for search engines, with an address for each size. "From" is the lowest price among the sizes that can be bought. A size gets that address only where it also gets a price:
    `S22-product-facts` counts three addresses in the United Kingdom. The facts have a price only in a country with a way to
    pay, because owner decision 0007 wants them once orders are real. "Few left" stands outside the labels of the sizes.
    Tests: `S16-delivery-and-return-rule`, `S19-few-left`, `S22-price-and-stock`.
11. **The checkout, in the shop.** One page with one column: contact, address, delivery, way to pay, all costs, and a button
    that says that one has to pay. It says why the phone number is asked for. Done: a refusal goes to its field and keeps
    what was typed; when a piece is gone it says which; after the purchase stands the number. A purchase waits longer than 3
    seconds, and after no answer the button sends the same key again; after a reload the empty bag names the last order.
    Test: `B2-B4-buy-without-account`.
12. **Following an order.** The route with its limit, and the page (part 3 of "who may do what"). Not here: a parcel. Done:
    a wrong number and a wrong address get the same answer; the sixth wrong try waits; no address of a page holds either;
    20,000 invented numbers leave at most 10,000 in memory. Tests: `A1-follow-order`, `apps/api/test/follow-order.test.ts`.
13. **Settings, in the admin:** the four values of each country, beside its tax rate and ways to pay, which one only reads.
    Done: an old version is refused, and typed work is kept. Test: `apps/admin/src/app/SettingsPage.test.tsx`.
14. **Orders for staff, in the API.** The list with tabs, counts and pages, one order, and four acts: confirm, cancel, money
    received, and that one taken back. The last two are routes of `payment`. Many at once: each for itself, and the answer
    names those that were refused. Done: two people who press at once make one change; money that was marked by mistake is
    taken back, both lines stand in the history, and then the order can be cancelled. Tests: `D6-R6-states-apart`,
    `B9-cash-on-delivery`.
15. **The order list, in the admin.** Tabs all, to confirm (the oldest first, with how long each one waits), to send,
    cancelled. A refused count on a product leads here, to the orders that hold this variant. Test: `D7-order-list`.
16. **The order page, in the admin.** One next action, the costs, the address, both states, the history. Test:
    `D8-order-page`.
17. **Notes:** a private one, or one that goes to the customer as an e-mail, after a look at it. Test: `D9-notes`.
18. **Customers:** the list and the page with past orders, read from the orders. Sales are never added across currencies.
    Test: `D14-customer`.
19. **Home.** Tasks: orders to confirm, low stock, a country without its values, an e-mail that was given up. Numbers of one
    country for 30 days, beside the 30 before: orders, sales, average order, pieces sold. Test: `D17-home`.
20. **The whole way,** in a real browser: a size from a card, the bag, the checkout in Arabic on a phone, the number, the
    e-mail, the order in the admin, confirmed. Then a count of the old orders and the pages. Test:
    `apps/storefront/test/step-3.test.mjs`.

## Not in this plan

- Paying online: plan 04. So France and the United Kingdom have a bag and no checkout until then. Nothing is online yet.
- Sending, returns, a parcel on the page of an order, and that a delivery moves no payment: plan 05.
- Discount codes: plan 06. Sign-in, and a limit for each visitor by nginx: plan 07.

- Accounts for buyers (owner decision 0007). Changing an order: staff cancel it, and the buyer orders anew.
- An e-mail by itself when an order is cancelled: staff write a note to the customer (17).
- An invoice: the accountant names what it must say. A second stock place: one serves all three countries.

## Open points

1. **Pick-up points (B4).** Settled: home delivery first (owner decision 0009). The points come from the list of a courier, so
   they come with the French one: 70% of buyers there use them (`docs/research/02-admin-and-operations.md`, 8).
2. **How long do we try, when the step's test stays red?** Settled: three tries. Owner decision 0009 says what counts
   as one. Then the work stops, shows the numbers and asks. Moving the core to Vendure is the owner's word alone.
3. **The values of each country,** which staff type in: delivery, free from, days and fee of a return. Suggested: 30 days.
   As we read it, the law gives at least 14 in France and the United Kingdom, and 10 working days in Tunisia
   (`docs/research/02-admin-and-operations.md`, 4). Four of the seven shops we saw charge a fee. Christmas is in plan 05.
4. **The facts of the business,** for the e-mail: name, legal form, registration and VAT numbers, address, contact.
5. **Tax,** for the accountant: the three rates, the rounding of each line, the tax of the delivery, and what an invoice
   needs. And children's clothes: does the United Kingdom have a rate of 0 for them (heard, not checked)? One rate for each
   country cannot hold that, so a yes means a rate at the product, and a slice of its own.

Settled: Q2 is built as a real shop (0007), so no test way to pay is built. Staff cancel a cash order that nobody confirms
(0007). Duties at a border are in plan 04. Points 3 to 5 stop no slice.

## Docs that change

- What stands there as step 3 becomes today: `docs/architecture/order-and-stock.md`, `docs/architecture/bag-and-order.md`,
  `docs/architecture/auth-flows.md`, `docs/architecture/data-model.md`, `docs/architecture/backend-design.md`,
  `docs/architecture/c4-model.md`, `docs/architecture/storefront-design.md` and `docs/architecture/admin-design.md`.
- `docs/adr/README.md` and the state lines of `docs/adr/0011-background-work.md` and the records 0034 to 0036.
- `docs/reference/env.md`, `docs/reference/problem-codes.md`, `docs/reference/docs-sources.md`, `docs/design/screens.md`,
  `docs/how-to/change-a-table.md` (the tables of pg-boss), `docs/conventions/security.md` (personal data),
  `docs/conventions/languages.md` (e-mails), `docs/devops-ci-note.md`, `docs/open-questions.md`, `docs/README.md`.
- `docs/requirements.md`: A1 comes in two parts, the page here and the parcel in plan 05.
- `GLOSSARY.md`: checkout, key, holder, to confirm. `README.md` and `AGENTS.md`: one can buy.
- `apps/api/README.md`, `apps/api/AGENTS.md`, `apps/storefront/README.md`, `apps/storefront/AGENTS.md`,
  `apps/admin/README.md`, `apps/api/src/modules/stock/README.md`, `apps/api/src/modules/pricing/README.md`,
  `apps/api/src/modules/catalogue/README.md`, and new pages for the modules `bag`, `order` and `payment`.

## Risks

- **This step cannot pass its test.** Then open point 2. The shop front and the admin stay: they know only the contract.
- **A double click buys twice.** The key is the id of the bag, and a bag is bought once (decision 0034).
- **Two wait for each other, or a buyer waits for a file.** One order of locks, in part 7 of the page on stock. Whoever adds
  a lock looks there first. Tests of slices 1, 2 and 3b hold the rows, because two that are sent at once do not meet.
- **Somebody starts many checkouts and pays none,** so that nothing is free for others. One bag holds 30 pieces for 15
  minutes, then others have two. New bags are free to make: only nginx in plan 07 stops that. One browser has a bag, and so
  a turn, in each country: plan 04 decides about that, because until then only Tunisia has a checkout.
- **Cash orders that nobody means** hold pieces without an end. The list to confirm is the only brake (research 03, C9).
- **Names and addresses of real people come in for the first time.** No log, no job and no test holds one. As we read it, an
  order is kept 10 years in France and Tunisia and 6 in the United Kingdom. The privacy page of plan 07 says so. Version 1
  erases nothing by code, because no order will be that old.
- **pg-boss and Prisma both change the database.** Slice 6 begins with a try. When it fails, the builder stops and asks.
- **An e-mail goes out twice** when the API stops at the wrong moment. We accept that: none at all would be worse.
- **The prices of three currencies are added up.** Every sum names its country, and 18 and 19 test it with two.
- **A setting of the checks changes that is not on the list below.** Then the builder stops and asks.

## Tests and settings that change

- Packages, in the API: `pg-boss` (slice 6; 12.43.0 on 2026-12-30) and `nodemailer` (slice 7; 11.4.1). Neither has an
  install script. Each is read again on the day it is added. In the fronts: none.
- Asked here, so that no slice has to stop:
  - Settings with a default come to the API: `SHOP_URL` (2), `MAIL_URL` and `MAIL_FROM` (7), also in
    `apps/api/.env.example`.
  - `apps/api/package.json`: `database:migrate` also brings the tables of pg-boss (6).
  - The records 0034 to 0036 are accepted with this plan.
- Stays as it is: `D5-R2-stock-history`, `S8-product-card`, `S11-sizes`, every other test in a folder `acceptance/` that is
  not named below, the settings of lint, format, tests and TypeScript, `knip.json`, `.github/workflows/verify.yml`,
  `scripts/`.
- New, in the API:
  - `R3-fifty-buyers-five-pieces`: "50 at once want 5 pieces: 5 orders, no free piece is left, and 45 hear that none is".
  - `D5-R2-promised-pieces`: "a piece in a checkout is not free, and is free again after the set time".
  - `R5-order-keeps-its-copy`: "a changed product does not change an old order".
  - `D6-R6-states-apart`: "money that comes in moves no delivery, and a cancelled order moves neither".
  - `B5-free-delivery`: "delivery costs nothing from the amount on, and its price one coin below it".
  - `B9-cash-on-delivery`: "an order to pay in cash waits on the list to confirm by phone".
- New, in the shop front:
  - `B1-B8-bag`: "the bag shows every cost, and an empty bag leads on".
  - `B2-B4-buy-without-account`: "a buyer without an account gets an order number".
  - `S9-size-on-card`, `S16-delivery-and-return-rule`, `S19-few-left`: "each shows only what the API says".
  - `A1-follow-order`: "e-mail and number show the order, and a wrong pair shows nothing about it".
  - `S22-price-and-stock`: "the facts hold the same price and "in stock" as the page, for a free size and a sold-out one".
- New, in the admin: `D7-order-list`, `D8-order-page`, `D9-notes`, `D14-customer`, `D17-home`: "each does its need".
- Changed:
  - `apps/storefront/test/acceptance/S22-product-facts.test.mjs` (10): its first comment, which says that no price is there
    yet. What it proves stays. `apps/storefront/test/product-page.test.mjs` (10): from no price in the facts anywhere to
    none where one cannot pay.
  - `apps/admin/src/app/app.test.tsx`: Orders is no longer a planned page (15), and Home shows more than the API (19). These
    pass over that page (15): `apps/admin/src/app/Form.test.tsx`, `apps/admin/src/app/ProductsPage.test.tsx`,
    `apps/admin/src/app/ProductCategories.test.tsx`, `apps/admin/src/app/ProductCollections.test.tsx` and
    `apps/admin/src/app/ProductPictures.test.tsx`.
  - Where an answer is compared whole and gets a field, only that field: `apps/api/test/stock.test.ts`,
    `apps/api/test/low-stock.test.ts`, `apps/api/test/save-product.test.ts`, `apps/api/test/admin-products.test.ts`,
    `apps/admin/src/app/ProductStock.test.tsx`, `apps/admin/src/app/ProductPage.database.test.tsx`,
    `apps/admin/src/app/LowLevels.test.tsx`, `apps/admin/src/app/LowStockPage.test.tsx`, `apps/admin/src/app/Form.test.tsx`
    and `apps/storefront/test/step-2.test.mjs` (promised, 1); `apps/api/test/shop-products.test.ts` and
    `apps/api/test/shop-categories.test.ts` (sizes in a list, 9; the first also delivery, returns and few left, 10).
  - `apps/api/test/config.test.ts`: the new defaults (2, 7). `apps/api/test/migrations.test.ts`,
    `apps/api/test/support/built-database.ts`, `apps/api/test/support/kept-database.mjs` and
    `apps/api/test/support/running-api.mjs`: the tables of pg-boss (6).
  - `apps/storefront/test/step-2.test.mjs` once more (8 to 12): only where a new button or number has the name of an old
    one, with a line in the log.

## Log

- 2026-12-24 to 26: written, then corrected after plan 11: an order promises, sending lowers the stock; staff cancel (Q14).
- 2026-12-26 and 27, owner decisions 0007 and 0008: no accounts; bag, tax, delivery and ways to pay belong to a country.
- 2026-12-30: cut into 20 slices. The return rule moved to `pricing`. Promises and locks stand once, in part 7.
- 2026-12-30, owner decision 0009: home delivery first, three tries for the step's test. A mark, 3 cut in two, A1 is here.
- 2026-12-30, slice 1: a count takes its line in a statement of its own, or a wait can end in a 500. Pages: also `testing`.
- 2026-12-30, slice 2: the log held the id of a bag, repaired. Two first adds without a cookie lose one: 8 sends in turn.
- 2026-12-30, slice 3a: a purchase needs no check against forms: 415 for all. What it reads in its save, it reads with `tx`.
- 2026-12-30, slice 3b: green at the first idea. After two readers a purchase asks 18 times, not 24. Ticket 012 is new.
- 2026-12-30, slice 4: without its rule a country has no checkout. Two answers with one class name overwrite each other.
- 2026-12-30, repair of 4: the checkout answers days and fee of a return. Its migration kept every row of an older database.

## Proof

The step's test: `pnpm --filter @ziwishop/api test R3-fifty-buyers-five-pieces` on 2026-12-30, three times in a row: green.
