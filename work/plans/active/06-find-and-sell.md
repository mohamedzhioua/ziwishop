# 06. Find and sell

- **Step:** 6 of the roadmap
- **Approved:** <!-- the owner writes his name and the date here. An agent never fills this line. -->
- **Needs first:** plan 03 done
- **Covers:** S2, S4, S5, S6, S10, S17, S18, S20; B6, B7; D12, D13, D15, D16 (looks), D20

## Goal

Buyers find what fits them, and the shop can run offers: search, filters, sale prices, discount codes, looks and
a home page that staff edit.

## Done means

- [ ] **The step's test:** with the size filter set to M, the list shows only products that have a size M in stock in at least one colour. A product whose M sells out leaves the list.
- [ ] Search finds a product by name, type, colour and fabric, forgives a small typing mistake, and offers a next step when nothing is found.
- [ ] Filters: size, colour, fit, price, fabric. Sort: recommended, newest, price. The number of products is shown.
- [ ] A sale price shows with the old price beside it. If the first country is in the EU, the lowest price of the last 30 days is shown too, taken from the price history.
- [ ] Discount codes in the admin: percent, amount, free delivery, with dates and limits. A code cannot be used past its limit, also when two buyers use the last one at the same moment.
- [ ] 10% for the first e-mail sign-up, as one code per address.
- [ ] Looks made by hand in the admin and shown on the product page ("shop the look"); similar products under it.
- [ ] Wishlist, kept on the device with no account.
- [ ] Home page pictures, menus and simple pages edited in the admin.
- [ ] Search everywhere in the admin with Ctrl+K: orders, products, customers.

## Slices

1. Search in PostgreSQL behind an interface.
2. Filters, sort and the count, with the in-stock test first.
3. Sale prices, price lists and the price history.
4. Discount codes and the first-sign-up code.
5. Looks and similar products.
6. Wishlist.
7. Content: home page, menus, pages.
8. The admin's Ctrl+K search.

## Not in this plan

Buyer reviews, a size recommendation tool, recently viewed, gift cards (Next and Later lists). A separate search
engine: only if PostgreSQL search proves too weak, as its own decision.

## Open points

1. **How are "similar products" chosen?** Suggested: same category and fit, in stock, newest first. No learning system.
2. **Does the first-sign-up discount need a newsletter tool?** Suggested: no; the address is saved with its consent, and the tool is chosen when the first newsletter is planned.
