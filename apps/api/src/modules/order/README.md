# Order

## Purpose

Owns the orders: each is a bag that was bought, with its own copy of what was bought, who bought it and where to, and the
history of what happened to it. Lists them for staff, who confirm and cancel them and write notes, and shows a buyer their
own one. Reads the customers and the sales from them.

## What others may use

- `./order.module.ts`: the module, for `imports`.
- `./order.service.ts`: `place` makes the order of a bag, or finds the one that was made of it, in the transaction of the
  caller. `Purchase` is what it needs for that. `UnknownKey` is the refusal of a key that this browser has not.
- `GET /api/shop/{shop}/orders/last`: the number of the last order of this browser in one country, for one day.
- `POST /api/shop/{shop}/orders/follow`: one order, for a buyer without an account who knows its number and the e-mail
  address of the purchase. Below stands what it gives, and what a link to its page may hold.
- `./answers.ts`: `Order`, what a buyer reads of an order, as the contract shows it.
- `GET /api/admin/{shop}/orders`: a tab of the orders, with the counts of all tabs; also those that hold a variant, or the
  one with a number. `GET /api/admin/{shop}/orders/{id}`: one order, with what staff can do with it now.
- `POST /api/admin/{shop}/orders/confirm` and `…/cancel`: for 1 to 100 orders. `payment` has the two about money.
- `./staff-orders.service.ts`: `moneyReceived` and `moneyTakenBack` for `payment`, in its transaction.
- `./order-email.service.ts`: `send` sends the e-mail of an order, once, and writes into the history what became of it.
  `payment` calls it for the list of work. `sendNote` does the same for the e-mail of a note.
- `GET /api/admin/{shop}/orders/{id}/notes`: its notes. `POST` there keeps one for staff alone. `…/notes/look` shows the
  e-mail of one for the customer, and `…/notes/send` sends it.
- `POST /api/admin/{shop}/customers/search`: a page of the customers. `GET /api/admin/{shop}/customers/{id}`: the one whose
  order this is, with all their orders.
- `./staff-orders.service.ts` also has `toDo`, and `./sales.service.ts` has `of`: the two that Home of the admin asks.
- `./one-by-one.ts`: does one thing to each of several orders, each in a save of its own. `./orders-to-act-on.ts` checks the
  body of such an act, and `./staff-answers.ts` has its answer and the states of an order.

## Rules for this part

- [From the bag to the order](../../../../../docs/architecture/bag-and-order.md) has the steps of a purchase, and part 7 of
  [orders and stock](../../../../../docs/architecture/order-and-stock.md) the order in which it takes everything.
- **A bag is bought once.** The order keeps the key, which is the id of its bag, and the fingerprint of its cookie. Only both
  together find it again. The bag is gone with the same transaction, so whoever finds no bag looks for the order. A key of
  somebody else is told the same as one that nobody has.
- **One exception: the cookie alone finds the number of the last order in a country, for one day.** A page that was loaded
  again has lost the key. It gets the number and nothing else: no line, no total, no address. The index on fingerprint and
  time is for this question.
- **The same key with another contact or address is refused** (`/problems/already-ordered`), with the number. A plain answer
  would let the buyer think that the new address counts. The first one holds, and staff change nothing by it. Another mark,
  language or way to pay is no such thing: what was bought is bought.
- **All of it is asked with the `tx` of the caller,** on one connection. A look for the order before the save would need a
  second one, and 50 who buy at once have ten.
- **The mark is worked out again by `bag`,** at the one place that also makes it for the checkout. Another one is refused
  before anything is written, and so is an empty bag.
- **The order row comes before the promise,** because the promise is made to its id. Lines, history and payment come after it.
  When a piece is not free, `place` throws, and the row is gone as well.
- **An order answers from its own copy alone.** No price, no name and no tax rate of today goes into an old order.
- **Names are kept twice:** in the language of the purchase for the buyer, and in the main one for staff (`staffName` and so
  on). They are the same when somebody buys in the main language. `bag` brings both from one reading: every buyer who comes
  too late has done all of it before they hear so.
- **It copies what the country asks:** the delivery with the tax that is in it, and the days and the fee of a return, as
  `bag` read them for the mark. So the buyer gets what they saw. The total counts the delivery; the answer does not name it.
- **A sum of pieces does not fit where a price fits.** Ten pieces at the highest price are 21,474,836,470. So `discount`, `tax`
  and the amount of a payment are `bigint` columns, read as a number. The largest order, 30 such pieces, is far below what a
  number in JSON holds exactly.
- `tax.ts` works out the tax that is in the price of a line, and in the delivery, once, when the order is made.
- `number.ts` makes the number for people. When chance gives one that is taken, `save()` does the purchase again with another.
- **Who buys and where to stands in `OrderAddress`,** a table of its own, so that it can be erased while the order stays.
  Orders from before it was there have none, so whoever reads one bears that. It goes to the mail server, and into no log and
  no job. The shop gets one thing of it, the town, and only for whoever follows the order. The answer of a purchase has
  number, lines and total.
