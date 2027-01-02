# 12: Many shops in one program

Approved: the owner, 2026-12-31, in the chat: "do the recomended". This was the answer to the question whether plan 12 is approved with the four suggested choices under "Open points", to be built right after `v0.4.0`.

Needs: S24, D24, D25, R9

Branch: 12-many-shops

Nothing here is built before plan 03 is released as `v0.4.0`.

- **Step:** 3b of [the roadmap](../../ROADMAP.md), between buying and online payment
- **Needs first:** plan 03, released as `v0.4.0`
- **Rests on:** [owner decision 0011](../../../docs/client-decisions/0011-many-shops.md), decisions 0004, 0022, 0025, 0027, 0028,
  0032 and 0034, and a new one: [0037](../../../docs/adr/0037-many-shops-in-one-database.md), accepted with this plan

## The request, word for word

> as we still in dev we could go with One program for many shops (real multi-tenancy)
>
> 1 and 2 do the recomended ,3 : for now im not going to give each shop a adress as i cant afford bying a wildcard domaine
>
> for now keep them all under the same url domain that the website will have and in future we will do it

## Goal

One program, one database and one address hold many shops. ZIWI is the first. Each has its own products, buyers, orders,
prices, countries, name, logo, colours and texts, and no shop ever sees anything of another. The owner opens a new one.

## How it works

- **An address begins with the shop:** `/ziwi/tn/ar/products/...`, and in the admin `/ziwi/orders`. Inside the shop front a page
  always knows its shop from its path, so a kept page can never show another one. Later a shop with an address of its own needs
  a line that says so and a redirect; the pages stay.
- **Each question to the API names the shop,** as it names the country and the language: `/api/shop/ziwi/...` for buyers,
  `/api/admin/ziwi/...` for staff. There is no shop "by default". A place that forgot it fails the type check.
- **The database refuses by itself.** Each row carries its shop. PostgreSQL gives out and takes in only rows of the shop that
  the connection works for at this moment, and none when it works for no shop. This holds also where our code forgets a
  condition, and in the statements that we write by hand.
- **The API uses a user of the database that cannot switch this off.** Only the migrations use the owner of the tables.

## Done means

- [ ] **The step's test:** two shops sell a product at the same address with other names and prices. Asked in turn, in all
      countries and languages, each page, list, bag, order and e-mail names only its own. (R9)
- [x] One test goes through every route of the contract: without a shop it is refused, and with the shop A no answer has a row
      of shop B, also when somebody writes an id of B into it. A route that is added later is in that test by itself. (R9)
- [x] One test goes through every table: it carries a shop, the rule of the database is on, also for the owner of the table, and
      each link between two tables stays inside one shop. A new table without them turns it red. (R9)
- [x] The API does not start with a user of the database that may pass over the rule, and says so in one sentence. (R9)
- [x] The bag of one shop is not seen in another, in the same browser. Nor are the chosen country, a purchase in doubt and
      what somebody typed at the checkout. (S24, R9)
- [x] An address without a shop, or with one that is not there, shows "not found" with no shop's name on it, in three languages.
      It never shows the first shop instead. "/" leads as point 1 under "Open points" says. (S24)
- [ ] Staff set name, logo, icon, colours and the short text about the shop, in each language, and which countries it sells in.
      They see it before they save. Colours that cannot be read on each other are refused, with the reason. (D24, R8)
- [ ] Each shop has its own facts of the business, its sender's name in e-mails, its icon and name on a phone, its list of pages
      and its facts for search engines. (S24, D24)
- [ ] The owner opens a shop with one command: its address and its name. It is closed for buyers until the owner opens it, and
      the admin says what is still missing. A word that the program needs itself, such as `api`, is refused. (D25)
- [x] The admin says on every page which shop it shows. Two tabs with two shops never save into each other. (R9)
- [x] All that is in the database today belongs to ZIWI after the migration, with nothing lost and nothing changed. (R9)
- [x] The middle of the answers for a page, a list and a purchase is at most 10 ms slower than before, with 20 shops and
      50,000 orders. The numbers stand in the log. (R9)

