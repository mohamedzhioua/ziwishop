# How the API is built

The API is the program behind both fronts of ZIWI, an online shop for clothes: the shop front for buyers, the admin for staff.
[ZIWI in four views](c4-model.md) shows where it stands. This page shows its inside, and
[what the database keeps](data-model.md) shows its data.

**Today** exists and works. **Step 3 to step 7** are planned: plan 03 builds step 3, and so on
([the roadmap](../../work/ROADMAP.md)). **(proposed)** stands behind a decision that the owner has not accepted yet.

## 1. What the API does and does not

It does:

- **It holds every rule** about prices, stock and orders
  ([decision 0001](../adr/0001-own-code-one-core.md)). The fronts show and ask.
- **It alone opens the database,** as a user that sees one shop at a time (0037). No front ever does.
- **It believes no browser.** It works out each price, each stock number and each right itself.
- **It does the work that nobody waits for,** such as freeing what somebody left in a checkout.

It does not:

- **It makes no pages.** It answers with facts, and the fronts make pages from them.
- **It writes no sentence for buyers,** but in an e-mail. An error carries codes, and each front has the words.
- **It never sees a card number** (step 4). The payment company takes it.
- **It is not split up.** It is one program with one database, for every shop.

**Today** it has sixty-seven **routes**, each one thing to ask for. Two are about the API: `/api/health/live` (it runs) and
`/api/health/ready` (the database answers). One lists all shops. Eight are for the shop: is it there, the products, the new
ones, one, one category, one collection, the frame, all addresses. Seven are for bag and order: a look, more pieces, a
number, checkout, purchase, the last one, one by number. Six for orders: a list, one, four acts. Four for notes. Nine for
products: a list, one, a new one, a save, "show", "hide", a file with all, a look at a changed one, its save. Four for
categories, four for collections. Three for size guides, three for stock. Two each for customers, Home, sizes, the bar and
country rules, four for pictures, one for low stock, one for fibres.

## 2. Modules: what each owns and may use

A **module** is one subject inside the API, in a folder of its own. There will be ten; `catalogue`, `pricing`, `stock`,
`bag`, `order`, `payment` and `content` are there today. Each is made when its step starts. An arrow means "may use":

```mermaid
flowchart TB
  returns --> payment & order & stock
  payment --> order
  delivery --> order & stock
  order --> bag & catalogue & pricing & stock
  bag --> catalogue & pricing & stock
  content --> catalogue
  catalogue --> pricing & stock
  identity
```

| Module      | What it owns                                                                               | May use                                | Step       |
| ----------- | ------------------------------------------------------------------------------------------ | -------------------------------------- | ---------- |
| `catalogue` | Products, colours, sizes, variants, pictures, categories, collections, size guides; search | `pricing`, `stock`                     | 1, 2, 6    |
| `pricing`   | Prices, sale prices, discounts, the cost of delivery, the days and the fee of a return     | nobody                                 | 1, 2, 3, 6 |
| `stock`     | Pieces of each variant at each place, promised pieces, the history of each change          | nobody                                 | 2, 3, 5    |
| `bag`       | What a buyer has chosen before paying                                                      | `catalogue`, `pricing`, `stock`        | 3          |
| `order`     | The order with its own copy of the facts, its history and its notes                        | `bag`, `catalogue`, `pricing`, `stock` | 3, 5       |
| `payment`   | The ways to pay, each payment, the payment company's messages, money back                  | `order`                                | 3, 4       |
| `delivery`  | Parcels: a whole order or a part of it, with a tracking number                             | `order`, `stock`                       | 5          |
| `returns`   | Each return with its reason and its fee; the reasons, and the longer times                 | `order`, `payment`, `stock`            | 5          |
| `identity`  | Staff, their roles, sign-in, what they changed                                             | nobody                                 | 7          |
| `content`   | The menu and the bar around every page, the home page, menus made by hand and simple pages | `catalogue`                            | 2, 6       |

The ten come from decision 0001, the owners and the arrows from [decision 0025](../adr/0025-modules-and-their-tables.md):

- **Each table of the database has one owner.** Only that module reads or writes it, and every other one asks the owner. So a
  price has one owner, `pricing`, and nobody else may write one.
- **No circle.** `payment` uses `order`, never the other way round: when the money has come, `payment` tells `order`. The
  cost of delivery is in `pricing`, because `order` asks for it and `delivery` already asks `order`.
