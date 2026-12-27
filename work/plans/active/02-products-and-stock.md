# 02: Products and stock

Approved: the owner, 2026-12-26, in the chat: "do everyhting recomended by fable at max effort". This was the answer to the question whether plans 01 to 07 may be built, each after Fable has reviewed it. On 2026-12-27 the owner put another reader in that seat: "use opus 5.5 at max effort instead of fable". That reader went through this plan the same day and recommends it with the corrections that are in it.

Needs: S1, S3, S7, S8, S11, S12, S13, S14, S15, S22, D1, D2, D3, D4, D5, D16, D23, R2

Branch: 02-products-and-stock

- **Step:** 2 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 01, in `main`
- **Builds from:** [orders and stock](../../../docs/architecture/order-and-stock.md),
  [what the database keeps](../../../docs/architecture/data-model.md), and the pages on
  [the API](../../../docs/architecture/backend-design.md), [the admin](../../../docs/architecture/admin-design.md) and
  [the shop front](../../../docs/architecture/storefront-design.md). What is marked "step 2" there was decided before the
  approval
- **Rests on:** decisions 0009, 0018, 0022 to 0025 and 0027, and four new ones: 0028 to 0031

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

Staff run the catalogue themselves: products with colours and sizes, pictures per colour, stock with its history,
categories and size guides, each text in three languages. The shop shows them the way the shops we studied do.

## Done means

- [ ] **The step's test:** a person who is not a developer adds a real product in the admin (texts, fabric, care, origin,
      fit, two colours with pictures, sizes, prices, stock), presses "Show in the shop" and sees it in the shop, with no help
      and no database tool. A browser test does the same.
- [ ] Sizes and colours are edited in one table with price and code per variant. Two variants cannot share a code. A
      variant that is no longer sold leaves the shop and is not deleted. (D1)
- [ ] Each colour has its own pictures, in an order and each with a text, and the shop shows those of the chosen colour.
      (D2)
- [ ] Every change of stock is in the history with its reason, per variant and place. Each line has room for who did it,
      empty until plan 07. The stock shown is the sum of the history. (D5, R2) Promised pieces come with plan 03.
- [ ] Each variant has a low level at its place, and the admin lists those under it. (D5)
- [ ] The menu, with its entry New, and the links to smaller groups come from categories kept in the admin. (S1, S7, D4)
      The entry Sale comes with the sale prices, in plan 06.
- [ ] Staff put products into collections by hand, and each collection has its page. (D4)
- [ ] A new product is hidden until somebody presses "Show in the shop", and can be hidden again. (owner decision 0007)
- [ ] Each card shows how many colours there are and, when it is true, "Sold out" or "New". (S8)
- [ ] The product page shows the size buttons with sold-out sizes still visible, the size guide with garment measurements,
      the height of the model and the size worn, the fit in words, fabric, care and origin. (S11, S12, S13, S14, S15, D16)
- [ ] The product page carries the facts of the product for search engines: name, pictures, colours, sizes. Price and "in
      stock" come in plan 03. The list pages join the list of pages. (S22, second part)
- [ ] A hidden product is in no answer of the API to the shop from that moment on. A page that was kept shows it until a
      minute is over and somebody has opened that page once more, and a browser that had it for up to five minutes longer.
      (decision 0027)
- [ ] The bar on top is edited in the admin. (S3)
- [ ] Names and texts are written once per language, and the admin shows which ones are missing. (D23)
- [ ] Products go out to a file and come in from one. A file with a bad row changes nothing and names the row. (D3)
- [ ] What a rule refuses is said beside its field, in the reader's language. When somebody else saved the same thing
      meanwhile, the second save is refused, and what was typed stays on the page.
- [ ] A page of a list reads only the products of that page, and the list for search engines asks one question for the
      addresses. Measured with 2,000 products, both times stand in the log beside today's 0.9 and 30 to 48 seconds.

## Slices

Each pull request from this one branch is read by somebody who did not build it. It is opened only when it is read and ready,
and merged as soon as GitHub is green, so none stays open. The owner said on 2026-12-27: "i said always merge urself".
Number 3 brought slices 1 to 3, and the next one brings 4 and 5 with their repairs. Then there is one about every four
slices: after 9, 13, 17, 21 and 25. The step is released once, at the end.

