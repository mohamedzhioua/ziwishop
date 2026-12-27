# 02: Products and stock

Approved:

Needs: S1, S3, S7, S8, S11, S12, S13, S14, S15, S22, D1, D2, D3, D4, D5, D16, D23, R2

Branch:

Nothing here is built before the owner fills `Approved:`.

- **Step:** 2 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 01, and the part on stock of a page on orders and stock (to come, in `docs/architecture/`)
- **Rests on:** decisions 0009 and 0018, and 0022, 0023 and 0025

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

Staff run the catalogue themselves: products with colours and sizes, pictures per colour, stock with its history,
categories and size guides, each text in three languages. The shop shows them the way the shops we studied do.

## Done means

- [ ] **The step's test:** a person who is not a developer adds a real product in the admin (texts, fabric, care, origin, fit, two colours with pictures, sizes, prices, stock) and sees it in the shop, with no help and no database tool. A browser test does the same.
- [ ] Sizes and colours are edited in one table with price and code per variant. Two variants cannot share a code. (D1)
- [ ] Each colour has its own pictures, and the shop shows those of the chosen colour. (D2)
- [ ] Every change of stock is in the history with its reason, per variant and place. Each line has room for who did it, empty until plan 07. The stock shown is the sum of the history. (D5, R2)
- [ ] A variant has a low level, and the admin lists the variants under it. (D5)
- [ ] The menu, with its entry New, and the links to smaller groups come from categories kept in the admin. (S1, S7, D4) The entry Sale comes with the sale prices, in plan 06.
- [ ] A new product is hidden until somebody presses "Show in the shop". (owner decision 0007)
- [ ] Each card shows its colours and a label. (S8)
- [ ] The product page shows the size buttons with sold-out sizes still visible, the size guide with garment measurements, the height of the model and the size worn, the fit in words, fabric, care and origin. (S11, S12, S13, S14, S15, D16)
- [ ] The product page carries the facts of the product for search engines: name, pictures, colours, sizes. Price and "in stock" come in plan 03. A hidden product has no page, no facts and no place in the list of pages. The list pages of the menu join the list of pages. (S22, second part)
- [ ] The bar on top is edited in the admin. (S3)
- [ ] Names and texts are written once per language, and the admin shows which ones are missing. (D23)
- [ ] Products go out to a file and come in from one. A file with a bad row changes nothing and names the row. (D3)

## Slices

1. Product, colour and size in the admin, with the variant table and the texts in three languages. The API's CORS answers learn the methods that change data: today they allow only GET, HEAD and POST.
2. Pictures per colour: upload, order, a text for each. Where pictures are stored is a decision record.
3. Stock per variant and place: set, correct, history, low level.
4. Categories and collections; the menu and the list pages made from them.
5. The full product page in the shop, with the facts for search engines (S22).
6. Size guides, model, fit, fabric, care, origin.
7. The bar on top.
8. Import and export.

## Not in this plan

- Promised pieces: they need the bag, plan 03.
- Search, filters, sale prices, looks: plan 06.
- Sign-in. The admin stays on one machine until plan 07.
- Who made a garment, with an address: a duty in the EU only, so it waits for question Q1.

## Open points

1. **Q3, men, women or both? And Q4, a physical shop?** Built as both, as two entries of the menu, and with one place that holds all pieces (owner decision 0007). Both are data, so another answer changes no code.
2. **What does the shop show when a text is missing in one language?** Settled by decision 0023: the text in the main language, today English, and the admin marks the product as "Arabic missing" until somebody writes it.
3. **Where do pictures live?** Suggested: on the owner's server, in a folder that is part of the nightly backup, behind one small interface, so that they can move to a storage service later.
4. **Who writes the Arabic and the French of real products?** The owner names a person. Agents only draft.
5. **What does the button "Show in the shop" ask for?** Suggested: a name in the main language, an address and a price.
6. **How are fit, fabric, care and origin kept?** Suggested: fit from a short list, fabric as a material and its share, because the filter reads it, care as a text in three languages, origin as a country.
7. **Where does a size guide hang?** Suggested: on a category, and a product may name another one. The height of the model and the size worn stand with the pictures of a colour.
8. **A price from a day on: midnight of which country?** Suggested: that of the first country. It is decided with the form in which staff type the day.

## Docs that change

