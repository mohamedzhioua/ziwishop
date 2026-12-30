# Payment

## Purpose

Owns the ways to pay and what is to be paid for each order, and begins every purchase, because only it knows how it is paid.

## What others may use

- `./payment.module.ts`: the module, for `imports`.
- `POST /api/shop/orders`: buys the bag of this browser in one country. The same key again gives the same order.

## Rules for this part

- **Payment uses order, never the other way round** ([decision 0012](../../../../../docs/adr/0012-payments.md)). It tells
  `order` one thing about the way: whether somebody has to confirm the order by phone. Yes for cash.
- Which ways a country has stands in `src/countries.ts`: cash in Tunisia, none in France and the United Kingdom until plan 04.
  So these two have no checkout.
- **An order and its payment are one transaction,** and this module opens it.
- A payment waits for its money. Nobody says yet that it came: that is slice 14 of plan 03.
- The answer says `no-store`, a refusal too. The key and the cookie stand in no log.
- A purchase needs no check against a form of another page: the whole API refuses what a form can send.

## Check

`pnpm --filter @ziwishop/api exec vitest run order.test R3 R5`

## What can fail

- **`unknown` at `/wayToPay`**: one cannot pay so in this country.
- Everything else that a purchase is refused with comes from [order](../order/README.md).