## Slices

1. **Two trials, thrown away afterwards,** a few hours at most. (a) How a question tells PostgreSQL its shop: in a transaction
   for each question, or when a connection is handed out and taken back. Measured both ways, also with an error, a lost
   connection and 50 at once. (b) The shop in front of the country in the addresses of Next.js and next-intl, with kept pages.
   The record 0037 gets the result. If one fails, the work stops here and the owner hears it.
2. **The tables.** A table for the shops, the shop in each row, the unique rules within a shop, the links within a shop, the rule
   of the database, the second user, and the migration of what is there. The API works for ZIWI alone, and all old tests pass.
3. **The API.** The shop in each address, the list of work shop by shop, the pictures of each shop in a folder of its own,
   and the tests through every route and every table.
4. **The shop front.** The shop in each address, link, cookie and memory of the browser. The page "not found" without a shop.
5. **The admin.** The shop in each address, its name on every page, the list of shops at the start, the change between them.
6. **What a shop is called and how it looks:** name, logo, icon, colours, text, countries, facts of the business, in the API, in
   the admin, in the shop front and in the e-mail. ZIWI stands nowhere in the code any more, except in tests and pictures.
7. **Opening a shop:** the command, the list of what is missing, and a second shop beside ZIWI on a laptop, with another
   look, as the example for whoever tries the project.
8. **The whole way in a real browser** in both shops, then a fresh reader who tries to break in, and what they find.

2 needs 1. 3 needs 2. 4 and 5 need 3 and go side by side. 6 needs 4 and 5. 7 needs 6.

## Not in this plan

- An address of its own for a shop, and a free one under the shop's domain: later, when the owner wants it. Each of
  the slices 3 and 4 keeps the one place where that will change: `proxy.ts` and the function that makes a whole address.
- Shops that open by themselves, subscriptions, and bills for the shops: nobody asked for them.
- Who may work in which shop: there is no sign-in yet, so whoever opens the admin sees all shops, as today. Accounts with a
  right for each shop come with [plan 07](07-safe-to-open.md), which gets a line for it.
- Another layout for one shop, a look at all shops at once, a product that two shops share, deleting a shop.
- A payment company for each shop: [plan 04](04-online-payment.md) builds it so from the start.

## Open points

None is open any more: on 2026-12-31 the owner took what is suggested in all four.

1. What does "/" show, when all shops stand under one address? Suggested: it leads to the first shop, and a setting names it.
   There is no public list of all shops.
2. Does the address begin with the shop alone, `/ziwi/tn/ar`, or with a word before it, `/s/ziwi/tn/ar`? Suggested: the shop alone,
   which is shorter. The program keeps a list of words that no shop may have.
3. A logo is a picture (PNG or WebP), and no drawing file (SVG), because such a file can hold a program. ZIWI keeps its drawn
   logo, which stands in the code as one of the logos that come with the program. Suggested: yes.
4. The example shop that comes with the project: suggested is a small one with another look and invented products, so that
   whoever tries it sees at once what the program can do.

## Docs that change

- `AGENTS.md`, `README.md`, `GLOSSARY.md` ("shop" has two meanings from now on), `apps/api/README.md`,
  `apps/storefront/README.md`, `apps/admin/README.md`
- `docs/architecture/`, `docs/requirements.md`, `docs/open-questions.md`, `docs/reference/`, `docs/conventions/`
- `docs/adr/`: 0037 accepted with this plan, and a line in 0032 and in 0026: an address no longer begins with the country, and
  the versions move by one
- `docs/how-to/`: a new page, how to open a shop, and `change-a-table.md`
- `work/plans/active/04-online-payment.md`, `work/plans/active/05-after-the-sale.md`,
  `work/plans/active/06-find-and-sell.md` and `work/plans/active/07-safe-to-open.md`: their version, and what is for each shop

## Risks

