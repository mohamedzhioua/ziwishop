# Catalogue

## Purpose

Owns the products with their colours, sizes, variants and texts, and shows them to the shop and to the admin.

## What others may use

- `./catalogue.module.ts`: the module, for `imports`.
- `./catalogue.service.ts`: `addProduct` and `addSizes` write inside the transaction of the caller, `saveSizes` in one of its
  own. `shopList`, `shopProduct`, `adminList` and `sizeList` read.

## Rules for this part

- Every product and every colour has a name in the main language (`src/languages.ts`). An empty text counts as missing.
- The address of a colour is made once, from the names in the main language, in `address.ts`. It does not follow a new name.
- The shop sees only what has a price today. The admin sees everything.
- The list of sizes is always sent whole, and has no version. A size that is missing in it was added by somebody else
  meanwhile: the save is refused, and nothing is deleted. When two people rename or sort one after the other, the last save
  wins. Two sizes never have the same name.
- A price is asked from `pricing`, never read from its table.
- A list first reads the ids of every product and the prices of today, then only the products of its page. Measured on a
  laptop with 2,000 products (30,000 variants, 90,000 prices): 0.9 seconds for the shop's list, 0.01 for one product.

## Check

`pnpm --filter @ziwishop/api exec vitest run products sizes refusals fill-in`

## What can fail

- **404 for a product that the admin shows**: none of the variants in this colour has a price that has begun.
- **"needs a name in the main language"**: the text in that language is missing. Nothing is written.
- **"no size ... in the list of sizes"**: the size has to be in the shared list first.
