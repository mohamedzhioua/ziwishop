# 02: Products and stock

Approved: the owner, 2026-12-26, in the chat: "do everyhting recomended by fable at max effort". This was the answer to the question whether plans 01 to 07 may be built, each after Fable has reviewed it. On 2026-12-27 the owner put another reader in that seat: "use opus 5.5 at max effort instead of fable". That reader went through this plan the same day and recommends it with the corrections that are in it.

Needs: S1, S3, S7, S8, S11, S12, S13, S14, S15, S22, S23, D1, D2, D3, D4, D5, D16, D23, R2

Branch: 02-products-and-stock

- **Step:** 2 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 01, in `main`
- **Builds from:** [orders and stock](../../../docs/architecture/order-and-stock.md), [the
  database](../../../docs/architecture/data-model.md), [the API](../../../docs/architecture/backend-design.md), [the
  admin](../../../docs/architecture/admin-design.md) and [the shop front](../../../docs/architecture/storefront-design.md)
- **Rests on:** decisions 0009, 0018, 0022 to 0025 and 0027, and five new ones: 0028 to 0032

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

Staff run the catalogue themselves: products with colours and sizes, pictures per colour, stock with its history,
categories and size guides, each text in three languages. The shop shows them the way the shops we studied do.

## Done means

- [x] **The step's test:** a real product is added only through the pages of the admin (texts, fabric, care, origin, fit, two
      colours with pictures, sizes, prices in three currencies, stock), shown with "Show in the shop" and seen in the shop of
      each country, with no database tool. A browser test does it. An agent that had read none of the admin's code did it
      too, with a sheet for a first user, and its stops are written down. No person has tried it (owner decision 0009).
- [x] Sizes and colours are edited in one table, with a code and a price in each currency for each variant. Two variants
      cannot share a code. A variant that is no longer sold leaves the shop and is not deleted. (D1)
- [x] The buyer chooses the country first, at `/`; each country has its addresses and its prices in its currency. (S23)
- [x] Each colour has its own pictures, in an order and each with a text. The shop shows those of the chosen colour. (D2)
- [x] Every change of stock is in the history with its reason, per variant and place. Each line has room for who did it,
      empty until plan 07. The stock shown is the sum of the history. (D5, R2) Promised pieces come with plan 03.
- [x] Each variant has a low level at its place, and the admin lists those under it. (D5)
- [x] The menu, with its entry New, and the links to smaller groups come from categories kept in the admin. (S1, S7, D4)
      The entry Sale comes with the sale prices, in plan 06.
- [x] Staff put products into collections by hand, and each collection has its page. (D4)
- [x] A new product is hidden until somebody presses "Show in the shop", and can be hidden again. (owner decision 0007)
- [x] Each card shows how many colours there are and, when it is true, "Sold out" or "New". (S8)
- [x] The product page shows the size buttons with sold-out sizes still visible, the size guide with garment measurements,
      the height of the model and the size worn, the fit in words, fabric, care and origin. (S11, S12, S13, S14, S15, D16)
- [x] The product page carries the facts for search engines: name, pictures, colours, sizes. Price and "in stock" come in
      plan 03. The list of pages names each page in each country and language, also the list pages. (S22, second part)
- [x] A hidden product is in no answer of the API to the shop from that moment on. A kept page shows it until a minute is
      over and somebody has opened it once more, and a browser that had it up to five minutes longer. (decision 0027)
- [x] The bar on top is edited in the admin, for each country. (S3)
- [x] Names and texts are written once per language; a size may have a name in each. The admin shows what is missing. (D23)
- [x] Products go out to a file and come in from one, with a price in each currency. A file with a bad row changes nothing
      and names the row. (D3)
- [x] What a rule refuses is said beside its field, in the reader's language. When somebody else saved the same thing
      meanwhile, the second save is refused, and what was typed stays on the page.
- [x] A page of a list reads only the products of that page, and the list for search engines asks one question for the
      addresses. Measured with 2,000 products, both times stand in the log beside today's 0.9 and 30 to 48 seconds.

## Slices

Each pull request from this one branch is read by somebody who did not build it. It is opened only when it is read and ready,
and merged as soon as GitHub is green, so none stays open. The owner said on 2026-12-27: "i said always merge urself".
There is one about every four slices. The step is released once, at the end.

