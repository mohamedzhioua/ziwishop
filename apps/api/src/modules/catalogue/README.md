# Catalogue

## Purpose

Owns the products with their colours, sizes, variants and texts, and shows them to the shop and to the admin.

## What others may use

- `./catalogue.module.ts`: the module, for `imports`.
- `./catalogue.service.ts`: `addProduct` and `addSizes` write inside the transaction of the caller, `newProduct`,
  `saveProduct` and `saveSizes` in one of their own. `shopList`, `shopProduct`, `adminList`, `adminProduct` and
  `sizeList` read.

## Rules for this part

- Every product and every colour has a name in the main language (`src/languages.ts`). An empty text counts as missing.
- A name that staff write has a letter or a digit in it, in each language. An address is made of them.
- A new product needs its name in the main language and nothing else. It has no colour yet, so the shop does not show it.
- A save of a product carries all of it, each text in all three languages. What is left out is refused, never emptied or
  deleted. So it names each colour that is stored once: one that is missing, there twice, unknown or of another product is
  refused at `/colours` with `changed`. A colour without an id is new.
- A product has a version. A save sends back the one that was opened, and before anything else one statement compares and
  raises it. When somebody else saved this product meanwhile, the save is refused at `/version` with `changed`, and nothing
  is written. A save of another product is never in its way.
- The colours of a product stand in the order of the last save, by their `place`. Those from before it was there all have 0,
  and then the oldest comes first.
- The address of a colour is made once, from the names in the main language, in `address.ts`. It does not follow a new name.
  Only `addProduct` makes one today. A colour that staff add has none.
- The shop shows a colour that has an address, and a price today for one of its variants. It shows a product that has such a
  colour. The admin sees everything.
- The list of sizes is always sent whole, and has no version, so its save asks for the strictest level of PostgreSQL. A size
  that is missing in it was added by somebody else meanwhile: the save is refused, and nothing is deleted. When two people
  rename or sort one after the other, the last save wins. Two sizes never have the same name.
- A price is asked from `pricing`, never read from its table.
- A list first reads the ids of every product and the prices of today, then only the products of its page. Measured on a
  laptop with 2,000 products (30,000 variants, 90,000 prices): 0.9 seconds for the shop's list, 0.01 for one product.

## Check

`pnpm --filter @ziwishop/api exec vitest run product sizes refusals fill-in D23`

## What can fail

- **404, or not in the list of the shop, for a colour that the admin shows**: it has no address yet, or none of its variants
  has a price that has begun.
- **"needs a name in the main language"**: the text in that language is missing. Nothing is written.
- **"no size ... in the list of sizes"**: the size has to be in the shared list first.
