# Orders, customers and Home in the admin

How staff see and work on the orders of the shop ZIWI: the list, the page of one order, the customers, who are read from the
orders, and Home, which says what there is to do. All have the form of every page of the admin
([how the admin is built](admin-design.md)). This page adds what only orders have. What an order may become, and why, is a
matter of the API: [from the bag to the order](bag-and-order.md), part 3.

The first two show what the API says and work nothing out. It names what can be done now (`acts`) and the one thing that
comes next (`next`). Both ask it again each minute while their tab is in sight, because an order can change without them.

## 1. The list

`OrdersPage.tsx`, with `OrdersTable.tsx` and `OrdersBar.tsx`.

- **Tabs with counts** are links: tab, page, variant and number stand in the address. A field finds one order by its
  number.
- **On a phone** an order stands on three lines, as at Shopify. Its number leads to its own page.
- **Boxes, and what can be done.** The bar stays in sight. It offers what the API allows for at least one of those
  chosen, sends all, and names each that was refused, with its reason. That one stays chosen. What is chosen belongs to
  one page of one tab.

## 2. The page of one order

`OrderPage.tsx`. Its parts stand on a phone in the order in which somebody needs them who calls the buyer. On a wide
screen the customer stands beside the rest. Which admins it follows stands in [the screens](../design/screens.md).

| Part            | File                | What it shows                                                                                           |
| --------------- | ------------------- | ------------------------------------------------------------------------------------------------------- |
| Where it stands | `OrderActs.tsx`     | What it waits for and for how long, the payment and the delivery, each with its own state, and the acts |
| Customer        | `OrderCustomer.tsx` | Name, phone number, e-mail and delivery address, their language, and the way to all their orders        |
| What was bought | `OrderBought.tsx`   | Each line with its names and its price of that moment, every cost, and the rule for a return            |
| Notes           | `OrderNotes.tsx`    | What staff wrote about it, the newest first, and the place to write (part 4)                            |
| History         | `OrderHistory.tsx`  | What happened and when, the newest first, also what became of the e-mail, and the reason of a cancel    |

- **One next action.** It stands first, is the only dark button, and has a sentence. What else can be done stands beside
  it. When nothing can be done, as with a cancelled order, there is no button.
- **The phone number can be pressed,** and a phone then calls it. A buyer typed it, so `src/lib/phone.ts` looks at it
  first. What it calls always has the code of its country: the one that was typed, or that of the order when the number
  has the form of that country. A number of a country where we do not sell needs its own plus or 00, and is called as it
  was typed. Any other text stays plain: a phone could call somebody else. Without a number the page does not ask
  anybody to call.
- **What a buyer typed** can be written in any direction, so `<bdi>` closes off each piece. No name, phone number or
  address stands in the address of a page or in the browser's storage. The id of the order does.
- **An order from before** addresses or rules were kept has none. The page says so, and everything else of it works.
- **A line has no sum of its own.** The API gives the price of one piece and the costs of the whole order. A sum made
  here would be wrong as soon as a line has a discount (plan 06).

## 3. What both do with an act

`useOrdersAct.ts` sends it, and `ActAnswer.tsx` says what became of it.

- **A press counts once,** also a double one. No press counts for one second after the buttons have changed by
  themselves (`useIsNew.ts`): a slow double tap on "Confirm" would otherwise mark the order as paid, because that button
  stands there by then. Whoever chooses other orders in the list changes the buttons on purpose, and can press at once.
- **A cancel asks first** and wants a reason: nobody can take it back (`CancelQuestion.tsx`).
- **When somebody else was faster,** nothing is changed. The page says why, and shows how the order is now. The page of
  one order forgets the reason once a later reading shows the order in another state.
- **When no answer comes,** the act may be done all the same. The page says that this is not certain, and shows what is
  so now. The list also names the orders that it means. When that cannot be loaded either, it says so, keeps what stood
  there, and offers to try again.