**In every slice:** the test is seen failing first. The database tests run. `pnpm verify` is green. A screen that changes
is opened in three languages, at 390 and at 1440 pixels, and gets its picture. The builder compares
`git diff --name-only main...HEAD` with the last list of this plan. A page that says "step 2" about what was built says
"today". A new screen of the shop takes its look from [the look](../../../docs/design/README.md); where that shows nothing
for it, the slice names the real shop whose page it follows, seen that day (rule 9 of `AGENTS.md`). A push and a pull request
need the owner's word (`AGENTS.md`, "Ask first"). For the work of this plan the owner gave it on 2026-12-26: "merge done , next
time do everything needed urself".

1. **A refusal reaches its field, and the list of sizes.** The first form of the admin: the shared sizes and their order.
   A rule that refuses leaves as `/problems/refused`, with the list of fields. A browser may now send `PUT` and `DELETE`.
   Done: a name that is taken is named at its field, also when two people save it at the same moment. A value in a body
   is named by its JSON Pointer, `/variants/3/price`, with `~0` and `~1`: until slice 1 the first `/` was missing. A text
   with a zero byte is refused as `not-valid`, not as a 500. Test: `apps/api/test/refusals.test.ts`.
2. **One product and its texts.** Its page in the admin: name and description in three languages, the bar to save, what is
   missing. Done: a new product is kept with its name alone; the second of two saves is refused. Test:
   `D23-texts-per-language`.
3. **A real browser.** The browser test of this step begins. Done: a product typed in the admin stands in its list; "not
   found" and "we cannot show this page right now" are read, and "Try again" works. `startApi()` copies a database that
   the migrations built once, as the tests of the API do. Then a pull request brings
   slices 1 to 3 into `main`, so that GitHub shows now whether its browser does. Test:
   `apps/storefront/test/step-2.test.mjs`. It grows with each slice.
4. **Colours,** in the same save: their names in three languages and their order. Done: a colour that is missing in a save
   is refused, never deleted. Test: `apps/api/test/save-product.test.ts`.
5. **The table of variants:** the sizes of each colour, and a code and a price for each variant. Done: 59,90 and 19.990
   become whole coins; only a new price writes a row; every code that is taken is named, not only the first. Test:
   `D1-variant-table`.
6. **In the shop, or hidden.** "Show in the shop" and "Hide", and the mark "no longer sold". A colour gets its address
   when its product is first shown. `fillIn()`, and so the command, shows its products: the tests of R1 and R4 stay as
   they are. Done: "show" names what is missing; a hidden product is in no answer to the shop. Test:
   `apps/api/test/hidden-products.test.ts`.
7. **A list reads one page.** The shop and the admin cut the page first, then ask for its prices. The list for search
   engines asks one question of its own, which gives only the addresses. Done: 24 on each page although hidden products
   stand between them; the list of addresses names every shown colour once, also when there are more than 100, and
   none of a hidden product; both times with 2,000 products stand in the log. Test: `apps/api/test/shop-products.test.ts`.
8. **The store of pictures,** in the API. Done: an SVG, half a file, a small picture and one over 20 MB are refused and
   leave no file; the notes of the camera are gone; a picture that was taken away is gone from the disk. Test:
   `apps/api/test/pictures.test.ts`.
9. **Pictures in the shop.** From here on a colour without a picture is not in the shop, nor in the list of addresses.
   `fillIn()` makes a plain one, and the helpers that start an API for a test give it a folder of pictures of its own.
   Done: a phone fetches a small file and a wide screen a big one; the route of Next.js that makes sizes answers 404.
   Test: `D2-pictures-per-colour`.
10. **Pictures in the admin.** Send several, order them, write a text for each, take one away after a question. Done: a
    file that is refused is named, and the others are kept; a big file is not given up after 5 seconds. Test:
    `apps/admin/src/app/ProductPictures.test.tsx`.
11. **Stock and its history.** The module `stock`, and the pieces on the page of the product. Done: a count against an old
    number is refused, and so is taking more than there is; a count that finds the number it saw writes no line and is
    not refused; the migration gives every variant that exists its line, with 0 pieces. Test: `D5-R2-stock-history`.
12. **Low stock.** A low level for each variant, and the list of those under it. Done: a variant with fewer pieces than
    its level is on the list, sold-out ones first; one with level 0 never is. Test: `apps/api/test/low-stock.test.ts`.
