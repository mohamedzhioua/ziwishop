# 02. Products and stock

- **Step:** 2 of the roadmap
- **Approved:** <!-- the owner writes his name and the date here. An agent never fills this line. -->
- **Needs first:** plan 01 done. Answers that help: Q3 (men, women or both), Q5 (Arabic)
- **Covers:** S1, S3, S7, S8, S11 to S15; D1 to D5, D16 (size guides); rules R1, R2

## Goal

Staff run the catalogue themselves: products with colours and sizes, pictures per colour, stock with its history,
categories and size guides. The shop shows them the way the shops we studied do.

## Done means

- [ ] **The step's test:** a person who is not a developer adds a real product in the admin (name, description, fabric, care, origin, fit, two colours with pictures, sizes, prices, stock) and sees it in the shop, with no help and no database tool. Recorded as a browser test that does the same.
- [ ] Sizes and colours are edited in one table with price and SKU per variant; two variants cannot share a SKU.
- [ ] Each colour has its own pictures; the shop shows the pictures of the chosen colour.
- [ ] Every stock change is in the history with its reason; the stock shown equals the sum of the history.
- [ ] A low level per variant; the admin lists variants under it.
- [ ] The menu (person, then type, with New and Sale) and the links to smaller groups come from categories kept in the admin.
- [ ] The product page shows size buttons with sold-out sizes still visible, the size guide with garment measurements, the model's height and size worn, the fit in words, fabric, care and origin.
- [ ] The bar on top is edited in the admin.
- [ ] Import and export of products as a file; an import with a bad row changes nothing and names the row.

## Slices

1. Product, colour and size editing in the admin, with the variant table.
2. Pictures per colour: upload, order, alt text. Where pictures are stored is decided here, as a decision record.
3. Stock per variant and place: set, correct, history, low level.
4. Categories and collections; the shop menu and listing pages from them.
5. The full product page in the shop.
6. Size guides, model details, fit, fabric, care, origin.
7. The announcement bar.
8. Import and export.

## Not in this plan

Promised stock (it needs the bag: step 3). Search and filters (step 6). Sale prices (step 6). Looks (step 6).

## Open points

1. **Q3, men, women or both?** Suggested: both, as two entries of the menu; the menu is data either way.
2. **Q5, Arabic?** Suggested: not in Version 1. If yes, every screen of this plan is built for both directions from its first slice, and names and descriptions get a field per language.
3. **Where do pictures live?** Suggested: decided in slice 2 between the server's disk behind the CDN and an object store, when the host is known (Q8).
