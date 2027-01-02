# Who may do what

This page says how the API knows who is asking, and what that person may do. Three kinds of people ask it: a buyer without an
account, somebody who follows an order, and staff. **Step 7** marks what plan 07 builds. **Today** the API finds a bag, its
checkout and its purchase by its cookie, and one order by its number and e-mail address. Nobody else is asked who they are,
**also not whoever reads or changes the orders as staff**, and nothing of ZIWI is online.

## 1. In one table

| Who asks             | How the API knows them                               | What they may do                                    | Step  |
| -------------------- | ---------------------------------------------------- | --------------------------------------------------- | ----- |
| Anybody              | It does not                                          | Read what is in the shop                            | 1     |
| A buyer with a bag   | By a cookie that only their browser has              | Read and change this bag. Open the checkout, buy it | today |
| Who follows an order | By its number and the e-mail address of the purchase | Read this one order                                 | today |
| Staff                | By signing in, with a second code                    | What their role allows (question Q13)               | 7     |
| The payment company  | By the signature of its message                      | Say that an order is paid                           | 4     |

There are no accounts for buyers in version 1 ([owner decision 0007](../client-decisions/0007-what-was-recommended.md)).

## 2. A buyer and their bag (today)

- The first piece that goes into a bag brings a cookie: 32 random bytes. The database keeps only the SHA-256 of it,
  so whoever reads a copy of the database cannot open a bag ([decision 0034](../adr/0034-from-the-bag-to-the-order.md)).
- It is `HttpOnly`, so no script reads it, and `SameSite=Lax`, so the page of another site cannot send it with a change.
- **When `SHOP_URL`, the address of the shop, begins with `https`,** it is `Secure` and its name is `__Host-bag-ziwi`, with
  the path `/`. A browser takes that name from the shop's own address only. So a sister address, such as `news.shop.example`,
  cannot put a bag of its own under a buyer, and a cookie `bag-ziwi` is not read. With `http` it is that one, with the path
  `/api/shop`. Each shop has a cookie with its own name, because all shops stand under one address, and reads no other.
- It lasts 30 days from the last change. It says nothing about a person, and it is not used for anything else.
- Routes that change something take JSON only, but for pictures and a file. The checkout has no body and is a `PUT`: no form
  can send one, and a script of another site has to ask first. What a form on another page can send is refused
  with 415 for the whole API, in `create-app.ts`.
- A code that is not in the shop, or not yet, gets the same answer as one that nobody has.
- The checkout gives out the key of the purchase: the id of the bag. It stands in that one answer, and in no address and no
  log. It counts only together with this cookie. The order keeps its fingerprint, so a second press gets the number
  only in the browser of the first one. For one day after an order, the cookie alone gives the number of the last one in a
  country, and nothing else of it.
- A question without this cookie gets an empty bag, and the database is not asked.
- Every answer about a bag, a checkout or an order says `no-store`: no browser and nothing in between keeps it.

## 3. Who follows an order (today)

```mermaid
sequenceDiagram
  actor buyer as Buyer
  participant front as Shop front
  participant api as API
  buyer->>front: The number and the e-mail address
  front->>api: Both, in the body
  alt both belong to one order
    api-->>front: The order: its lines, its costs, how it stands
  else one of them is wrong
    api-->>front: 404, the same for both, after the same time
  else five wrong tries for this number in 15 minutes came before
    api-->>front: 429, with the time to wait
  end
```

- **The answer never says which of the two was wrong,** and a number that nobody has is counted like any other. However a
  number is typed, it is the same one.
- **It gives of the address the town alone,** no name and no phone number: whoever knows both need not be the buyer. The
  [module `order`](../../apps/api/src/modules/order/README.md) has the reasons, and says what a link to the page may hold.
- **Both travel in the body,** so neither stands in a link, in the history of a browser or in the log of a server. The
  e-mail links to the page and names the number in its text. The browser asks, so the server of the shop only passes it on.
- **The page keeps neither of the two, nor the order.** Loaded again, left and come back to, or in another language, it is
  empty and asks for both, and so it is half an hour after the last key or answer. The reason is the next person at the same
  computer. The buyer has the number in the e-mail. What a browser itself keeps of the field for the e-mail address, to fill it
  in the next time, is the choice of its owner. **What that does not stop:** for one day the empty bag names the number, so
  whoever is offered the address there too sees the order: its pieces, costs and town, but no name, street or phone number.
