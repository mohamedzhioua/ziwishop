# Pricing

## Purpose

Owns the prices: what each variant costs at a given moment, in the currency that is asked for.

## What others may use

- `./pricing.module.ts`: the module, for `imports`.
- `./pricing.service.ts`: `setPrices` writes new prices, `changePrices` only those that differ from what holds now,
  `pricesAt` says what variants cost in a currency at a moment, and `currency` is the one that prices are written in.
- `./money.ts`: `Money`, an amount with its currency, as the contract shows it.

## Rules for this part

- A price is never changed and never deleted. A new one is a new row, with the moment from which it holds. A form that sends
  the price that holds already writes none.
- The smallest price is one coin of the smallest kind: 0.01 EUR, or 0.001 TND. One rule says so for the form and for the
  command that fills in products: `price` in `src/check-values.ts`. A price of 0 from before is still read, and its product
  can be saved once the price is corrected.
- The row with the latest start that has begun counts. Of two with the same start, the one written last.
- The moment is a value that the caller gives. No code here asks the clock.
- It knows a variant by its id only, and never looks into the catalogue.

## Check

`pnpm --filter @ziwishop/api exec vitest run pricing save-product R4`

## What can fail

- **"a price must be in EUR"**: the price has another currency than the setting `CURRENCY`. Nothing is written.
- **"a price must be a whole number of the smallest coin and at least 1"**: the command that fills in products was given
  another one, such as 0. Nothing is written.
- **A variant is not in the shop of a country**: no price of it in that country's currency has begun.
- **`CURRENCY` is changed while there are prices**: the old rows stay, and their countries still show them. The admin shows
  no price until a variant gets one in the new currency.
