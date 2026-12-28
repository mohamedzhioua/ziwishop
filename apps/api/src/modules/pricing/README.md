# Pricing

## Purpose

Owns the prices: what each variant costs at a given moment, in each currency of the countries that the shop sells in.

## What others may use

- `./pricing.module.ts`: the module, for `imports`.
- `./pricing.service.ts`: `setPrices` writes new prices, `changePrices` only those that differ from what holds now.
  `pricesAt` says what variants cost at a moment in one currency, and `pricesInEachCurrency` what they cost in every one.
  `variantsWithPrice` is for a list that is cut into pages by it: a part of a question to the database, the ids of the variants
  that have a price at a moment in one currency. The catalogue writes `variant.id in (...)` around it.
- `./money.ts`: `Money`, an amount with its currency, as the contract shows it.

## Rules for this part

- A variant has a price of its own in each currency (`src/currencies.ts`). Staff type every one: none is worked out from
  another, and a new price in one currency writes nothing in the others.
- A price is never changed and never deleted. A new one is a new row, with the moment from which it holds. A form that sends
  the price that holds already writes none.
- The smallest price is one coin of the smallest kind: 0.01 EUR, or 0.001 TND. The largest is 2,147,483,647 of them: that is
  2,147,483.647 TND. One rule says so for the form and for the command that fills in products: `price` in
  `src/check-values.ts`. A price of 0 from before is still read, and its product can be saved once the price is corrected.
- In each currency the row with the latest start that has begun counts. Of two with the same start, the one written last.
- The moment is a value that the caller gives. No code here asks the clock.
- It knows a variant by its id only, and never looks into the catalogue.
- Nobody else names the table of the prices, also not in a question that goes across both: that part is written here.

## Check

`pnpm --filter @ziwishop/api exec vitest run pricing save-product R4`

## What can fail

- **"a price must be a whole number of the smallest coin and at least 1, in TND, EUR, GBP"**: the command that fills in
  products was given another one, such as 0, or one in a currency that no country of the shop has. Nothing is written.
- **A variant is not in the shop of a country**: no price of it in that country's currency has begun. The admin says
  "No price" there, and the next save of its product asks for one.