**In every slice:** the test is seen failing first. The database tests run. `pnpm verify` is green. A screen that changes is
opened in three languages, at 390 and at 1440 pixels, and gets its picture. The builder compares `git diff --name-only
main...HEAD` with the last list of this plan. A page that says "step 2" about what was built says "today". A new screen of
the shop takes its look from [the look](../../../docs/design/README.md); where that shows nothing for it, the slice names the
real shop whose page it follows, seen that day (rule 9 of `AGENTS.md`). A push and a pull request need the owner's word
(`AGENTS.md`). For this plan the owner gave it on 2026-12-26: "merge done , next time do everything needed urself".

1. **A refusal reaches its field, and the list of sizes.** Built. Test: `apps/api/test/refusals.test.ts`.
2. **One product and its texts.** Built. Test: `D23-texts-per-language`.
3. **A real browser.** Built. Test: `apps/storefront/test/step-2.test.mjs`. It grows with each slice.
4. **Colours,** in the same save. Built. Test: `apps/api/test/save-product.test.ts`.
5. **The table of variants:** the sizes of each colour, and a code and a price for each. Built. Test: `D1-variant-table`.
6. **In the shop, or hidden.** Built. "Show in the shop" and "Hide", and the mark "no longer sold". A colour gets its address
   when its product is first shown. `fillIn()`, and so the command, shows its products. Done: "show" names what
   is missing; a hidden product is in no answer to the shop. Test: `apps/api/test/hidden-products.test.ts`.
   - **6a. A price in each currency.** Built. The countries are a list, `apps/api/src/countries.ts`: `tn`, `fr` and `gb`,
     each with its currency. A save brings a price in each currency of the list, in any order. The admin has a column for
     each, and a newly ticked size starts with the prices of the nearest size that has them. `fillIn()` gives each variant
     all of them. The index of `price` begins with variant and currency. Done: a save without the GBP price of one size, or
     with a currency that nobody knows, is refused at that field and writes nothing; two colours in five sizes that all cost
     the same need three typed prices; the list of products shows three for each variant. Test: `D1-variant-table`, changed.
   - **6b. The country first** (decision 0032). Built. Every address of the shop begins with the country, then the language.
     `/` asks for both in all three languages, and keeps a choice in one cookie. The footer leads to the same page in each
     country and language. The shop names its country in each question and gets prices in its currency; `CURRENCY` goes. The
     list for search engines names each page in each country and language, with `hreflang` and `x-default`. Done:
     `/tn/ar/products/<address>` shows dinars, `/gb/en/products/<address>` pounds; `/` guesses nothing, also for an Arabic or
     French browser; after a choice it leads there, and a link into another country does not change it; `/fr` leads to
     `/fr/fr`; `/en/products/<address>` answers 404. Tests: `S23-country-first`; S21 and S22, changed.
7. **A list reads one page.** The admin cuts the page first, then asks for its prices. The shop cuts it by country: only what
   has a price there counts. The list for search engines asks one question, `/api/shop/addresses`, which gives each address
   with the countries that sell it. Built. Done: 24 on each page although hidden products stand between them; the list of
   addresses names every shown colour once, also when there are more than 100, and none of a hidden product; both times with
   2,000 products and prices in three currencies stand in the log. Test: `apps/api/test/shop-products.test.ts`.
8. **The store of pictures,** in the API. Built. Done: an SVG, half a file, a small picture and one over 20 MB are
   refused and leave no file; the camera's notes and a picture taken away are gone from the disk. Test:
   `apps/api/test/pictures.test.ts`.
9. **Pictures in the shop.** Built. From here on a colour without a picture is not in the shop, nor in the list of addresses.
   `fillIn()` makes a plain one, and each API of a test has its own folder. Done: a phone fetches a small file and a wide
   screen a big one; the route of Next.js that makes sizes answers 404. Test: `D2-pictures-per-colour`.
10. **Pictures in the admin.** Send several, order them, write a text for each, take one away after a question. Built.
    Done: a refused file is named, the others are kept; a big one is not given up after 5 seconds. Test:
    `apps/admin/src/app/ProductPictures.test.tsx`.
11. **Stock and its history.** The module `stock`, and the pieces on the page of the product. Built. Done: a count against an
    old number is refused, and so is taking more than there is; a count that finds the number it saw writes no line and is
    not refused; the migration gives every variant that exists its line, with 0 pieces. Test: `D5-R2-stock-history`.