13. **Sold-out sizes in the shop.** Size buttons that show the price of their size. `fillIn()` gives each variant pieces.
    Done: a sold-out size is seen, is read out and cannot be chosen; the page is complete without a script. Test:
    `S11-sizes`.
14. **Categories in the admin:** a tree of three levels, and on the page of a product those it is in. Done: a product
    answers under each of them and under those above; a circle and a fourth level are refused, also when two people move
    two categories at once. Test: `D4-categories`.
15. **List pages:** a category with its smaller groups, its cards and its next pages. Done: each of them stands in the
    list for search engines and opens; an empty category does not stand there; page 1 has one address only; an address
    with a zero byte answers 404, as a colour's does. Tests: `S22-list-of-pages`, changed, and
    `apps/storefront/test/list-pages.test.mjs`.
16. **New, and the label of a card.** Done: a product is new for 30 days after it was first shown, and "Sold out" goes
    before "New". Test: `S8-product-card`.
17. **The menu,** and the module `content`, which answers for the frame of a page. Done: an entry stands there only when
    it leads to a product; the home page and "not found" open without an API, and a home page that has its menu keeps it
    when the API goes down. Test: `S1-S7-menu-from-categories`.
18. **Collections,** made by hand, each with a list page. Done: one product is in two of them. Test: `D4-categories` gets
    this case.
19. **Fit, fabric, care, origin and model.** Done: the shares of a fabric make 100; a fact that is missing is not
    mentioned. Test: `S13-S14-S15-product-facts`.
20. **Size guides:** a table of measures for each size, and a product names one. Done: the page shows it in centimetres
    and says that it measures the garment. Test: `S12-D16-size-guide`.
21. **Facts for search engines.** Done: every address in them opens. Test: `S22-product-facts`; that no price stands there
    yet is a case of `apps/storefront/test/product-page.test.mjs`.
22. **The bar on top.** Done: a new text is there after a minute and one more visit; an empty one takes the bar away.
    Test: `S3-bar-on-top`.
23. **Products go out to a file,** one row for each variant, with `pieces` and an empty `pieces_new`. Done: a spreadsheet
    shows the Arabic, and a text that looks like a formula does not run. Test: `apps/api/test/export.test.ts`.
24. **Products come in from a file.** First it says what would change, then it saves. For each product it reads the
    product as it is now, puts the values of the file over it, and saves it through the function of the form, with the
    version it read. A colour, a variant or a column that the file does not name stays as it is. Pieces change only
    through `pieces_new`, and only while `pieces` still holds (reason `imported`). Done: an exported file that comes back
    unchanged changes nothing; the time for 10,000 rows stands in the log. Test: `D3-import-export`.
25. **The step's test, whole.** The browser test does all that the first line of "Done means" names. Then the person of
    open point 1 does it alone, and somebody writes down where they stop. What stopped them is repaired when it is part of
    this plan; anything else becomes a ticket.

## Not in this plan

- Promised pieces, and a size that is chosen on a card (S9): plan 03.
- Search, filters, sorting by price, sale prices, looks, and a menu or a home page made by hand: plan 06.
- Sign-in. The admin stays on one machine until plan 07.
- Deleting a product, a colour, a variant, a category or a collection. It is hidden, no longer sold, or empty.
- **What waits for question Q1,** the first country: who made a garment, with an address (a duty in the EU only); a price
  from a later day on, because somebody has to say whose midnight counts; inches and feet; the fabric of a lining; what
  the bar says about delivery and returns. Until then the main language is English and the currency EUR. Another main
  language then asks for a name on each product, and another currency for a price on each variant.

## Open points

1. **Who tries the step's test?** The owner names a person who is not a developer and has not seen the admin. Until then
   every slice is built; only the sitting in slice 25 waits.

Q3 and Q4 are built as owner decision 0007 says: men and women are categories that staff make, and one place holds all
pieces. Both are data, so another answer changes no code.

What the first version of this plan left open is settled: where pictures live (0028), what "Show in the shop" asks for and
where a size guide hangs (the page on the database), how fit, fabric, care and origin are kept (the same page), two people
who save at once (0029), and how long a browser may keep a page (0030).

## Docs that change