- **When a page cannot be read again,** also without an act, such as when the API is away for a while, it says so and
  offers to try again. Otherwise staff would read "waits 5 minutes" for hours. When it works, the keyboard goes on from
  the same place.
- **Whoever leaves** before the answer is asked first. When all went well meanwhile, they go on by themselves.
- After each act the other tabs of the list, and the pages of orders, forget what they showed.

## 4. Notes

`WriteNote.tsx` writes one, `NoteEmail.tsx` shows its e-mail, `OrderNotes.tsx` lists them all, `notesQuery.ts` asks and
sends. The rules are those of the API: [a note, and an e-mail to the customer](bag-and-order.md), part 6.

- **Two acts that nobody can mix up.** Whoever writes first says who it is for. Under each choice stands what it means for
  the customer. "Only for staff" stands there at the start, and its button keeps the note at one press. For the customer
  there is another button, which only shows the e-mail. The one that sends stands below that e-mail, and is dark. In the
  list, who a note is for stands first.
- **What is looked at is what goes out.** The page shows the address, the subject and the e-mail itself in a frame with an
  empty `sandbox`: no script, no form. A link in it does not open there, because its page would take the place of the e-mail
  above the button that sends.
- **When something has changed since,** such as a cancelled order, nothing goes out. The page shows the e-mail and the order
  as they are now, says what may have changed, and waits for another press.
- **The words stay** until the API has them: on the way back from the e-mail, when the note is for somebody else, and when
  something fails. Whoever leaves the page is asked first.
- **Pressing again is safe.** Each note that somebody begins has a key of its own. When no answer came, the same key goes
  out again, so nothing is kept or sent twice, and the page says so. When the words were changed in between, the page says
  that the note of before is there, and the new words become another note.
- **An order without an address** has no choice: the page says why, and a note is for staff.

## 5. Customers

`CustomersPage.tsx` is the list, `CustomerPage.tsx` one of them, `customersQuery.ts` asks. Who is a customer, and what
counts as bought, is a matter of the API: [from the bag to the order](bag-and-order.md), part 5.

- **The list** has whoever ordered last first, and one search by a part of the name or of the e-mail address.
- **One customer** shows how to reach them, what they bought, and every order, as the list of orders shows it. What can be
  done with an order stands on its own page.
- **Each sum is of one country,** on a line of its own. There is no sum of them. Beside it stands how many orders were
  cancelled, because those do not count.
- **Who somebody is, and what was looked for, stands in no address, no storage and no log.** The address of a page has the
  id of one of the orders. The search goes out in a body. The last one stays in the memory of the tab, so that the way back
  from a customer finds the same list. It is gone at a new load.
- **A phone number without the code of its country** is one of the country of the newest order. It comes from that order.
- **An act on an order** makes these pages forget what they showed, because it changes the sums.

## 6. Home

`HomePage.tsx`, with `HomeTasks.tsx`, `HomeNumbers.tsx` and `homeQuery.ts`. What is counted, and in which days, is a matter
of the API: [from the bag to the order](bag-and-order.md), part 7.

- **What there is to do** stands first: orders to confirm, orders whose customer got no e-mail, sizes that are low, and
  countries without values for delivery and returns. Only what waits is there. Each line is a link to the page where it is
  done, and its number is the one of that page. When nothing waits, one calm sentence says so. A country without a way to
  pay is not named: staff cannot change that.
- **The list of orders** has an address of its own for those without an e-mail, `?mail=given-up`. It says how one leaves
  that list, and its tabs keep to it.
- **Four numbers of one country:** orders, sales, the average order and pieces sold, each with the number of the 30 days
  before. The country is chosen by links and stands in the address. There is no choice of "all": that would add currencies.
- **The difference is said in words and has no colour:** "50% more than before". Whether that is good is for staff to say.
  Beside nothing there is no percentage, only "Before: none".
- **Each part asks for itself.** When one cannot be loaded, it says so and can be tried again, and the others stay. That the
  API runs stands under them.
- **Home asks again each minute,** and forgets what it showed when somebody leaves. So nobody comes back to a task that they
  have just done.