12. **Low stock.** A low level for each variant, and the list of those under it. Built. Done: a variant with fewer pieces
    than its level is on the list, sold-out ones first; one with level 0 never is. Test: `apps/api/test/low-stock.test.ts`.
13. **Sold-out sizes in the shop.** First a size may get a name in each language, such as "One size", which wins over its
    shared one (M, 42), field by field (0023). Then size buttons with the price of their size. `fillIn()` gives each variant
    pieces. Built. Done: a sold-out size is seen, is read out and cannot be chosen; the page is complete without a script.
    Tests: `S11-sizes`; `D23-texts-per-language`, changed.
14. **Categories in the admin:** a tree of three levels, and on the page of a product those it is in. Built. Done: a product
    answers under each of them and under those above; a circle and a fourth level are refused, also when two people move
    two categories at once. Test: `D4-categories`.
15. **List pages:** a category with its smaller groups, its cards and its next pages. Built. Done: each stands in the list
    for search engines in each country and language, and opens; an empty category is left out; page 1 has one address. Tests:
    `S22-list-of-pages`, changed; `apps/storefront/test/list-pages.test.mjs`.
16. **New, and the label of a card.** Built. Done: a product is new for 30 days after it was first shown, and "Sold out" goes
    before "New". Test: `S8-product-card`.
17. **The menu,** and the module `content`, which answers for the frame of a page. The question names the country. Built.
    Done: an entry stands there only when it leads to a product sold in that country; the home page and "not found" open
    without an API, and a home page keeps its menu when the API goes down. Test: `S1-S7-menu-from-categories`.
18. **Collections,** made by hand, each with a list page. Built. Done: one product is in two. Test: in `D4-categories`.
19. **Fit, fabric, care, origin and model,** and the fabric of a main lining: as we read the law, France and the United
    Kingdom ask for it before a purchase (Regulation (EU) 1007/2011, articles 11 and 16). Built. Done: the shares of each
    fabric make 100; a fact that is missing is not mentioned. Test: `S13-S14-S15-product-facts`.
20. **Size guides:** a table of measures for each size, and a product names one. Built. Done: the page shows it in
    centimetres and says that it measures the garment. Test: `S12-D16-size-guide`.
21. **Facts for search engines.** Built. Done: every address in them opens. Test: `S22-product-facts`; that no price stands
    there yet is a case of `apps/storefront/test/product-page.test.mjs`.
22. **The bar on top,** one for each country with a text in each language, because delivery and returns differ. Built. Done:
    a new text is there after a minute and one more visit; an empty one takes the bar away. Test: `S3-bar-on-top`.
23. **Products go out to a file,** a row per variant, with `price_TND`, `_EUR`, `_GBP`, `pieces` and an empty `pieces_new`.
    Built. Done: a spreadsheet shows the Arabic, and no text runs as a formula. Test: `apps/api/test/export.test.ts`.
24. **Products come in from a file** with these columns. Built. It first says what would change, then saves. For each product
    it puts the values of the file over what is there now, and saves through the function of the form, with the version read.
    A colour, a variant or a column that the file does not name stays as it is. Pieces change only through `pieces_new`,
    while `pieces` still holds (reason `imported`). Done: an export that comes back unchanged changes nothing; a variant that
    lacks a price in a currency is named by its row; the time for 10,000 rows is in the log. Test: `D3-import-export`.
25. **The step's test, whole.** The browser test does all that the first line of "Done means" names. Built. Then an agent
    that had read none of the admin's code did it alone, in 19 minutes. What stopped it is repaired; the rest is ticket 007.

## Not in this plan

- Promised pieces, and a size that is chosen on a card (S9): plan 03.
- Search, filters, sorting by price, sale prices, looks, and a menu or a home page made by hand: plan 06.
- Sign-in. The admin stays on one machine until plan 07.
- Deleting a product, a colour, a variant, a category or a collection. It is hidden, no longer sold, or empty.
- Who made a garment: plan 07. A price from a later day on: plan 06. Inches and feet: not in version 1.
- Another main language. It stays English, and each variant has a price in each currency (6a).

## Open points

1. **Who tries the step's test?** No person before `v0.3.0`: owner decision
   [0009](../../../docs/client-decisions/0009-home-first-and-who-tries-the-shop.md).

Q3 and Q4 are built as owner decision 0007 says: men and women are categories that staff make, one place holds all pieces.
Both are data, so another answer changes no code. The rest is settled in decisions 0028 to 0030.

