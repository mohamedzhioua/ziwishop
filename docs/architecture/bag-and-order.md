# From the bag to the order

This page says how somebody buys, and how an order moves on after that. [Orders and stock](order-and-stock.md), part 7, says
who holds a piece meanwhile, and in which order things are locked. [Who may do what](auth-flows.md) says how the API knows a
buyer.

**Today** the API has part 1, all of part 2, and what part 3 marks with step 3; the shop has part 1. One can pay in cash, in
Tunisia, once staff have said what that country asks for a delivery and a return, and whoever knows its number and e-mail
address can read an order, on a page of the shop. The admin shows [the orders](admin-orders.md): the list, and each one.
There staff also write notes, see the customers, and find on Home what there is to do. **Step 3** was built by
[plan 03](../../work/plans/done/03-buying.md), **step 4** comes with plan 04 and **step 5** by plan 05.
[Decision 0034](../adr/0034-from-the-bag-to-the-order.md) has the reasons.

## 1. The way of a purchase (today)

| What the buyer does     | What the API does                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Puts a size in the bag  | Asks whether it is sold in this country and so many are free. A bag has at most 10 pieces of a variant, 30 in all |
| Looks at the bag        | Works out each price, the delivery and the total of now. Names each line that cannot be bought any more           |
| Opens the checkout      | Promises all pieces, or names the lines that it cannot. Gives out the key, the mark and the end                   |
| Presses "Order and pay" | Writes the order, in one transaction (below)                                                                      |
| Presses it twice        | Finds the order of this key, and gives the same number                                                            |
| Loses the answer        | Finds the order of this key when pressed again. After a reload the bag asks for the last number, for one day      |

**The key** is the id of the bag. A bag is bought once. The key counts only together with the cookie of that bag, and the
order keeps the fingerprint of that cookie. So a key alone tells nobody a number.

**The same key with another contact or address** makes no second order and changes nothing in the first. The answer is
`/problems/already-ordered` with its number, so that nobody thinks that the second address counts. After a reload the page has
no key any more. Then the cookie alone finds one thing: the number of the last order in this country, for one day. 30 days
after the order its fingerprint is emptied, so that nothing ties the orders of one browser together.

**The mark** is a fingerprint of what the buyer saw: each variant with its number and its price, the delivery, the total,
and the days and the fee of a return. The checkout answers all of these, so a page can show them. The purchase sends the
mark back as `seen`, as the file with products does. When it is another one by now, because a second tab changed the bag, or
staff a price or what the country asks, the answer is `changed`, nothing is written, and the page shows what is so now.

**What a country asks for** is one row in `pricing`: the delivery, the amount from which it costs nothing, and the days and
the fee of a return. That amount is compared with what the pieces cost together: 0 means that every delivery is free, and an
empty one that none is. A country without this row, or without a way to pay, has a bag and no checkout: the bag says why
(`noCheckout`), and the checkout is refused with `/problems/no-checkout`.

**The purchase, step by step.** The module `payment` begins it, because it alone knows the way to pay.

1. Take the bag of this key and this cookie. A second click waits here.
2. When it is gone, it was bought: the order with this key and this cookie is the answer. No such order: `/key`, `unknown`.
3. Read what the country asks, and take the variants. Is each still for sale here, with a price? Is the mark still the same?
   If not, nothing is written.
4. Write the order, and take the stock lines. It takes over what the bag holds, and promises what is missing: or `not-enough`,
   with the line.
5. Write its lines, its address, the first line of its history and the payment. Put its e-mail on the list of work. Take the
   bag away.

All of it is asked on one connection, that of the save. A look for the order before it would need a second one.

**A buyer who comes too late** gets 409, never a 500: the fields say whether a piece is gone, or whether something has
changed.

## 2. What an order keeps (today)

- **The language of the purchase.** The e-mails and the page of the order use it.
- **Names of product, colour and size in two languages:** that of the purchase, for the buyer, and the main one, for staff.
- **Price, tax rate, tax and discount of each line,** the delivery with its tax, and the days and the fee of a return.
- **Who buys, and where to:** e-mail, name, phone, two lines, postcode and town, in a table of its own. So it can be erased
  while the order stays. Everybody types an e-mail address, a name, a first line and a town. Tunisia also needs the phone
  number, because somebody calls, and the other two the postcode. The API names every missing value at once.
- **The country of its bag.** The parcel goes to an address in that country, so nobody types a country.
- **Whether it needs a call.** `payment` says yes or no when it hands the order over: yes for cash. `order` knows no way to
  pay ([decision 0012](../adr/0012-payments.md)), and asks for nothing more.

**The number of an order** has eight signs, such as `K7MP-3XQ9`: digits and capital letters, without vowels and without
those that look alike (no B, G, L, S, Z, 0 or 1). It is made by chance, so nobody reads from it how much we sell. Capitals and
the small line do not matter when somebody types it.

**The tax of a line** is worked out once, from what is paid for the line: the price times the pieces, less the discount. Of
that amount `a` with a rate of `r` percent, tax is `a × r / (100 + r)`, rounded to a whole coin, half a coin up. The
delivery is worked out in the same way.

## 3. The states of an order (today)

An order has two states that never move each other (need R6), a third one from step 5 on, and two moments: when it was
confirmed by phone, and when it was cancelled. "-" means: stays as it is.