- **`pricing` and `stock` know a variant only by its id.** They never look into the catalogue.
- **A setting belongs to the module that uses it.** The cost of delivery and the days and the fee of a return are in
  `pricing`: `order` copies them, and it may not ask `returns` ([0034](../adr/0034-from-the-bag-to-the-order.md)).
- **No module at all:** settings, the form of an error, the cookie of a bag, the list of work, e-mails; Home: it only asks.
- **Without a home yet:** the reports of the admin. Nobody has said what they show (question Q17).

A check that works today holds the borders: a module may import only what another one lists in its `README.md`, and never in
a circle. The check sees imports only. It cannot see one module reading the table of another, so whoever reads a change
looks for that.

## 3. Inside a module

Three layers, always the same (decision 0025). They keep a rule apart from the web and from the database.

| Layer      | Its job                                                     | What it never does                   |
| ---------- | ----------------------------------------------------------- | ------------------------------------ |
| Controller | Takes a question, has it checked, asks one service, answers | Decide something                     |
| Service    | Holds the rules. It is the door for the other modules       | Know about addresses or status codes |
| Repository | Reads and writes the tables of this module                  | Serve another module                 |

A module lives in a folder under `apps/api/src/modules/`. [Add a part](../how-to/add-a-part.md) has the steps.

## 4. The path of a request

A question passes these stations, in this order:

| Station            | What happens there                                                                    | When it says no                                                   | Step  |
| ------------------ | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ----- |
| 1. Which page asks | Only a web page named in the setting `CORS_ORIGINS` may read the answer               | It stops nobody                                                   | today |
| 2. How big         | More than 1 MB is not read. A picture may have 20 MB, and so may a file with products | 413                                                               | today |
| 3. Who may         | A route for staff is open only to a role that may use it                              | "forbidden"                                                       | 7     |
| 4. Well formed     | zod, one tool for all routes, checks each value                                       | 400, and it names the fields                                      | today |
| 5. The rule        | The service decides: is there such a product, is a piece free?                        | 404, or an error with its own `type`, such as `/problems/refused` | today |
| 6. One transaction | All changes are made together, or none                                                | Nothing was changed                                               | today |
| 7. The answer      | The facts, or an error. Every error leaves in one form                                | A fault of the server itself: 500                                 | today |

**The first station is no lock.** It only tells a browser whether another page may read the answer. The question is carried out
for everybody. Until step 7 nothing protects the routes of staff, and so the admin is never online before.

## 5. Rules of the contract

The contract is the file `apps/api/openapi.json`: every question the API answers, and the form of each answer. The API
writes it from its own code, and the client of both fronts is generated from it
([decision 0008](../adr/0008-contract-and-client.md)). Both fronts use it. These rules hold ([decision 0024](../adr/0024-rules-of-the-contract.md)):

- **Two groups of routes:** `/api/shop/<shop>/` for buyers, `/api/admin/<shop>/` for staff (0037). Without such a shop: 404.
  Step 7 closes everything outside the first group, except the health routes, which only the server itself can ask.
- **No address of its own** on the server: it answers under that of the shop front and under that of the admin.
- **Country and language are in the question** ([decision 0032](../adr/0032-countries-chosen-first.md)). The shop asks
  `GET /api/shop/<shop>/products/{address}?country=tn&language=fr`, and a missing or unknown one is a 400 that names it. The
  shop gets the texts of that language, the admin those of all three. When a text is missing, the shop gets the one in the
  main language and the admin marks it ([decision 0023](../adr/0023-texts-and-addresses-in-three-languages.md)).
- **A list** has a page, a size and a total. Sizes, size guides, categories, collections and all addresses come whole.
- **zod** is the only checker of what comes in.
- **The name of a route is part of the contract.** `live` in `HealthController` is `healthLive()` in both fronts.
- **A request that buys or pays carries a key,** a mark made for this one purchase. The same key again changes nothing, so a
  double click cannot buy twice.
- **No version number in the addresses** while only our own two fronts ask.
- **A picture** comes in as the whole body of one request. It goes out under `pictures/` of its shop, to buyers and to staff,
  in four widths that were made when it came in ([decision 0028](../adr/0028-where-pictures-live.md)).
- **A save carries the whole thing.** A part that is missing is refused, never deleted. It also carries the version that was
  opened: a product, a category, a collection, a size guide, the bar, what a country asks and each size has one. An old one is
  refused as well ([decision 0029](../adr/0029-refusals-and-two-who-save.md)).

**An error** always has the same form (RFC 9457). An example with a price:

```json
{
  "type": "/problems/wrong-value",
  "title": "Bad Request",
  "status": 400,
  "detail": "/colours/0/variants/1/prices/2/amount: not-a-whole-number",
  "fields": [{ "field": "/colours/0/variants/1/prices/2/amount", "code": "not-a-whole-number" }]
}
```

- **`type` and `status` say what happened.** A page chooses its words from them, in the language of its reader.
- **`fields` says which values are wrong and why,** each with a code. So a page can put the right words beside the right field.
  `field` is the path to the value, a JSON Pointer. Counting starts at 0: here it is the third price of the second variant of
  the first colour. For a parameter it is its name, such as `language`.
- **Two errors carry fields.** `/problems/wrong-value` (400): the value is not well formed. `/problems/refused` (409): it is
  well formed, and a rule says no, such as a name that is taken (0029). A service throws a `Refusal`, and names everything
  that is wrong at once.
- **`title` and `detail` are English, for a developer.** No buyer sees them. Every error is on
  [one page](../reference/problem-codes.md).

## 6. One transaction, and work after the answer

A **transaction** is a group of changes that the database makes together or not at all.

- **A purchase is one transaction.** The order with its lines and its payment is written, it takes over the pieces that were
  promised when its checkout began, and its e-mail goes onto the list of work. All of it happens, or nothing.
- **It goes across modules.** `payment` begins, `order` writes the order and asks `stock` to hand over the pieces.
  The service that begins the work opens the transaction and hands it on: every service method that writes, or that must read
  inside it, takes the open transaction as its last argument and gives it to its own repository, and so does the small interface
  for the list of work. Nothing is kept in a hidden place, and no package is added for it.
- **A number and its line in the history** change in one transaction
  ([decision 0022](../adr/0022-ids-and-rules-for-every-table.md)).
- **Pieces are promised by one statement with a condition,** never by reading, computing and writing. So fifty buyers who
  want five pieces get five ([orders and stock](order-and-stock.md)).
- **Two saves that meet:** one that the database refuses is done again by `save()` in `database.ts`, three times at most (0029).
  One that waits 4 seconds, or takes 4.5, is given up (503). Saves have 20 connections, of which one shop gets ten at most.
- **What has one version, such as a product, raises it first.** That takes the row: a second save waits, then finds an old
  number. What a rule reads is read after that. "Show" (it only compares the number) and "hide" leave it as it is.
- **A rule about a whole list** is covered by no version. Every save of the sizes, a category or a collection first
  takes the lock of its shop for that list. So no other shop waits, and none is refused because of another.

**Work after the answer** is work that nobody waits for: a slow mail server must not slow a purchase. The tool is pg-boss,
which keeps the list in PostgreSQL ([0011](../adr/0011-background-work.md), [0035](../adr/0035-the-list-of-work.md)). It runs
inside the API, behind `work-list.ts`. A job names its shop, and one that comes by the clock goes through all of them.
`known-jobs.ts` names its jobs. Today: free what somebody left in a checkout, forget old bags and browsers by night, send the
e-mail of an order or a note. Later: ask about payments that hang, compare our list with that of the payment company once a
day (step 4), send the e-mail about a parcel (step 5).

## 7. Not known yet, and what is built meanwhile

"Q" is a question to the owner in [the open questions](../open-questions.md). A suggestion there is not an answer. This
table has only what changes the API. What is open about the tables stands in the plan that
makes them, under "Open points".

| Not known yet                                             | Built meanwhile                                          | Settled by                |
| --------------------------------------------------------- | -------------------------------------------------------- | ------------------------- |
| Are the tax rates right?                                  | 19% and 20%, in `countries.ts`. Each order copies them   | The accountant, plan 03   |
| Which service carries the e-mails                         | SMTP, and its address is a setting (0036)                | The owner, before plan 07 |
| What Reports shows (Q17)                                  | The page says that it is not built                       | The owner, before plan 06 |
| May a filter read tables of several modules in one query? | No. `pricing` gives one list a part of its question      | Plan 06, slice 2          |
| The tool for sign-in ([0010](../adr/0010-sign-in.md))     | Two groups of routes, so that one can be closed          | A test in plan 07         |
| Who may do what in the admin (Q13)?                       | No roles, and the admin is not online                    | The owner, before plan 07 |
| How Home of the admin asks "do you run?" on the server    | It asks `/api/health/live`, which nginx will not pass on | Plan 07, slice 2          |
| How many visitors at once (Q11)?                          | One server, and no protection against a rush             | The owner, before plan 07 |