## Docs that change

- What stands there as step 2 becomes today, and the countries come in: `docs/architecture/order-and-stock.md`,
  `docs/architecture/data-model.md`, `docs/architecture/backend-design.md`, `docs/architecture/admin-design.md`,
  `docs/architecture/storefront-design.md` and `docs/architecture/c4-model.md`.
- `docs/adr/README.md` and five new records in `docs/adr/`: where pictures live (0028), what a refusal says (0029), lists,
  menu and bar (0030), a real browser in the tests (0031), the three countries (0032).
- Owner decision 0008 and `docs/client-decisions/0009-home-first-and-who-tries-the-shop.md`, with what they change in
  `docs/requirements.md`, `docs/open-questions.md`, `work/ROADMAP.md`, `work/HANDOFF.md`, `docs/conventions/languages.md`,
  `docs/design/README.md` (rule 5), `apps/api/src/modules/pricing/README.md` and the state lines of the older records.
- `docs/conventions/testing.md`: the browser test. `docs/how-to/add-a-part.md`: a page of the admin without an entry in the
  menu. `docs/design/screens.md`: each new screen, with its picture. `docs/devops-ci-note.md`: browser, pictures, uploads.
- `docs/reference/env.md`, `docs/reference/problem-codes.md`, `docs/reference/docs-sources.md`: settings, codes, packages.
- `docs/README.md`, `GLOSSARY.md`, `README.md` and `AGENTS.md`: the new words, and what the shop can do.
- What each can do today, and its rules: `apps/api/README.md`, `apps/api/AGENTS.md`, `apps/storefront/README.md`,
  `apps/storefront/AGENTS.md`, `apps/admin/README.md`, `apps/admin/AGENTS.md`, `apps/api/src/modules/catalogue/README.md`,
  `apps/api/src/modules/stock/README.md` and `apps/api/src/modules/content/README.md`.

## Risks

- **A photograph is bigger than the API takes.** The limit hangs on the kind of file: 20 MB for a picture and for a CSV
  file, 1 MB for all the rest. The admin gives up after 5 seconds today; for these two it waits 60.
- **A file from outside is not what it says it is.** What cannot be read as a picture is refused; a bad row stops an import.
- **The stock and its history drift apart.** One statement changes both, and the test of D5 and R2 adds up and compares.
- **Two people save at the same moment.** The database refuses the second one, and decision 0029 says what then happens.
- **A product without a name in the main language breaks every list it stands in.** It cannot be saved, and must stay so.
- **A product with one price only is missing in the other countries.** The admin shows the empty field; a save asks for it.
- **The frame of every page asks the API from slice 17 on,** and the build has none. Record 0030 says what then happens.
- **Each page is kept nine times,** once for each country and language. The first visitor after a release sees a home page
  without a menu, so whoever puts a version online opens the nine home pages once. Plan 07 has to know that.
- **The browser test cannot show that the API lets a page change data:** its tool answers that (tried). An API test does.
- **The shop front's tests get slow or unsteady:** a database, an API and a shop for each file. The list below has a reserve.
- **The disk fills:** about 4 MB for each photograph, and nine times as many kept pages. Plan 07 looks at it and the backup.
- **S1, D5 and R2 look finished too early:** Sale comes with plan 06, promised pieces with plan 03. The needs say so.
- **A setting of the checks changes that is not on the list below.** Then the builder stops and asks.

## Tests and settings that change

- **The three countries and the names of sizes** changed this list after the approval above. The owner's yes to that, on
  2026-12-27: "make sure all what fable recomend to be done" (owner decision
  [0008](../../../docs/client-decisions/0008-three-countries.md)).
- **Four more tests** came onto this list on 2026-12-30: `D4-categories`, `D2-pictures-per-colour`, `S11-sizes`, `guard`. The
  owner's word that day, to the open questions: "others ask fable to recomend for u" (owner decision 0009). Fable read the
  tests and the new code, and recommended the four lines under "Changed".
- Packages: `sharp` 0.35.6 in the API, which reads photographs and makes the small sizes (slice 8), and `playwright-core`
  1.66.1 in the shop front, for tests only, which drives the browser of the machine (slice 3). Neither has an install script.