- What a country needs of an address stands in `src/countries.ts` (`addressNeeds`), and `payment` asks for it. No country is
  typed: it is that of the bag.
- **The fingerprint of an order goes after 30 days** (`forgetBrowsers`, each night). It ties all orders of one browser together.
  Nothing else of the order changes. After that neither the key nor the cookie finds it. That is right: the cookie itself lasts
  30 days.
- **All costs of an order are worked out in `costs.ts`,** for staff and for whoever follows it.
- It knows no way to pay. `payment` says whether the order needs a call, and names the way for the e-mail alone.
- **While its e-mail is sent, the row of its address is held,** and nothing else, so neither staff nor a buyer waits for a
  mail server. Whoever erases an address one day waits for it. What can still go out twice stands in [the page of the
  e-mail](../../mail/README.md).
- **What staff can do with an order is said once:** `whyNot` in `order-state.ts`. An act asks it after it has taken the row
  of the order (`FOR UPDATE`), so of two who press at once the second one reads what the first one wrote. The page of an
  order and each row of the list ask it too, so they never offer what would be refused.
  Only a cancel can still be: with the reason `not-confirmed`, once somebody has confirmed the order (`is-confirmed`).
- **The tabs are said twice,** in `tabsOf` for one order and in `TABS` of `staff-orders.repository.ts` for the database,
  which counts and cuts. `order-acts.test` compares them for each state of `STATES`: a new state goes there too. From plan 05
  on both have to look at the delivery, and so does "holds pieces of this variant".
- **A cancel takes the order, then its stock lines,** and each order has a transaction of its own (`one-by-one.ts`): with
  several orders in one, two presses could wait for each other. Of many, each waits one second at most for somebody else,
  and all of them four: the admin gives up after five. What had no turn by then is refused with `being-saved`. The wait for a
  connection is not in these four seconds. There are ten for saves, and when all are taken it can be four seconds more.
- **When something fails that nobody expected, in the middle of many, the answer is a 500** and names no order. Those before
  it are done and stay done. So the page says that it is not certain which were changed, and reads the list again. The same
  holds when no answer came in time.
- **The list is asked often: three questions,** the counts, the ids of the page, and what belongs to these. With `variant`
  two more ask `catalogue` what it is called, so that the page can say it also when no order holds a piece. With 100,000
  orders PostgreSQL reads the whole table for the counts and for the order of time: 0.15 seconds in all, on a busy laptop.
  So there is no index.
- The list has the name of the buyer and nothing else of the address. Everything for staff is `no-store`.
- An order without an address is from before there were any, and 0 days for a return mean that nobody had said one: both are
  `null` for staff.
- The code gives every moment. None comes from the clock of the database.

### Notes

- **A note for staff alone has no `OrderNoteEmail`,** and nothing makes one later. The two kinds have a route each, so no
  wrong word in a body can send what was meant for staff.
- **What is sent is what was looked at.** `look` works out the e-mail and a mark of it, of the address and of what may make
  the words wrong: whether the order is cancelled, and its last note for the customer. `send` takes the order, works both out
  again, and refuses another mark. Then the e-mail is kept as it is, so a new release changes nothing of it. When the order
  is cancelled between the press and the sending, the e-mail is given up: `cancelledAt` is later than `writtenAt`.
- **`key` comes from the page,** one for each note that somebody begins. Two presses stand in line at the order, and the
  second gets the note of the first. The same key with other words, for another order or for the other kind is `taken`.
- **The e-mail of a note writes nothing into the history:** `mail-sent` there would keep that of the purchase from going out.
  `sentAt` and `givenUpAt` stand at the e-mail of the note. While it is sent, the row of the address is held, as above.
- **Whoever erases a customer erases their notes too,** with their e-mails: staff type what they like.
- `who` is empty until staff can sign in.

### Customers, sales, and what Home asks

- **A customer is `customer` of `OrderAddress`,** the e-mail address in small letters. PostgreSQL writes that column itself:
  JavaScript makes a few letters small in another way. An index on it, behind the shop, finds the orders of one customer: with
  50,000 orders their page takes 15 milliseconds in place of 210. The list, its search, and the numbers on Home read all
  orders. Each takes 0.04 to 0.4 seconds, as busy as the laptop is, so none of them has an index.
- **No name and no e-mail address stands in an address of a request.** So the search is a `POST`, though it changes nothing,
  and a customer is found by the id of one of their orders.
- **`BOUGHT` in `bought.ts` says what counts and what it costs,** for the customers and for Home. `costOf` says the same
  for one order: `home.test` compares the two.
