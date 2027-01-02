# Content

## Purpose

Owns the bar on top, and answers for what stands around every page of the shop: today that bar and the menu.

## What others may use

- `./content.module.ts`: the module, for `imports`. No other module uses anything of it.
- `GET /api/shop/{shop}/frame`: the frame of a page for one country, in one language.
- `GET /api/admin/{shop}/bar` and `PUT /api/admin/{shop}/bar`: the bar with all its texts, and its save.

## Rules for this part

- **One question brings the whole frame,** because every page of the shop asks it
  ([decision 0030](../../../../../docs/adr/0030-lists-menu-and-bar.md)).
- **The menu is made from the categories:** New, then the first two levels of their tree, in the order of staff. It has no
  table of its own. A third level is on the page of the category above it.
- **An entry stands there only when it leads to a product that the country sells.** The product may stand further down: one
  that is only in "Summer dresses" brings "Women" and "Dresses" into the menu too. `hasNew` says the same of New.
- It asks the catalogue for both, and never reads its tables. What is sold in a country, and what is new, is said there.
- **The bar has a text for each country in each language,** because delivery and returns differ from one country to the next.
  All of them are one thing with one version: one row in `bar`, which came with its migration. A save carries every text. One
  that is left out is refused, an empty one is allowed.
- **An empty text falls back to the one in the main language,** as every text does
  ([decision 0023](../../../../../docs/adr/0023-texts-and-addresses-in-three-languages.md)). What it promises holds for the
  whole country, so in another language it is better than none, and the page marks its language. It never falls back to the
  text of another country: that would promise something else. The main one may be empty here, unlike a name: then a language
  without a text has no bar.
- **A text has at most 100 letters** (`LONGEST_BAR`), so that it stands on two lines of a phone 390 pixels wide. Measured on
  2026-12-30 in the typeface of the shop, with 180 rows of French sentences: 105 letters of the widest one fit. In English
  107 do, in Arabic 124. A text in capitals, or a phone of 360 pixels, can need a third line.

## Check

`pnpm --filter @ziwishop/api exec vitest run frame bar.test`

## What can fail

- **A category is missing in the menu:** none of its products is in the shop of that country, or it stands on the third
  level. The page of a product in the admin says what a colour still needs.
- **A new category or a new text of the bar is not there yet:** the shop keeps a page for a minute. Wait, then open the page
  twice.
- **The bar shows English in Arabic or French:** the text in that language is empty. To take the bar away from a country,
  empty all its texts.