- Asked here, so that no slice has to stop:
  - `apps/storefront/next.config.ts` gets the block `images`: Next.js writes the four addresses of a picture and makes no
    sizes itself (slice 9).
  - Settings with a default come: `PICTURES_DIR` of the API (8), `SHOP_URL` of the shop front (21). `CURRENCY` goes (6b).
  - `.gitignore` gets the pictures on a laptop, `apps/api/pictures` (8). This plan accepts the records 0028 to 0031.
- Stays as it is, tried where it was in doubt: the test of D22, `apps/api/test/schema-files.test.ts`, the settings of lint,
  format, tests and TypeScript, `knip.json`, `pnpm-workspace.yaml`, `apps/admin/vite.config.ts` and `scripts/` but one test.
- New, in the API (`D23-texts-per-language` and `D1-variant-table` are built, in slices 2 and 5):
  - `D5-R2-stock-history`: "the stock of a variant at a place is the sum of its history, and each line has a reason".
  - `D4-categories`: "a product answers under each category and collection it was put in, and under the categories above".
  - `D3-import-export`: "a file with one bad row changes nothing and names the row".
- New, in the shop front:
  - `S23-country-first`: "the buyer chooses the country first, each country shows prices in its currency, and a choice is
    kept while a link changes nothing".
  - `D2-pictures-per-colour`: "a picture added to one colour shows under that colour and not under another".
  - `S11-sizes`: "a sold-out size is shown and cannot be chosen".
  - `S8-product-card`: "a card shows the colours and the label of its product".
  - `S1-S7-menu-from-categories`: "the menu shows person, then type, and New; a list page links to its smaller groups".
  - `S13-S14-S15-product-facts`: "the page shows the model, the fit, the fabric, the care and the origin".
  - `S12-D16-size-guide`: "the size guide shows the garment measurements of this product".
  - `S22-product-facts`: "the product page carries name, pictures, colours and sizes for search engines; a hidden product
    has no page and is not in the list of pages".
  - `S3-bar-on-top`: "the bar shows the text set in the admin".
- Goes away: `apps/storefront/test/list-of-pages.test.mjs` (slice 7). It proves that the list for search engines asks for
  page after page and names no address twice. From then on it asks once.
- Changed:
  - `apps/api/test/acceptance/D1-variant-table.test.ts` (6a): from one price for each variant to one in each currency.
  - `apps/api/test/acceptance/R1-variant-is-sold.test.ts` and `apps/api/test/acceptance/R4-whole-coins.test.ts`: the same in
    the answers of the admin (6a), and the country in each question to the shop (6b). What they prove stays.
  - `apps/api/test/acceptance/D23-texts-per-language.test.ts`: it writes a price in each currency (6a), and its question to
    the shop names the country (6b). What it proves stays. The other tests of the API that ask the shop's routes do so too:
    `fill-in`, `pricing`, `save-product` and `shop-products`. In slice 13 it gets a case for the names of sizes.
  - `apps/storefront/test/acceptance/S21-three-languages.test.mjs` (6b): from the language to the country at the front of
    each address, from a `/` that leads to the browser's language to one that asks, and without the header `Link`.
  - `apps/storefront/test/acceptance/S22-list-of-pages.test.mjs`: from the home page and the products in each language to
    each page in each country and language (6b), then to New, the categories and the collections as well (slices 15, 16 and
    18). It still compares the whole list, exactly.
  - `apps/api/test/acceptance/D4-categories.test.ts` (15, 18): it asks the shop's route for a category, because the function
    inside the API that it called has moved, and it gets a case for collections. What it proves stays.
  - `apps/storefront/test/acceptance/D2-pictures-per-colour.test.mjs` (15, 16, 18): the answer of `/api/shop/addresses` has
    four lists where it had one, and the list for search engines is read with each of the nine that it now names. What it
    proves stays.
  - `apps/storefront/test/acceptance/S11-sizes.test.mjs` (15): it looks for each page in the list for search engines of its
    own country and language, because the one list became nine. What it proves stays.
  - `scripts/test/guard.test.mjs`: a call refused only after the 5 seconds goes out once more, but not in the test of them.
  - `apps/storefront/test/step-2.test.mjs`: its label "Price (EUR) M" (6a), its addresses (6b), as in the tests beside it.
  - Only if it is needed, with a line in the log: `.github/workflows/verify.yml`, from no browser of our own to one step that
    fetches one, when the browser on GitHub's machine does not do; and `apps/storefront/package.json`, the script `test`,
    from as many test files at once as the machine allows to a fixed number, when they get unsteady.

## Log