| What happens                   | Only when                                           | Payment            | Delivery       | Its pieces | Step |
| ------------------------------ | --------------------------------------------------- | ------------------ | -------------- | ---------- | ---- |
| A buyer orders                 | The pieces are free for this buyer                  | waiting            | not sent       | promised   | 3    |
| Staff confirm it by phone      | It needs a call, has had none, and is not cancelled | -                  | -              | -          | 3    |
| The money came, in cash        | Payment is waiting, and it is not cancelled         | paid               | -              | -          | 3    |
| "The money came" was a mistake | It was paid in cash                                 | waiting            | -              | -          | 3    |
| Staff cancel it                | Not sent, paid or cancelled, and the reason is true | -                  | -              | free       | 3    |
| The company says "paid"        | The message is genuine and new                      | paid               | -              | -          | 4    |
| Money goes back                | Not more than was paid                              | refunded (in part) | -              | -          | 4    |
| A parcel leaves                | Confirmed or paid, and not cancelled                | -                  | sent (in part) | gone       | 5    |
| It arrives                     | It was sent                                         | -                  | delivered      | -          | 5    |
| Nobody accepts it              | It was sent                                         | -                  | came back      | -          | 5    |

- **Each takes the order first, and then reads what it rests on.** So when two people press at once, the second waits, reads
  what the first one wrote, changes nothing and is told what is so now, such as `is-cancelled`. The change and its line in
  the order's history are one transaction. That the e-mail went out (`mail-sent`), or was given up (`mail-given-up`), is a
  line there too, and changes no state: [how it is sent](../../apps/api/src/mail/README.md).
- **One place has the rules,** `whyNot` in the module `order`. The act asks it, and so do the list and the page of an order.
  They offer exactly what can be done now, and the page also the one that comes next: the call, then the money. In step 5 the
  parcel comes between them.
- **Many at once:** each order has a transaction of its own, and 100 is the most. The answer names those that were refused,
  each with its reason. The others are done. When something fails that nobody expected, the answer names none, and those
  before it stay done: the page then says that it is not certain which were changed, and reads the list again.
- **What a buyer reads** of an order is one sentence: we call before anything is sent, it is confirmed, it is paid, or it is
  cancelled. "Paid" comes before the first two: with cash the money comes with the parcel, so of a paid order nobody can say
  that it is still to be sent. Step 5 says more, with the parcel.
- **What staff read is worked out,** and not kept. "To confirm": it needs a call and had none. "To send": it is confirmed or
  paid, and not sent. Neither holds a cancelled one. The tabs of the list come from this. An order that is paid before
  anybody has called stands on both.
- **"The money came"** and its way back are in `payment`, which tells `order`. Both leave a line in the history. So a slip
  of the finger holds no piece for ever: staff take it back, and then they can cancel.
- **A cancelled order stays,** with its number and its reason: nobody confirmed it (`not-confirmed`), the buyer asked
  (`buyer-asked`), a piece is missing (`no-piece`), or `other`. It is a closed list, because a typed text could say something
  about a person. Once somebody has confirmed it, `not-confirmed` is refused with `is-confirmed`. One that is really paid can
  be cancelled from step 4 on, when money can go back.
- **Nobody confirms a cash order?** Staff cancel it (owner decision 0007). No clock does that: the list says how long each
  one waits, the oldest first, and its pieces stay promised until then.

## 4. A parcel that nobody accepted (step 5)

It is not a return: nobody asked for one, there is no fee, and for cash there is no money to give back. The delivery state
becomes "came back". Staff look at each piece. One that can be sold again goes into the stock with the reason `returned`.
For a spoiled one nothing is written: the stock went down when the parcel left. Then staff cancel the order, the one time
that one can be cancelled after it was sent.

## 5. A customer (today)

A customer is read from the orders with the same e-mail address, whatever its capitals. There is no table for them, because
nobody has an account. Name and phone number are those of the newest order. Their page is found by the id of one of their
orders, so no e-mail address stands in a link or in a log. What staff look for comes in the body of the question, for the
same reason.

- **Bought is what is not cancelled,** paid or not: cash comes weeks after the order. So say the sums of a customer and the
  numbers on Home. A cancelled order is counted beside them, and somebody who only has such orders stays on the list.
- **A sum belongs to one country and its currency.** Two of them are never added.
- **An order without an address belongs to nobody.** So whoever is erased is on no list and found by no search.

## 6. A note, and an e-mail to the customer (today)

A note is for staff alone, or for the customer. The two have a route each, and only the second one makes an e-mail, so a note
for staff has none that could ever go out. The [module `order`](../../apps/api/src/modules/order/README.md) has the rules.

- **Staff look at the e-mail before it goes.** What is sent is what was looked at: it is kept as it was. When the order was
  cancelled since, or got another note for its customer, the answer is `changed` at `/seen`, and they look again.
- **It goes to a cancelled order too,** because staff may write why. One from before the cancelling that is not
  out yet is given up: it may promise a parcel. Without an address there is no such note.
- The history of the order says nothing about it: each note says itself whether its e-mail waits, was sent or was given up.

## 7. Home (today)

- **What there is to do:** orders to confirm, sizes that are low, countries without what a delivery and a return cost, and
  orders whose buyer did not get an e-mail. Each number is that of its own page.
- **An e-mail that was given up** counts until somebody calls or writes a note after that moment. That of the purchase does
  not count in a cancelled order: nobody waits for it. That of a note does: it may be about the cancelling.
- **The numbers** are of one country: today and the 29 days before it, beside the 30 days before those. A day begins at
  midnight there (Tunis, Paris, London), and an order counts on the day it was made, as it is now. The earlier 30 days end at
  the same time of the day, so a morning is not compared with a whole day. The average is sales by orders, in whole coins.
