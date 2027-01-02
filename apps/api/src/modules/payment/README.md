# Payment

## Purpose

Owns the ways to pay and what is to be paid for each order, and begins every purchase, because only it knows how it is paid.

## What others may use

- `./payment.module.ts`: the module, for `imports`.
- `./payment.service.ts`: `sendEmail` does the job `send-order-email`, for the list of work (`src/jobs.ts`).
- `POST /api/shop/{shop}/orders`: buys the bag of this browser in one country. The same key again gives the same order.
- `POST /api/admin/{shop}/orders/money-received` and `…/money-taken-back`: for 1 to 100 orders, as the other acts of staff.

## Rules for this part

- **Payment uses order, never the other way round** ([decision 0012](../../../../../docs/adr/0012-payments.md)). It tells
  `order` one thing about the way: whether somebody has to confirm the order by phone. Yes for cash.
- Which ways a country has stands in `src/countries.ts`: cash in Tunisia, none in France and the United Kingdom until plan 04.
  So these two have no checkout.
- **The body of a purchase is checked for its country,** because Tunisia needs a phone number and the other two a postcode
  (`addressNeeds` in `src/countries.ts`). `checkedBody` does it in the route, so that all that is missing or wrong is named in
  one answer. For `phone`, `addressLine2` and `postcode`, `null` or an empty text says that there is none; a field that is left
  out was forgotten. The other fields take no `null`. The contract knows one body for all countries.
- **What is typed is one line, and short:** e-mail 254 signs, name, both lines and town 100, phone 30, postcode 12. No line
  break and no other control sign. Every alphabet, apostrophes, a plus and spaces pass. Signs that nobody sees are taken out
  of the e-mail address and the phone before they are checked: a phone copies them along. In a name and an address line they
  stay. An e-mail address has one `@`, and no space, comma or semicolon: so it is never a list. Whether a place or a mailbox
  exists, nobody checks.
- **An order, its payment and the job of its e-mail are one transaction,** and this module opens it. It also begins the job,
  because the e-mail says how one pays: `sendEmail`.
- **A payment waits for its money, and staff say that it came.** `order` takes the order and says whether that can be, then
  this module writes the payment, in one transaction: the two never say different things. A mistake is taken back in the
  same way, and both lines stay in the history. It moves no delivery (need R6).
- Every way to pay is cash today, so staff can always take money back. With the second way (plan 04) `order-state.ts` has to
  hear which orders are paid otherwise.
- The answer says `no-store`, a refusal too. The key, the cookie and all that was typed stand in no log.
- A purchase needs no check against a form of another page: the whole API refuses what a form can send.

## Check

`pnpm --filter @ziwishop/api exec vitest run order purchase.test R3 R5 D6-R6 B9`

## What can fail

- **`unknown` at `/wayToPay`**: one cannot pay so in this country.
- **`/problems/wrong-value` (400)**: a value is missing, too long or not well formed. Each is named at its field, such as
  `/phone`.
- Everything else that a purchase or an act of staff is refused with comes from [order](../order/README.md).