One line for each entry, at most 125 characters, the date first. What a slice decided stands on the page of its part.

- 2026-12-24 to 27: written, then corrected after plan 11, owner decision 0007, the code of plan 01 and one more reader.
- 2026-12-27, slice 1: an answer from before a save can bring the old list back onto the page.
- 2026-12-27, slice 2: a save runs at the usual level. Only the sizes, and the tree of slice 14, ask for the strictest.
- 2026-12-27, slice 3: the tests of the fronts copy one built database. The version of Prisma also decides what is in it.
- 2026-12-27, slice 4: the database gives rows in the order they were made. To test an order, write the oldest last.
- 2026-12-27, slice 5: two products with the same codes in another order lock each other. `save()` does the loser again.
- 2026-12-27, repairs: two saves sent at once do not meet by themselves. A test holds the rows until both have read.
- 2026-12-27, the owner asked for both: every form asks before typed work is lost, and a price of 0 is refused.
- 2026-12-27, slice 6: "show" and "hide" are `PUT`. Any web page may send a `POST` without a body, a `PUT` only our admin.
- 2026-12-27, owner decision 0008: three countries. 6a and 6b stand before 7, so that no slice gets another number.
- 2026-12-28, slice 8: one picture is made at a time. A surprise: `sharp` as it comes refuses photographs of some phones.
- 2026-12-28, slice 14: each save of a category locks their table first. Two moves, each right alone, could make a circle.
- 2026-12-28, 6a: a price in each currency. A newly ticked size begins with the prices of the nearest one of the product.
- 2026-12-28, 6b: Next.js asks itself in a circle under `127.0.0.1` and answers 500. Start the shop on `localhost`.
- 2026-12-28, three readers of 6 to 14: a photograph is opened once, five may wait, "Show" names the version it opened.
- 2026-12-28, slice 11: one statement changes the pieces and their history. A key hint would have sent a form half typed.
- 2026-12-28, slice 19: a save that leaves out the facts is refused. The names of fibres and countries stand in the code.
- 2026-12-28, slice 20: measures in whole millimetres. The shop shows only the product's sizes, opened without a script.
- 2026-12-28, slice 7: 2,000 products, a busy laptop: a page of the shop 0.3 to 0.6 s, the list for search engines 3.4 s.
- 2026-12-28, slice 13: the shop learns only "sold out". A size chosen before the script came kept the wrong price.
- 2026-12-28, slice 10: files go one after the other. The order and texts of pictures go with the save of the product.
- 2026-12-28, slice 12: only what is for sale in the shop can be low. New products start at 0 and would hide the rest.
- 2026-12-28, slice 9: a colour needs a picture to be in the shop. Products from before have none: fill in again, or 10.
- 2026-12-28, readers of 7 to 13, 19, 20: small repairs. The shop lists what was first shown last at the top, unsaid in 7.
- 2026-12-28, slice 21: a kept page takes whole addresses from `SHOP_URL`; the list, never kept, from the question.
- 2026-12-28, slice 23: Excel turns the size 10-12 into a day. A `'` in front keeps it, and the import takes it away.
- 2026-12-29, slice 15: all pages in one list were 44 MB, and 50 is the most. Nine lists now, each above its own pages.
- 2026-12-29, slice 17: a home page asks the API once, a category twice. Opening the menu loads 11 pages ahead: 22.
- 2026-12-29, slice 18: the admin shows a collection's address: no page of the shop leads there before plan 06.
- 2026-12-30, slice 22: one row, one version, nine texts. 100 letters stand on two lines of a phone in French (measured).
- 2026-12-30, slice 24: 12,000 rows with each product changed take 41 s. All of them new: 227 s, so those come in parts.
- 2026-12-30, slice 25: staff to buyer in one browser test, 21 s, file no slower. "Saved." got a ground of its own.
- 2026-12-30, slices 15 to 18: three tests of needs follow the nine lists and the category's route. None proves less.
- 2026-12-30, an agent as first user was stopped by 0 pieces received, where pieces are typed, and no sizes yet.

## Proof

On 2026-12-30, every check of `pnpm verify` on what became `d9fe4eb`: green. API `Tests  715 passed (715)`, of them
`database tests: 598 of 598 passed`; admin `Tests  918 passed (918)`; shop front `pass 122`, scripts `pass 2138`, `fail 0`.
The step's test is `apps/storefront/test/step-2.test.mjs`. No person has tried the admin (owner decision 0009).