- **One shop sees the buyers of another.** The worst that can happen. So three walls stand: the type check, the condition in
  the API and the rule in the database. The tests take the first two away and look whether the third holds.
- **A connection keeps the shop of the question before.** Trial 1a looks for it, and the shop is set in a way that ends with
  the transaction or is taken off before the connection goes back.
- **Links and unique rules look past the rule of the database.** PostgreSQL says so itself. So each link carries the shop too, and
  each unique rule counts within a shop. Otherwise somebody learns from a refusal that another shop has this address.
- **All becomes slower.** Measured in slice 1, before anything is built on it.
- **A kept page of one shop is shown in another.** Next.js keeps a page by its path, and the shop stands in it.
- **Much changes at once.** Slice 2 leaves the behaviour as it is, and every old test has to pass before slice 3 begins.

## Tests and settings that change

- New, in `apps/api/test/acceptance/`: `R9-every-route`, `R9-every-table`, `R9-two-shops`, `D25-open-a-shop`.
- New, in `apps/storefront/test/acceptance/`: `S24-R9-two-shops`, and in `apps/admin/src/acceptance/`: `D24-look-of-a-shop`,
  `R9-two-tabs`.
- Changed: every test in a folder `acceptance/` that writes an address: the shop stands in front, and nothing else changes.
  What each of them proves stays.
- These are they in slice 3, by name, because `work:check` asks for each. In the admin the call hands the shop over.
- Changed: `apps/admin/src/acceptance/D14-customer.test.tsx`
- Changed: `apps/admin/src/acceptance/D17-home.test.tsx`
- Changed: `apps/admin/src/acceptance/D7-order-list.test.tsx`
- Changed: `apps/admin/src/acceptance/D8-order-page.test.tsx`
- Changed: `apps/admin/src/acceptance/D9-notes.test.tsx`
- Changed: `apps/api/test/acceptance/B5-free-delivery.test.ts`
- Changed: `apps/api/test/acceptance/B9-cash-on-delivery.test.ts`
- Changed: `apps/api/test/acceptance/D1-variant-table.test.ts`
- Changed: `apps/api/test/acceptance/D23-texts-per-language.test.ts`
- Changed: `apps/api/test/acceptance/D3-import-export.test.ts`
- Changed: `apps/api/test/acceptance/D4-categories.test.ts`
- Changed: `apps/api/test/acceptance/D5-R2-promised-pieces.test.ts`
- Changed: `apps/api/test/acceptance/D5-R2-stock-history.test.ts`
- Changed: `apps/api/test/acceptance/R1-variant-is-sold.test.ts`
- Changed: `apps/api/test/acceptance/R4-whole-coins.test.ts`
- Changed: `apps/storefront/test/acceptance/A1-follow-order.test.mjs`
- Changed: `apps/storefront/test/acceptance/B1-B8-bag.test.mjs`
- Changed: `apps/storefront/test/acceptance/D2-pictures-per-colour.test.mjs`
- Changed: `apps/storefront/test/acceptance/S1-S7-menu-from-categories.test.mjs`
- Changed: `apps/storefront/test/acceptance/S11-sizes.test.mjs`
- Changed: `apps/storefront/test/acceptance/S12-D16-size-guide.test.mjs`
- Changed: `apps/storefront/test/acceptance/S13-S14-S15-product-facts.test.mjs`
- Changed: `apps/storefront/test/acceptance/S19-few-left.test.mjs`
- Changed: `apps/storefront/test/acceptance/S22-product-facts.test.mjs`
- Changed: `apps/storefront/test/acceptance/S3-bar-on-top.test.mjs`
- Changed: `apps/storefront/test/acceptance/S9-size-on-card.test.mjs`
- And these in slice 4. In `S23` the path of the cookie is the shop's too.
- Changed: `apps/storefront/test/acceptance/B2-B4-buy-without-account.test.mjs`
- Changed: `apps/storefront/test/acceptance/S16-delivery-and-return-rule.test.mjs`
- Changed: `apps/storefront/test/acceptance/S21-three-languages.test.mjs`
- Changed: `apps/storefront/test/acceptance/S22-list-of-pages.test.mjs`
- Changed: `apps/storefront/test/acceptance/S22-price-and-stock.test.mjs`
- Changed: `apps/storefront/test/acceptance/S23-country-first.test.mjs`
- Changed: `apps/storefront/test/acceptance/S8-product-card.test.mjs`
- And this one in slice 5: the title of the admin names the shop that is open.
- Changed: `apps/admin/src/acceptance/D22-three-languages.test.tsx`
- Settings of the API: `DATABASE_URL` names the user without rights over the tables, and `MIGRATE_DATABASE_URL` the owner of
  them. `compose.yaml` stays as it is. `apps/api/package.json`: the scripts `shop:open` and `database:migrate`.