- `docs/architecture/order-and-stock.md`, `docs/architecture/data-model.md`, `docs/architecture/backend-design.md`,
  `docs/architecture/admin-design.md`, `docs/architecture/storefront-design.md` and `docs/architecture/c4-model.md`: what
  stands there as step 2 becomes today.
- `docs/adr/README.md` and four new records in `docs/adr/`: where pictures live (0028), what a refusal says (0029), lists,
  menu and bar (0030), a real browser in the tests (0031).
- `docs/conventions/testing.md`: the browser test. `docs/how-to/add-a-part.md`: a page of the admin that has no entry in
  the menu.
- `docs/reference/env.md`, `docs/reference/problem-codes.md` and `docs/reference/docs-sources.md`: the new settings, the
  new error with its codes, the new packages.
- `docs/devops-ci-note.md`: the browser on GitHub, the pictures in the backup, big uploads through nginx, and who opens
  the home pages after a release.
- `docs/design/screens.md`: each new screen, with its picture.
- `docs/requirements.md`: a sentence under two lists, because the promised pieces of D5 and R2 come with step 3.
- `docs/README.md`: it leads to the page on orders and stock. `GLOSSARY.md`: the new words, such as low level. `README.md`
  and `AGENTS.md`: products can be changed.
- `apps/api/README.md`, `apps/api/AGENTS.md`, `apps/storefront/README.md`, `apps/storefront/AGENTS.md`,
  `apps/admin/README.md` and `apps/admin/AGENTS.md`: what each can do today, and the rules that are new.
- `apps/api/src/modules/catalogue/README.md`, and the pages of the two new modules: `apps/api/src/modules/stock/README.md`
  and `apps/api/src/modules/content/README.md`.

## Risks

- **A photograph is bigger than the API takes.** Today it refuses everything over 1 MB. The limit hangs on the kind of
  file: 20 MB for a picture, 5 MB for a CSV file, 1 MB for all the rest. The admin gives up after 5 seconds today; for
  these two it waits 60.
- **A file from outside is not what it says it is.** What the package for pictures cannot read is refused, and an import
  with one bad row changes nothing.
- **The stock and its history drift apart.** One statement changes both, and the test of D5 and R2 adds up and compares.
- **Two people save at the same moment.** The database refuses the second one. The whole save is then done again, at most
  three times: a code is named as taken, and an address gets the next free number. Never a 500.
- **One product without a name in the main language breaks every list it stands in,** and the list for search engines with
  it. Such a product cannot be saved today. It must stay so when texts can be edited.
- **The frame of every page asks the API from slice 17 on.** The build has none, and two tests of S21 have none. Record
  0030 says what then happens, and its test stops the API twice.
- **The first visitor after a release sees a home page without a menu.** Whoever puts a version online opens the three
  home pages once. Plan 07 has to know that.
- **The browser test does not show that the API lets a page change data:** its tool answers that question of the browser
  itself (tried). A test of the API shows it.
- **The tests of the shop front get slow or unsteady.** Each file starts a database, an API and a shop. The list below has
  a reserve for that.
- **The disk fills.** The photograph that was sent is kept, about 4 MB each. Plan 07 looks at the disk and at the backup.
- **S1, D5 and R2 look finished too early.** The index calls them built after this plan, although Sale comes with plan 06
  and promised pieces with plan 03. The sentences under the lists of needs say so.
- **A setting of the checks changes that is not on the list below.** Then the builder stops and asks.

## Tests and settings that change

- Packages: `sharp` 0.35.6 in the API, which reads photographs and makes the small sizes (slice 8), and `playwright-core`
  1.66.1 in the shop front, for tests only, which drives the browser of the machine (slice 3). Neither has an install
  script. Each version is read again on the day it is added.
- Asked here, so that no slice has to stop:
  - `apps/storefront/next.config.ts` gets the block `images`: Next.js writes the four addresses of a picture and makes no
    sizes itself (slice 9).
  - Two settings with a default: `PICTURES_DIR` of the API (slice 8) and `SHOP_URL` of the shop front (slice 21).
  - `.gitignore` gets the folder of the pictures on a laptop, `apps/api/pictures` (slice 8).
  - The records 0028 to 0031 are accepted with this plan.
- Stays as it is, tried where it was in doubt: the tests of R1, R4, S21 and D22, `apps/api/test/schema-files.test.ts`,
  `knip.json`, `pnpm-workspace.yaml`, `apps/admin/vite.config.ts` and everything in `scripts/`.
