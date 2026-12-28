# 03: Buying

Approved:

Needs: S9, S16, S19, S22, B1, B2, B4, B5, B8, B9, D5, D6, D7, D8, D9, D14, D17, R2, R3, R5, R6

Branch:

Nothing here is built before the owner's yes stands in `Approved:`.

- **Step:** 3 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 02, two pages to come in `docs/architecture/` (the rest of the one on orders and stock, and one on sign-in and rights), and the answer to Q1 (country)
- **Rests on:** decisions 0001, 0009, 0010, 0011 and 0012, and 0022, 0024 and 0025

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

A buyer puts pieces in the bag and buys them without an account, with the first way to pay. Staff see the order and act on
it. A piece is never sold twice.

## Done means

- [ ] **The step's test:** 50 buyers try to buy 5 pieces at the same moment. Exactly 5 orders exist, no free piece is left, and nothing is promised twice. It runs on a real PostgreSQL. (R3)
- [ ] The bag shows size, colour, quantity and the full cost (pieces, delivery, total) before the checkout. (B1) An empty bag offers a next step. (B8)
- [ ] A buyer finishes a purchase without an account: contact, address, delivery, way to pay, and a page with the order number. (B2, B4) When the API refuses a value, the shop front turns its code into words at that field, in the buyer's language.
- [ ] The size can be chosen on the card. (S9) The cost of delivery and the return rule are on the product page. (S16)
- [ ] The days and the fee for sending something back are set in the admin, and the product page reads them there. (S16)
- [ ] Delivery is free above an amount that is set in the admin. (B5)
- [ ] Pieces in a checkout are promised for a set time, and are free again when the checkout is left. (R2, D5)
- [ ] The order keeps its own copy of names, prices, tax and address. Changing the product later does not change it. (R5) Each line also has a discount, which is zero until plan 06.
- [ ] Staff can cancel an order as long as its parcel is not sent, and its pieces are free again. An order in cash that nobody confirms by phone is cancelled too. (owner decision 0007)
- [ ] Payment state and delivery state are separate, and each change is in the order's history. (R6, D6)
- [ ] The buyer gets an e-mail in the language of the purchase. The job that sends it is made in the same transaction as the order.
- [ ] A buyer without an account follows an order with their e-mail address and the order number. The API limits wrong tries. (owner decision 0007)
- [ ] The facts for search engines hold price and "in stock", the same as the page shows. (S22, last part)
- [ ] The "few left" sign shows only when the stock is under the low level. (S19)
- [ ] Admin: the order list with tabs and counts and actions on many orders (D7), the order page with one next action and the history (D8), private and customer notes (D9), a customer page with past orders (D14), Home with tasks and four numbers (D17).
- [ ] If the first country is Tunisia or Morocco: cash on delivery, with a list of orders to confirm by phone. (B9)

## Slices

1. The bag: add, change, remove, and its page.
2. Promised pieces: the one SQL statement that promises them only when they are free, with the 50-buyers test first. The stock itself goes down when a parcel is sent, in plan 05. The facts for search engines then get price and "in stock" (S22).
3. The checkout without an account; the ways to deliver and what they cost; the days and the fee of a return. The module returns starts here with these two settings only (suggested).
4. The first way to pay, behind the payment interface. Payment uses Order, never the other way round.
5. The order: its copy of the facts, its states, its history, and the e-mail as background work. The jobs run inside the program of the API, behind one small interface, so that they can move out later (decision 0011).
6. Admin: the order list and the order page.
7. Admin: customers and Home.

## Not in this plan

- Paying online through a payment company: plan 04.
- Sending and returns: plan 05.
- Discount codes: plan 06.
- Accounts for buyers: not in version 1 (owner decision 0007).

## Open points