- Packages: none.

## Log

- 2027-01-02, slice 5: every address of the admin begins with the shop, `/` is the list of all shops, and every page and the title
  of its tab say which one is open. The shop comes from the address alone, and a question to the API without it fails the type
  check. Two tabs with two shops, in a real browser too, never save into each other, also when they save at once and when the
  browser brings a page back whole. The browser asks before the way to another shop cuts off a download or an import, and the
  file with products has the shop in its name. A fresh reader said yes, and the five small things that they found are done.
- 2027-01-02, slice 4: every page, link, cookie and memory of the shop front belongs to the shop in its address, and `/` leads to
  the one that `FIRST_SHOP` names. No shop: a bare 404 in three languages. In a real browser two shops sell at the same product
  address, in all countries and languages, in turn and at once, and no page, bag, order or typed word of one shows in the other. The
  only new question to the API is "is this shop there", at most once a minute for each shop. The build knows no shop, so a
  home page opens without the API only after its first visit: whoever releases opens the nine of each shop once, as before. A fresh
  reader said yes. Four small things that they found go into slices 6 and 7.
- 2027-01-01, slice 3: each address, job, picture and cookie of the API names its shop, and a shop that is not there is 404. One test
  goes through all 64 routes with two full shops: no answer, row or wait of one in the other. With the rule of PostgreSQL switched
  off, 25 of the 30 that only read tell of the other shop, so the test does look. A product, the list of orders and "order and pay"
  take as long as before (0.1 to 0.5 ms more, as much as two runs of one version differ). The strictest level of PostgreSQL
  compares the saves of all shops, so the sizes have a lock of their shop now. Saves have 20 connections, at most ten for one shop,
  and e-mails go shop by shop, so a busy one holds back no other. Two fresh readers said yes; what they found is repaired. The shop front and the admin hand over `ziwi` from
  one file each until slices 4 and 5.
- 2027-01-01, slice 2: every row has its shop, PostgreSQL keeps them apart, and the API is the user `ziwi_app`. Two fresh readers,
  one for the walls and one for the data, said yes. With 20 shops and 50,000 orders of ZIWI the middle grew by 2 ms (product), 1
  (one order), 5 (into the bag), 5 (checkout), 6 (order and pay) and 3 (Home's tasks), and the list of orders got 10 faster. At
  98 % load bag, checkout and pay once took 8, 20 and 33 more. The migration took 14 to 52 s, and for most of it nobody can read.
  There is no way back to v0.4.0 afterwards. Prisma sends one more message in each save, which counts once the database stands on
  another machine.
- 2027-01-01, slice 1: both trials said yes. The pool sets the shop for each question, sent ahead. With 20 shops and 50,000 orders
  the middle grew by 1 ms (product, one order), 6 (into the bag) and 5 (order); the list got 9 faster with an index that
  begins with the shop. The laptop was busy. 400 visits of one address in two shops: 0 wrong. The shop stands in the name of
  the bag's cookie, because `__Host-` demands `Path=/`. `database:migrate` makes the second user where it is missing.
- 2026-12-31: approved by the owner, with the four suggested choices.
- 2026-12-31: written, after two advisors had looked at the addresses and the installed version of Prisma was found to
  write the rules of the database itself.