- **`mail=given-up` of the list is also the number on Home.** `mailGivenUp` in `staff-orders.repository.ts` has the rule. It
  has two small indexes, `order_history_given_up` and `order_note_email_given_up`, with nothing in them but the e-mails that
  were given up. Without them Home reads all lines of the history, 180,000 for 50,000 orders.

### Who follows an order

[Who may do what](../../../../../docs/architecture/auth-flows.md), part 3, says how the API knows them.

- **A wrong number and a wrong address get one answer,** byte for byte. Each comes 300 milliseconds after the question
  (`WRONG_TAKES`), because an order that is there takes a little longer to read. When the read takes longer than that, it
  comes after 600, and so on. An order whose address was erased is told the same: nobody can prove any more that it is
  theirs.
- **Of the address the answer has the town alone.** Whoever knows both need not be the buyer: people know each other's e-mail
  address, and a number is soon read out or photographed. With the street, such a person would know where the buyer lives.
  The town is enough to see where the parcel goes. The postcode is left out too: in the United Kingdom it is a few houses.
  The name, the phone number and the e-mail address say nothing that the buyer has to look up. All of it stands in the e-mail
  of the order.
- It has no reason of a cancel, no id, no history, no fingerprint, and nothing about an e-mail or a parcel.
- **A number is the same however it is typed** (`cleanNumber`): capitals, spaces, lines, and the digits ٠ to ٩, which some
  phones that are set to Arabic give. Staff find an order in the same way.
- **`WrongTries` counts by the cleaned number,** at most five in 15 minutes. A try counts before the database is asked, and
  is taken back when it was right or when the fault was ours: so many at the same moment get no more than five. It keeps the
  newest 10,000 numbers of each shop, about 4 MB, as their fingerprints: a piece of a long text can hold the whole text in memory.
  What it does not stop stands in part 3 of that page.
- **Somebody who knows the number can keep the buyer out, but not in the browser that bought the order.** A try that is
  refused counts nothing, so it makes the wait no longer. But one can begin again each quarter of an hour. So that browser
  never waits: its cookie fits the fingerprint of the order, and nobody can guess it. It still needs both values. This ends
  after 30 days, and it does not help on another device. There the buyer stays out for as long as somebody goes on trying,
  and has the e-mail: it says what was bought, not how it stands.
- **A link to the page of the order holds the address of that page and nothing else,** in the e-mail and beside the number
  after a purchase. Neither the number nor the e-mail address nor a mark made from them stands in it, also not behind a `?` or
  a `#`: a link stays in the history of a browser, is forwarded, and is opened by programs that check e-mails. The e-mail
  names the number in its text, and the page after a purchase shows it beside the link. The address of that page stands in
  `order-email.service.ts`, and in `src/i18n/routing.ts` of the shop front.
- `state` is one word for the buyer (`stateForBuyer`). An order that is paid online (plan 04) needs another one while its
  money is not there.

## Check

`pnpm --filter @ziwishop/api exec vitest run order email purchase.test note customers home.test R3 R5 D6-R6 B9`

## What can fail

- **`changed` at `/seen`**: the bag, a price, the delivery or the rule for a return is not what the buyer saw. Open the
  checkout again, and show it.
- **`not-enough` at `/lines/0/pieces`**: somebody else has that piece by now. The line is that of the bag.
- **`unknown` at `/lines/0/code`**: it is not sold in this country any more.
- **`/problems/no-checkout` (409)**: staff have not said what this country asks for a delivery and a return. A missing way to
  pay is told before that, by [payment](../payment/README.md): `unknown` at `/wayToPay`.
- **`/problems/already-ordered` (409)**: this bag was bought before, with another contact or address. `number` is that of the
  order. Whoever needs another address asks staff to cancel it, and orders anew.
- **`/problems/too-many-tries` (429)**: five wrong pairs for this number within 15 minutes. `until` is when the next try
  counts. It is told for a number that nobody has, too.
- **`changed` at `/seen` of a note**: since somebody looked at it the order was cancelled, or its customer got another
  note. Look again. **`/problems/no-address` (409)**: the order has none, so a note can only be for staff.
- **404 for an order that staff see**: its e-mail address was typed in another way at the purchase, or it has none.
- **`unknown` at `/key`**: this browser has no such bag and no such order.
- **An act of staff answers 200 and names an order in `refused`.** `why` says what is so now: `is-cancelled`, `is-confirmed`,
  `is-paid`, `is-not-paid`, `needs-no-call` (the way it is paid asks for none), `unknown` (no order has this id) or
  `being-saved` (somebody else changes it, or the others took so long that its turn did not come: send it again). Nothing of
  that order was changed.
- **`/problems/being-saved` (503)**: a save or a file holds a variant of the bag, or the purchase waited 4 seconds. Nothing
  was kept. The same key can be sent again.
