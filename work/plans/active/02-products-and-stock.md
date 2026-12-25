# 02: Products and stock

Approved:

Needs: S1, S3, S7, S8, S11, S12, S13, S14, S15, D1, D2, D3, D4, D5, D16, D23, R2

Branch:

Nothing here is built before the owner fills `Approved:`.

- **Step:** 2 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 01, and the answers to questions Q3 (men, women or both) and Q4 (a physical shop)
- **Rests on:** decisions 0009 and 0018

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

Staff run the catalogue themselves: products with colours and sizes, pictures per colour, stock with its history,
categories and size guides, each text in three languages. The shop shows them the way the shops we studied do.

## Done means

- [ ] **The step's test:** a person who is not a developer adds a real product in the admin (texts, fabric, care, origin, fit, two colours with pictures, sizes, prices, stock) and sees it in the shop, with no help and no database tool. A browser test does the same.
- [ ] Sizes and colours are edited in one table with price and code per variant. Two variants cannot share a code. (D1)
- [ ] Each colour has its own pictures, and the shop shows those of the chosen colour. (D2)
- [ ] Every change of stock is in the history with its reason, per variant and place. The stock shown is the sum of the history. (D5, R2)
- [ ] A variant has a low level, and the admin lists the variants under it. (D5)
- [ ] The menu and the links to smaller groups come from categories kept in the admin. (S1, S7, D4)
- [ ] Each card shows its colours and a label. (S8)
- [ ] The product page shows the size buttons with sold-out sizes still visible, the size guide with garment measurements, the height of the model and the size worn, the fit in words, fabric, care and origin. (S11, S12, S13, S14, S15, D16)
- [ ] The bar on top is edited in the admin. (S3)
- [ ] Names and texts are written once per language, and the admin shows which ones are missing. (D23)
- [ ] Products go out to a file and come in from one. A file with a bad row changes nothing and names the row. (D3)

## Slices

1. Product, colour and size in the admin, with the variant table and the texts in three languages. The API's CORS answers learn the methods that change data: today they allow only GET, HEAD and POST.
2. Pictures per colour: upload, order, a text for each. Where pictures are stored is a decision record.
3. Stock per variant and place: set, correct, history, low level.
4. Categories and collections; the menu and the list pages made from them.
5. The full product page in the shop.
6. Size guides, model, fit, fabric, care, origin.
7. The bar on top.
8. Import and export.

## Not in this plan

- Promised pieces: they need the bag, plan 03.
- Search, filters, sale prices, looks: plan 06.
- Sign-in. The admin stays on one machine until plan 07.

## Open points

1. **Q3, men, women or both?** Suggested: both, as two entries of the menu. The menu is data either way.
2. **What does the shop show when a text is missing in one language?** Suggested: the English text, and the admin marks the product as "Arabic missing" until somebody writes it.
3. **Where do pictures live?** Suggested: on the owner's server, in a folder that is part of the nightly backup, behind one small interface, so that they can move to a storage service later.
4. **Who writes the Arabic and the French of real products?** The owner names a person. Agents only draft.

## Tests and settings that change

- Packages: one to read and resize pictures, and the browser test tool. Both are named here, with their versions, before the slice that adds them.
- New, in the API:
  - `D1-variant-table`: "two variants of one shop cannot share a code".
  - `D3-import-export`: "a file with one bad row changes nothing and names the row".
  - `D4-categories`: "a product shows under each category it was put in".
  - `D5-R2-stock-history`: "the stock of a variant at a place is the sum of its history, and each line has a reason".
  - `D23-texts-per-language`: "a product and a category answer with the texts of the language asked for".
- New, in the shop front:
  - `S1-S7-menu-from-categories`: "the menu shows person, then type, with New and Sale, and a list page links to its smaller groups".
  - `S3-bar-on-top`: "the bar shows the text set in the admin".
  - `S8-product-card`: "a card shows the colours and the label of its product".
  - `S11-sizes`: "a sold-out size is shown and cannot be chosen".
  - `S12-D16-size-guide`: "the size guide shows the garment measurements of this product".
  - `S13-S14-S15-product-facts`: "the page shows the model, the fit, the fabric, the care and the origin".
- New, in the admin:
  - `D2-pictures-per-colour`: "a picture added to one colour does not show under another".
- Changed: none.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form, with three languages.

## Proof

_The command that shows it works, and the line it printed._
