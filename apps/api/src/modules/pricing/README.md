# Pricing

## Purpose

Owns the prices: what each variant costs at a given moment, in each currency of the countries that the shop sells in. Owns
what each country asks for a delivery and a return.

## What others may use

- `./pricing.module.ts`: the module, for `imports`.
- `./pricing.service.ts`: `setPrices` writes new prices, `changePrices` only those that differ from what holds now.
  `pricesAt` says what variants cost at a moment in one currency, and `pricesInEachCurrency` what they cost in every one.
  `variantsWithPrice` is for a list that is cut into pages by it: a part of a question to the database, the ids of the variants
  that have a price at a moment in one currency. The catalogue writes `variant.id in (...)` around it.
- `./country-rules.service.ts`: `ruleOf` says what a country asks, or null while staff have not said so. `./country-rule.ts`
  has its form, `deliveryOf`: what the delivery of pieces for so much costs, `deliveryToShow`: what a page says of it before
  anything is in a bag, and `blocksOf`: why nobody can buy in a country.
- `GET /api/admin/{shop}/countries`: every country with its rule, beside its currency, its tax rate and its ways to pay,
  which stand in `src/countries.ts`. `PUT /api/admin/{shop}/countries/{country}` saves the rule of one.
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

### What a country asks

- **One row for each country** (`CountryRule`): the delivery, the amount from which it costs nothing, and the days and the
  fee of a return. Only the second may be empty. Staff type them, and no migration and no code brings any.
- **No row, no checkout. `blocksOf` is the one place that says why nobody can buy in a country:** `no-delivery` without a
  row, `no-way-to-pay` while `src/countries.ts` has none. Empty: one can. The bag says it to the buyer, and
  `GET /api/admin/{shop}/countries` to staff (`noCheckout`), so no page works it out by itself.
- **`deliveryOf` is the one place that says when the delivery costs nothing:** from the amount itself on. One coin below it
  costs. It is compared with what the pieces cost together, without those that cannot be bought. 0 means always free, and
  null never. Left out it is refused: somebody forgot it.
- **A page never has to know that.** `deliveryToShow` asks `deliveryOf` for a delivery of nothing. When that is 0, every
  delivery is free, and it names no amount to reach.
- Every amount is in the currency of the country, from 0 on. A return has 1 to 365 days: an order keeps them for good, so a
  slip of the finger is stopped here.
- **It has a version, as every form.** The first save sends `null`: there was none. When two send the first one, the second
  is told `changed`.
- A new rule holds from the next question on. An order has its own copy, and a checkout that is open is refused at its
  purchase (`changed` at `/seen`).

## Check

`pnpm --filter @ziwishop/api exec vitest run pricing save-product R4 country-rules before-buying B5`

## What can fail

- **`changed` at `/version`**: somebody else has saved what this country asks since it was opened. Open it again.
- **`unknown` at `/delivery/currency`**: the amount is not in the currency of this country.
- **"a price must be a whole number of the smallest coin and at least 1, in TND, EUR, GBP"**: the command that fills in
  products was given another one, such as 0, or one in a currency that no country of the shop has. Nothing is written.
- **A variant is not in the shop of a country**: no price of it in that country's currency has begun. The admin says
  "No price" there, and the next save of its product asks for one.