1. **Q1, the first country.** It decides the first way to pay. Suggested: Tunisia or Morocco, cash on delivery with a list of orders to confirm by phone. A country of the EU: plan 04 is built together with this one, because cash on delivery is rare there (France: 4%). If B9 falls away, its number leaves the `Needs:` line before the owner approves.
2. **Q2, a real shop or a showcase?** Built as a real one (owner decision 0007). A showcase uses a test way to pay and says so on every page.
3. **Pick-up points (B4).** Suggested: home delivery first. Pick-up points come from the list of the courier, so they wait until one is chosen. If they wait, the owner's yes to that is recorded as an owner decision that changes B4, before he approves.
4. **Who sends the e-mails?** Suggested: chosen in slice 5 among the services that deliver to the first country, as a decision record.
5. **A fee for returns?** Suggested: the owner sets it in the admin. Four of the seven shops we saw charge something.
6. **How many days to send something back?** Suggested: 30. In the EU the law gives at least 14. The longer time at Christmas comes with plan 05.

## Docs that change

- `docs/architecture/backend-design.md`, `docs/architecture/data-model.md` and `docs/architecture/c4-model.md`: what stands there as step 3 becomes today.
- `docs/adr/0011-background-work.md`: the first job runs. `docs/adr/0012-payments.md`: the country is known. `docs/adr/`: a new record says who sends the e-mails.
- `docs/reference/env.md`, `docs/reference/problem-codes.md` and `docs/reference/docs-sources.md`: the new settings, errors and packages.
- `docs/design/screens.md`: each new screen, with its picture.
- `apps/api/README.md`, `apps/api/AGENTS.md`, `apps/storefront/README.md` and `apps/admin/README.md`: what each can do today.

## Risks

- **This step cannot pass its test.** Decision 0001 says what happens then: we stop, and the core moves to a ready engine, Vendure. The shop front and the admin stay, because they know only the contract. How long we try before that, no page says: the owner names it when this plan is approved.
- **A double click buys twice.** A request that buys carries a key, and the same key again changes nothing (decision 0024). The test of the checkout sends one twice.
- **Somebody starts many checkouts and pays none,** so that nothing is free for others. The promise ends after the set time. Whether one visitor also gets a limit is decided in slice 3; the research asks for one (`docs/research/03-architecture-and-build.md`, C9).
- **The shop front hands no order on.** Its connection to the API (`apps/storefront/src/lib/api.ts`) is made for questions: it drops the method and the body. The checkout is the first that sends something.
- **Names and addresses of real people come in for the first time.** No log and no test holds one. How long they are kept is part of question Q1.

## Tests and settings that change

- Packages: pg-boss and the sender of e-mails. Each is read again on the day it is added. The sign-in library comes with plan 07.
- New, in the API:
  - `R3-fifty-buyers-five-pieces`: "50 at once want 5 pieces: 5 orders, and no free piece is left".
  - `D5-R2-promised-pieces`: "a piece in a checkout is not free, and is free again after the set time".
  - `R5-order-keeps-its-copy`: "a changed product does not change an old order".
  - `D6-R6-states-apart`: "a payment does not move the delivery, and a delivery does not move the payment".
  - `B5-free-delivery`: "delivery costs nothing from the amount on, and its price one coin below it".
  - `B9-cash-on-delivery`: "an order to pay in cash waits on the list to confirm by phone".
- New, in the shop front:
  - `B1-B8-bag`: "the bag shows every cost, and an empty bag leads on".
  - `B2-B4-buy-without-account`: "a buyer without an account gets an order number".
  - `S9-size-on-card`, `S16-delivery-and-return-rule`, `S19-few-left`: "each shows only what the API says".
  - `S22-price-and-stock`: "the facts for search engines hold the same price and the same "in stock" as the page, for a size that is free and for one that is not".
- New, in the admin:
  - `D7-order-list`, `D8-order-page`, `D9-notes`, `D14-customer`, `D17-home`: "each shows and does what its need says".
- Changed: none.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form.
- 2026-12-26, from the review in plan 11: an order promises pieces and sending lowers the stock; the discount of a line; the days and the fee of a return, moved here from plan 05; staff cancel an order (Q14); accounts for buyers wait for Q15; and the risks.
- 2026-12-26, owner decision 0007: Q14 and Q15 are answered, so staff cancel and slice 8 is gone; Q2 is built as a real shop; price and stock for search engines (S22) come here.

## Proof

_The command that shows it works, and the line it printed._
