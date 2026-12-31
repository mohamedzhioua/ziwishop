# Orders in the admin

How staff see and work on the orders of the shop ZIWI: the list, and the page of one order. Both have the form of every
page of the admin ([how the admin is built](admin-design.md)). This page adds what only orders have. What an order may
become, and why, is a matter of the API: [from the bag to the order](bag-and-order.md), part 3.

Both pages show what the API says and work nothing out. It names what can be done now (`acts`) and the one thing that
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
| Customer        | `OrderCustomer.tsx` | Name, phone number, e-mail address, delivery address, and the language in which they read the shop      |
| What was bought | `OrderBought.tsx`   | Each line with its names and its price of that moment, every cost, and the rule for a return            |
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