- New, in the API:
  - `D23-texts-per-language`: "a product and its colours answer with the texts of the language asked for, and the admin
    gets all three".
  - `D1-variant-table`: "two variants of one shop cannot share a code, and the refusal names the field".
  - `D5-R2-stock-history`: "the stock of a variant at a place is the sum of its history, and each line has a reason".
  - `D4-categories`: "a product answers under each category and each collection it was put in, and under the categories
    above".
  - `D3-import-export`: "a file with one bad row changes nothing and names the row".
- New, in the shop front:
  - `D2-pictures-per-colour`: "a picture added to one colour shows under that colour and not under another".
  - `S11-sizes`: "a sold-out size is shown and cannot be chosen".
  - `S8-product-card`: "a card shows the colours and the label of its product".
  - `S1-S7-menu-from-categories`: "the menu shows person, then type, with New, and a list page links to its smaller
    groups".
  - `S13-S14-S15-product-facts`: "the page shows the model, the fit, the fabric, the care and the origin".
  - `S12-D16-size-guide`: "the size guide shows the garment measurements of this product".
  - `S22-product-facts`: "the product page carries name, pictures, colours and sizes for search engines; a hidden product
    has no page and is not in the list of pages".
  - `S3-bar-on-top`: "the bar shows the text set in the admin".
- Goes away: `apps/storefront/test/list-of-pages.test.mjs` (slice 7). It proves that the list for search engines asks for
  page after page and names no address twice. From then on it asks once.
- Changed:
  - `apps/storefront/test/acceptance/S22-list-of-pages.test.mjs`: from the home page and the products to New, the
    categories and the collections as well (slices 15, 16 and 18). It still compares the whole list, exactly.
  - Only if it is needed, with a line in the log: `.github/workflows/verify.yml`, from no browser of our own to one step
    that fetches one, when the browser on GitHub's machine does not do.
  - Only if it is needed, with a line in the log: `apps/storefront/package.json`, the script `test`, from as many test
    files at once as the machine allows to a fixed number, when they get unsteady.

## Log

One line for each slice, two at most. What a slice decided stands on the page of its part, and in its commit.

- 2026-12-24: written with the foundation. The same day put into the new form, with three languages.
- 2026-12-26, from the review in plan 11 and owner decision 0007: the menu has New here and gets Sale in plan 06; a product
  can be hidden (Q12); Q3 and Q4 are built as suggested; the facts for search engines (S22) come here.
- 2026-12-27, read against the code of plan 01: 25 small slices for the 8 big ones. The list pages come after the pictures,
  the facts for search engines after what they name. A price from a later day on leaves this plan.
- 2026-12-27, from the review before the approval (Opus 5.5, in Fable's seat): build it, with twelve corrections that are in
  this text.
- 2026-12-27, slice 1: the form and the refusal at its field. A surprise: an answer from before a save brought the old list
  back onto the page.
- 2026-12-27, slice 2: a save runs at the usual level of PostgreSQL, because at the strictest one saves of different products
  refused each other. Only rows that no version covers ask for the strictest: the sizes, and the tree in slice 14.
- 2026-12-27, slice 3: the browser test passes in Chrome and in Edge. The tests of the fronts copy one built database that
  stays on the server. A surprise: the contract and the version of Prisma decide what is in it, not the migrations alone.
- 2026-12-27, slice 4: a colour that staff add has no address and no size yet, so the shop leaves it out. A surprise: the
  database gives rows in the order they were made, so a test of the old order proved nothing until it wrote the oldest last.
- 2026-12-27, slice 5: a text that is no price goes out as "no price", so one answer names every value that is not well
  formed. A surprise: two products with the same two codes in another order lock each other. `save()` does the loser again.
- 2026-12-27, repairs after two readers of slices 1 to 5: each size has a version, and a save writes its codes in one order.
  A surprise: two saves that a test sends at once do not meet by themselves. It has to hold the rows until both have read.
- 2026-12-27, no slice, the owner asked for both: every form asks before typed work is lost, and a price of 0 is refused.
  Whoever leaves while a save is on its way waits for its answer. Only when it is not kept are they asked.

## Proof

_The command that shows it works, and the line it printed._
