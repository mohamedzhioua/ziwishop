# Bag

## Purpose

Owns what a buyer has chosen before paying, in each country, and finds it by the cookie of their browser. Holds its pieces
while its checkout is open.

## What others may use

- `./bag.module.ts`: the module, for `imports`.
- `./bag.service.ts`: for the order, in its transaction. `takeToBuy` takes a bag by its key and its cookie and says what is
  bought with it, `takeAway` removes it, and `inTheWay` names the lines that keep it from being bought.
- `GET /api/shop/{shop}/bag`: the bag of this browser in one country, with the prices, the delivery and the total of now, and
  why nobody can buy there yet.
- `POST /api/shop/{shop}/bag/lines`: so many more pieces of a variant. A second time adds them once more.
- `PUT /api/shop/{shop}/bag/lines`: exactly so many. 0 takes the variant out. A second time changes nothing.
- `PUT /api/shop/{shop}/bag/checkout`: holds every piece for 15 minutes, and gives out the key, the mark (`seen`), the end,
  and what the mark stands for: the bag, and the days and the fee of a return. A second time gives the same. `addressNeeds`
  says what the purchase must bring in this country, so that a page can mark those fields.

## Rules for this part

- **Whoever has the cookie has the bag, and nobody else.** `src/bag-cookie.ts` makes it and reads it. Each
  shop has its own: `__Host-bag-ziwi` where `SHOP_URL` begins with `https`, otherwise `bag-ziwi`, and never another one. The
  database keeps its SHA-256 only ([who may do what](../../../../../docs/architecture/auth-flows.md), part 2).
- The cookie comes with the first piece. It begins its 30 days again with each change, and a look brings none. A refused
  change leaves neither a cookie nor a bag.
- One cookie serves all countries. Each has a bag of its own, and nothing moves between them.
- A question without the cookie gets an empty bag, and the database is not asked. A cookie of another form is none.
- **Two first pieces at once, from a browser without a cookie, make two bags.** Each answer brings another cookie, the
  browser keeps the last one, and the other piece is lost. The API cannot see that both come from one browser. So a page
  sends its changes one after the other. With a cookie both share one bag, also when it has none in this country yet.
- Every answer says `no-store`, a refusal too.
- **A form on another page cannot change a bag.** `SameSite=Lax` keeps the cookie away from it, and `create-app.ts` refuses
  for every route what a form can send. A route without a body takes no `POST`: a page can send that one without any type.
- **Every change takes the row of the bag first** (`take`), and makes it with the same statement when there is none. So two
  changes of one bag wait in line. What is read of it after that is still so at the end.
- A new line takes its variant without waiting (`holdVariants` of the catalogue). While a save or a file holds that variant,
  the buyer hears at once that it is being saved elsewhere. A line that is there needs no such hold: only its number
  changes.
- At most 10 pieces of a variant and 30 in a bag, those that cannot be bought any more too. Both numbers stand in
  `bag.service.ts` alone.
- More pieces need a variant that is sold in this country, and so many free pieces. Fewer are always right, also when what
  is left is still too much. So a buyer can always clean up.
- **A code that is not sold here is told the same as one that nobody has:** `unknown` alone, and for 0 pieces the bag as it
  is. So nobody finds out the codes of what is not shown yet.
- **Why nobody can buy in a country, `blocksOf` of `pricing` says.** The bag shows it (`noCheckout`), and the checkout is
  refused with it. So is a purchase where the delivery is missing. Where a way to pay is missing, `payment` refuses that
  one before it asks here: at `/wayToPay`. An empty bag says nothing of it: it has no checkout anywhere, and nobody asks the
  database for one without a cookie.
- **The delivery is that of the lines that can be bought.** With none of them, or without a rule, it is null, and so is the
  total. `withDelivery` adds it, for the bag and for the mark.
- **`problemOf` is the one place that says why a line of a bag cannot be bought:** `not-sold`, `sold-out`, or `not-enough`
  when some pieces are free but fewer than the line has. Such a line keeps its place and its number. It counts neither in
  `pieces` nor in `subtotal`.
- Names, address, picture and price come from `catalogue`, which asks `pricing`, at the moment of the question. The free
  pieces come from `stock`. Nothing of them is kept in the bag.
- **The purchase takes a bag by key, cookie and country together,** and with it its variants, without waiting. It needs no open
  checkout: what ran out is promised anew, if it is free.
- A variant is named by its code, because the shop knows no other name for it. The lines stand in the order in which they
  were put in.
- `changed_at` is the last change. **30 days later the job of the night deletes the bag** (`deleteOld`), and frees what it has
  promised. The browser has lost its cookie by then. Each bag goes in a transaction of its own, and one that somebody changes at
  that moment stays.

### The checkout

[Orders and stock](../../../../../docs/architecture/order-and-stock.md), part 7, says how a promise lives.

- **A bag promises nothing, its checkout does:** every piece, or none. Until then another buyer can be faster.
- **The end stands on the bag** (`checkout_ends`), and `endOf` is the one place that judges it. It is written once for each
  15 minutes. A reload, a second tab and a change of the bag keep it, and so does a bag that was emptied. A refused opening
  writes none.
- Whoever opens it takes the row of the bag first (`takeStored`). So of two at once the second one finds the end of the
  first. It makes no bag, and it is no change: the 30 days go on, and no cookie comes.
- **A change gives the promise up in the same transaction,** after its line is written. The number that is there already is
  no change: sent again after a lost answer, it takes nobody's pieces away. A refused one gives up nothing either.
- What the bag has promised is free for it: in its answer, and when it changes (`freeFor` of `stock`).
- For two minutes after the end it is refused, and says until when. It leaves the rows of the promise to the job.
- All that it reads, it reads on the one connection that it saves with. So 50 at once wait in line for ten connections, and
  none waits for a second one with the first in hand.
- **The key is the id of the bag.** It stands in the answer of the checkout alone: in no other answer, no address and no log.
- **What the mark counts, the checkout answers,** so a page can show all of it: a buyer agrees to nothing that they cannot see.
- **`markOf` makes the mark** of what the buyer agrees to: each variant by its id, with its number and price, the delivery,
  the total, and the days and the fee of a return. What is added one day is one line more there, and a line in its test. The
  language and the order of the lines do not count. `toBuy` is the one place that asks for it, for the checkout and for the
  purchase, which compares.

## Check

`pnpm --filter @ziwishop/api exec vitest run bag.test checkout.test`

## What can fail

- **`too-large`**, at `/pieces`: more than 10 of this variant. At the empty field: more than 30 in the bag.
- **`not-enough` at `/pieces`**: fewer pieces are free. How many there are is not said.
- **`unknown` at `/code`**: no variant has this code, or the shop of this country does not sell it now.
- **The same two at `/lines/0/pieces` and `/lines/0/code`**: this line keeps the checkout shut. Nothing is held.
- **`missing` at `/lines`**: the bag is empty, so it has no checkout.
- **`/problems/no-checkout` (409)**: nobody can buy in this country yet. `why` says what is missing.
- **`/problems/checkout-over` (409)**: the 15 minutes are over, and others have their turn until `until`.
- **A 500, or no answer, after an add**: the pieces may be in the bag, because the answer is made after the change is kept.
  Read the bag before you add again.
- **`/problems/being-saved` (503)**: a save or a file holds this variant or its stock line, or all connections for saves were
  taken for 4 seconds. Nothing was kept, and the buyer presses again.
- **The bag is always empty in a browser**: the address begins with `http`, but `SHOP_URL` with `https`. Then the browser
  throws the cookie away. Or it is the other way round, behind nginx: then it works, but the cookie is not `Secure`.