- `docs/architecture/backend-design.md`, `docs/architecture/data-model.md` and `docs/architecture/c4-model.md`: what stands there as step 2 becomes today, and the place of the pictures is no longer a suggestion.
- `docs/adr/`: a new record says where pictures are kept.
- `docs/conventions/testing.md`: the browser test tool.
- `docs/reference/env.md`, `docs/reference/problem-codes.md` and `docs/reference/docs-sources.md`: the new settings, errors and packages.
- `docs/devops-ci-note.md`: the browser on GitHub, and the pictures in the backup.
- `docs/design/screens.md`: each new screen, with its picture.
- `apps/api/README.md`, `apps/storefront/README.md` and `apps/admin/README.md`: what each can do today.

## Risks

- **A photograph is bigger than the API takes.** Today it refuses everything over 1 MB, with a 413. The one route for pictures gets a higher limit, all others keep theirs.
- **A file from outside is not what it says it is.** What the package for pictures cannot read is refused, and an import with one bad row changes nothing.
- **The stock and its history drift apart.** Both change in one transaction (decision 0022), and the test of D5 and R2 compares them.
- **A refusal does not reach the form.** Today a rule of a module ends as a plain error, and a code that is taken as an error of PostgreSQL: through a route both are a 500 that names no field. Slice 1 decides how a refusal reaches its field, and adds a code for "taken". The checker names a field of a body `variants/1/price` today; the contract promises `/variants/1/price` ([decision 0024](../../../docs/adr/0024-rules-of-the-contract.md)).
- **Two people save at the same moment.** Both can find the same address free, or the same size missing. The database refuses the second one. That must become the next free address, not a 500.
- **One product without a name in the main language breaks every list it stands in,** and the list for search engines with it. Such a product cannot be saved today. It must stay so when texts can be edited.
- **A hidden product can still be opened for some minutes.** The server keeps its page for one, and a browser that opened it or loaded it ahead keeps it for five more ([decision 0027](../../../docs/adr/0027-how-long-a-shop-page-is-kept.md)). "A hidden product has no page" holds after that. Slice 5 chooses whether the browser's time gets shorter (`staleTimes` in `apps/storefront/next.config.ts`).
- **The list for search engines gets too slow.** It asks for page after page of 100 products, and each of these pages reads all prices. Measured with 2,000 products and 90,000 prices: 30 to 48 seconds, and one question over 3 seconds makes the whole list an error. It needs a question of its own that gives only the addresses on sale, and the list pages of slice 4 must not read the way the list does today.
- **The two pages that a script draws are proven by their status only:** "not found", and "we cannot show this page right now" with its button. The browser test of this plan opens both and presses the button.
- **S1 looks finished too early.** Its row says step 2, so the index calls it built after this plan, although Sale is missing until plan 06. The sentence under the list of needs says so.

## Tests and settings that change

- Packages: one to read and resize pictures, and the browser test tool. Both are named here, with their versions, before the slice that adds them.
- New, in the API:
  - `D1-variant-table`: "two variants of one shop cannot share a code".
  - `D3-import-export`: "a file with one bad row changes nothing and names the row".
  - `D4-categories`: "a product shows under each category it was put in".
  - `D5-R2-stock-history`: "the stock of a variant at a place is the sum of its history, and each line has a reason".
  - `D23-texts-per-language`: "a product and a category answer with the texts of the language asked for".
- New, in the shop front:
  - `S22-product-facts`: "the product page carries name, pictures, colours and sizes for search engines, without price and stock; a hidden product has no page and is not in the list of pages".
  - `S1-S7-menu-from-categories`: "the menu shows person, then type, with New, and a list page links to its smaller groups".
  - `S3-bar-on-top`: "the bar shows the text set in the admin".
  - `S8-product-card`: "a card shows the colours and the label of its product".
  - `S11-sizes`: "a sold-out size is shown and cannot be chosen".
  - `S12-D16-size-guide`: "the size guide shows the garment measurements of this product".
  - `S13-S14-S15-product-facts`: "the page shows the model, the fit, the fabric, the care and the origin".
- New, in the admin:
  - `D2-pictures-per-colour`: "a picture added to one colour does not show under another".
- Changed:
  - `.github/workflows/verify.yml`: from no browser to the browser of the test tool.
  - `scripts/map.mjs` and `scripts/test/map.test.mjs`: from the test commands of today to the browser test tool as well. The rule "a test counts only when the test command of its app runs it" does not know that tool yet.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form, with three languages.
- 2026-12-26, from the review in plan 11: the menu has New here and gets Sale in plan 06; a product can be hidden (Q12); room for a name in the history of stock; the risks; and the settings that a browser test changes. After two readers: open points 6 to 8.
- 2026-12-26, owner decision 0007: Q12 is answered, Q3 and Q4 are built as suggested, and the facts for search engines (S22) come here.

## Proof

_The command that shows it works, and the line it printed._