- **The count is kept in the memory of the API,** for the newest 10,000 numbers of each shop, each as its fingerprint. Tries
  in one shop stop nobody in another. It is one program, so that is enough, and a new start forgets it.
- **What the count does not stop.** Whoever knows a number has 14,400 tries in 30 days to find its address. Whoever knows an
  address can try one number after the other without any limit: there are 23^8 of them, 78 billion. In 30 days that finds one
  certain order with a chance of 0.33% at 100 questions a second, and of 3.3% at 1,000. And 10,000 other numbers make the API
  forget the one that waits. So nginx has to limit this route by itself before the shop opens (step 7, [ticket
  012](../../work/tickets/backlog/012-before-buyers-come.md)): only nginx knows who asks.
- **Who knows a number can keep others out.** It waits until 15 minutes after the oldest of its five wrong tries. What is
  tried meanwhile, also the right pair, is refused and makes it no longer. But somebody can begin again each time, for as
  long as they like. Only the browser that bought it never waits: with its cookie, and both values, for 30 days. On another
  device, and after these days, a buyer is kept out as well. The e-mail then has what was bought, but not how it stands.
- Right after a purchase the page shows the number and what was bought, from the answer. Beside it stands the way to the page
  that follows an order. For one day the empty bag names the number again.

## 4. Staff (step 7)

- **Nobody signs in until plan 07, so nothing protects the routes under `/api/admin/`.** Since plan 03 they show who bought,
  with address and phone number, and confirm and cancel orders for anybody who asks. So until step 7 the admin and these
  routes stay on one machine, and only orders that somebody made up go in.
- **Of a buyer staff see no more than they need:** the list of orders has the name alone, the page of one order all of it.
  The list of customers has name and e-mail address, because that address is what makes a customer, and one of them the
  phone number too. No answer about any of these is kept anywhere (`no-store`), and nothing of it goes into a log. The shop
  gets the town alone (part 3).
- **A note for staff alone reaches no buyer,** in no e-mail and in no answer of the shop. A note can say something about a
  person, so its text is in no log either, and whoever erases the address erases it too.
- Plan 07 closes everything outside `/api/shop/`, except the two health routes, in one place ([decision
  0024](../adr/0024-rules-of-the-contract.md)). A new route of staff therefore begins with `/api/admin/`.
- Every history keeps an empty place for who did it. Step 7 fills it from then on. The lines from before stay empty.
- Which tool signs people in is tested in plan 07 ([decision 0010](../adr/0010-sign-in.md), proposed). Plan 03 adds none.

## 5. What no log and no test may hold

A name, an address, an e-mail address, a phone number, the text of a note, the cookie of a bag, the key of a purchase,
`MAIL_URL`. A log names an order by its id. **An error can carry them too:** PostgreSQL may repeat a whole row, and a mail
server an address. So of such an error only its kind goes into the log or onto the list of work, with the name of the rule
and the place in the code. The message of PostgreSQL goes with it only for the kinds that repeat no value, and that of
Prisma never (`problem-details.ts`).

**PostgreSQL writes a log of its own,** and in it, by itself, the whole row that it refused. `compose.yaml` therefore sets
`log_error_verbosity=terse`: then the log names the rule and the statement, whose values stand as `$1`. The server of plan 07
needs the same setting.

**What a buyer types at the checkout** stays in the memory of that tab (`sessionStorage`). It goes with the order, and half
an hour after the last key: a page of the shop looks each minute, and when it is seen again after a sleep. So it outlives a
reload and another language, and the next person at a shared computer does not find it for long. **What that does not
cover:** a tab that shows another site keeps it until it is closed or comes back to the shop. A browser can open a closed
tab again with all that was in it; within the half hour it is still there, and later the first page of the shop takes it
away. A second tab that did not order keeps its own until its half hour is over, or until its checkout finds the bag empty.
Beside it the tab keeps the key of each purchase that had no answer, until one has: without the cookie, which no script can
read, a key opens nothing.

It stands in no address: only the button sends it, in the body. The page of the order shows the number and what was bought,
and nothing of who bought it.

Tests use people who do not exist, numbers that nobody has, and addresses at `example.com`.
