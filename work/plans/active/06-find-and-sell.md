# 06: Find and sell

Approved:

Needs: S1, S2, S4, S5, S6, S10, S17, S18, S20, B6, B7, D12, D13, D15, D16, D20, D23

Branch:

Nothing here is built before the owner's yes stands in `Approved:`.

- **Step:** 6 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 03. Q1 is answered (owner decision 0008, decision 0032)
- **Rests on:** decisions 0004, 0009 and 0018, and 0022, 0023, 0025 and 0032

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

Buyers find what fits them, and the shop can run offers: search, filters, sale prices, discount codes, looks, and a home
page that staff edit.

## Done means

- [ ] **The step's test:** with the size filter on M, the list shows only products that have an M in stock in at least one colour. A product whose last M is sold leaves the list. (S4)
- [ ] Search finds a product by name, type, colour and fabric, in the language of the page. It forgives a small typing mistake and offers a next step when it finds nothing. (S2)
- [ ] Filters for size, colour, fit, price and fabric. The price is in the currency of the page. (S4) Sort by recommended, newest and price. (S5) The number of products is shown. (S6)
- [ ] A sale price stands beside the old price. The lowest price of the last 30 days stands beside each sale price, in every country, in its currency, taken from the prices that are kept since plan 01. As we read it, France asks for it, and one rule is simpler. (S10, D13)
- [ ] A sale price is kept for each currency, as a price is. A discount of a fixed amount is in one currency and works in the countries of that currency. Percentage and free-delivery discounts work everywhere. (D12, D13)
- [ ] A price that starts on a later day starts at midnight in its country. (D13)
- [ ] The menu has the entry Sale beside New, and it leads to the products with a sale price. (S1)
- [ ] Discount codes in the admin: percent, amount, free delivery, with dates and limits. A code cannot be used past its limit, also when two buyers use the last one at the same moment. (B6, D12)
- [ ] 10% for the first e-mail sign-up, as one code per address. (B7)
- [ ] Looks are made by hand in the admin and shown on the product page, with similar products under them. (S17, S18, D16)
- [ ] A wishlist, kept on the device, without an account. (S20)
- [ ] Pictures of the home page, menus and simple pages are edited in the admin, once per language, the same in every country. (D15, D23)
- [ ] One search everywhere in the admin, with Ctrl+K: orders, products, customers. (D20)

## Slices

1. Search in PostgreSQL, behind one small interface, in three languages.
2. Filters, sort and the number of products, with the in-stock test first. A record says whether a filter may read the tables of several modules in one query (decision 0025).
3. Sale prices and lists of them, and Sale in the menu. A price can start on a later day, so the list of countries gets a time zone for each country. The history of prices is there since plan 01, and this slice only reads it.
4. Discount codes, and the code of the first sign-up. A code fills in the discount that each line of an order has since plan 03.
5. Looks and similar products.
6. The wishlist.
7. Content: home page, menus, pages. If nobody has named the numbers of Reports by then, its entry leaves the menu of the admin.
8. The search of the admin.

## Not in this plan

- Buyer reviews, a tool that recommends a size, recently viewed, gift cards: the "Next" and "Later" lists.
- A separate search engine: only when PostgreSQL proves too weak, as a decision of its own.
- The page Reports of the admin: nobody has said what it shows (question Q17). Slice 7 takes it out of the menu.

## Open points

1. **How are "similar products" chosen?** Suggested: same category and fit, in stock, newest first. No learning system.
2. **Does the first sign-up need a newsletter tool?** Suggested: no. The address is kept with its consent, and the tool is chosen when the first newsletter is planned.
3. **How does the filter know that "navy" is blue?** Suggested: each colour of a product also names one of a short shared list.
4. **How is a sale price kept?** Suggested: as a row of its own for each currency, with a start and an end. The price of a moment is the sale price that runs, otherwise the normal one. Nothing is overwritten, so the lowest price of the last 30 days can be read.

## Docs that change

- `docs/architecture/backend-design.md` and `docs/architecture/data-model.md`: what stands there as step 6 becomes today.
- `docs/adr/`: a new record on filters that read several tables.
- `docs/reference/problem-codes.md`: the new errors.
- `docs/design/screens.md`: each new screen, with its picture.
- `apps/api/README.md`, `apps/storefront/README.md` and `apps/admin/README.md`: what each can do today.

## Risks

- **A filter is slow.** It needs the size from one module, the free pieces from another and the price from a third. Slice 2 measures it with a few thousand products before it decides (decision 0025).
- **The search of PostgreSQL is too weak,** above all in Arabic. The test of S2 searches in each language, with a wrong letter. When it cannot pass, a search engine behind the same interface is a decision of its own (decision 0004).
- **Two buyers use the last code at the same moment.** One statement with a condition, as for the last piece. `B6-D12-discount-code` proves it.
- **The old price beside a sale price is not the true one.** It is read from the prices, which are never overwritten (decision 0022).

## Tests and settings that change

- New, in the API:
  - `S4-S5-S6-filter-in-stock`: "a filter on M shows only products with an M in stock, sorted and counted".
  - `S2-search`: "a word with one wrong letter finds the product, in each language".
  - `S10-D13-sale-price`: "the old price and the lowest price of 30 days come from the history".
  - `B6-D12-discount-code`: "two buyers and one last code: one of them gets it".
  - `B7-first-sign-up`: "one address gets one code".
- New, in the shop front:
  - `S1-sale-in-the-menu`: "the menu has Sale beside New, and it leads to the products with a sale price".
  - `S17-S18-looks`: "the page shows the look made by hand, then similar products".
  - `S20-wishlist`: "a piece stays on the list after the page is opened again".
- New, in the admin:
  - `D15-D23-content`: "a page is edited once per language".
  - `D16-looks`: "a look holds the products that were put in it".
  - `D20-search-everywhere`: "Ctrl+K finds an order, a product and a customer".
- Changed: none.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form, with three languages.
- 2026-12-26, from the review in plan 11: Sale in the menu (S1) comes here; the history of prices is kept since plan 01; it waits for Q1; Reports waits for Q17; and the risks. After two readers: open points 3 and 4.
- 2026-12-26, owner decision 0007: Reports leaves the menu when nobody has named its numbers.
- 2026-12-27, owner decision 0008, three countries: a sale price for each currency, and the lowest price of the last 30 days in every country. A price from a later day on comes here from plan 02, and starts at midnight in its country.

## Proof

_The command that shows it works, and the line it printed._
