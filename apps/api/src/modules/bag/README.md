# Bag

## Purpose

Owns what a buyer has chosen before paying, in each country, and finds it by the cookie of their browser.

## What others may use

- `./bag.module.ts`: the module, for `imports`. No other module uses anything of it yet: the order comes with plan 03.
- `GET /api/shop/bag`: the bag of this browser in one country, with the prices of now.
- `POST /api/shop/bag/lines`: so many more pieces of a variant. A second time adds them once more.
- `PUT /api/shop/bag/lines`: exactly so many. 0 takes the variant out. A second time changes nothing.

## Rules for this part

- **Whoever has the cookie has the bag, and nobody else.** `cookie.ts` makes it and reads it: `__Host-bag` where `SHOP_URL`
  begins with `https`, otherwise `bag`, and never the other one. The database keeps its SHA-256 only. No answer, no address
  and no log names the id of a bag, because that is the key of a purchase
  ([who may do what](../../../../../docs/architecture/auth-flows.md), part 2).
- The cookie comes with the first piece. It begins its 30 days again with each change, and a look brings none. A refused
  change leaves neither a cookie nor a bag.
- One cookie serves all countries. Each has a bag of its own, and nothing moves between them.
- A question without the cookie gets an empty bag, and the database is not asked. A cookie of another form is none.
- **Two first pieces at once, from a browser without a cookie, make two bags.** Each answer brings another cookie, the
  browser
  keeps the last one, and the other piece is lost. The API cannot see that both come from one browser. So a page sends its
  changes one after the other. With a cookie both share one bag, also when it has none in this country yet.
- Every answer says `no-store`, a refusal too.
- **A form on another page cannot change a bag.** `SameSite=Lax` keeps the cookie away from it, and `create-app.ts` refuses
  for every route what a form can send. A route without a body takes no `POST`: a page can send that one without any type.
- **A bag promises nothing.** Another buyer can be faster until its checkout opens
  ([orders and stock](../../../../../docs/architecture/order-and-stock.md), part 7).
- **Every change takes the row of the bag first** (`take`), and makes it with the same statement when there is none. So two
  changes of one bag wait in line. What is read of it after that is still so at the end.
- A new line takes its variant without waiting (`holdVariant` of the catalogue). While a save or a file holds that variant,
  the
  buyer hears at once that it is being saved elsewhere. A line that is there needs no such hold: only its number changes.
- At most 10 pieces of a variant and 30 in a bag, those that cannot be bought any more too. Both numbers stand in
  `bag.service.ts` alone.
- More pieces need a variant that is sold in this country, and so many free pieces. Fewer are always right, also when what is
  left is still too much. So a buyer can always clean up.
- **A code that is not sold here is told the same as one that nobody has:** `unknown` alone, and for 0 pieces the bag as it
  is. So nobody finds out the codes of what is not shown yet.
- **`problemOf` is the one place that says why a line cannot be bought:** `not-sold`, `sold-out`, or `not-enough` when some
  pieces are free but fewer than the line has. Such a line keeps its place and its number. It counts neither in `pieces` nor
  in
  `subtotal`.
- Names, address, picture and price come from `catalogue`, which asks `pricing`, at the moment of the question. The free
  pieces
  come from `stock`. Nothing of them is kept in the bag.
- A variant is named by its code, because the shop knows no other name for it. The lines stand in the order in which they
  were
  put in.
- `changed_at` is the last change. The job that deletes a bag 30 days later comes with plan 03, slice 6.

## Check

`pnpm --filter @ziwishop/api exec vitest run bag.test`

## What can fail

- **`too-large`**, at `/pieces`: more than 10 of this variant. At the empty field: more than 30 in the bag.
- **`not-enough` at `/pieces`**: fewer pieces are free. How many there are is not said.
- **`unknown` at `/code`**: no variant has this code, or the shop of this country does not sell it now.
- **A 500, or no answer, after an add**: the pieces may be in the bag, because the answer is made after the change is kept.
  Read
  the bag before you add again.
- **`/problems/being-saved` (503)**: a save or a file holds this variant, or all connections for saves were taken for 4
  seconds. Nothing was kept, and the buyer presses again.
- **The bag is always empty in a browser**: the address begins with `http`, but `SHOP_URL` with `https`. Then the browser
  throws
  the cookie away. Or it is the other way round, behind nginx: then it works, but the cookie is not `Secure`.
